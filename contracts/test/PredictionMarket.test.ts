import { expect } from 'chai'
import { ethers } from 'hardhat'
import { time } from '@nomicfoundation/hardhat-network-helpers'

describe('PredictionMarket', () => {
  async function deploy() {
    const [owner, alice, bob, carol] = await ethers.getSigners()

    // Deploy a mock ERC20 as USDSC
    const Token = await ethers.getContractFactory('MockERC20')
    const usdsc = await Token.deploy('Mock USDSC', 'USDSC', 6)
    await usdsc.waitForDeployment()

    const PM = await ethers.getContractFactory('PredictionMarket')
    const pm = await PM.deploy(await usdsc.getAddress(), owner.address)
    await pm.waitForDeployment()

    // Mint 1000 USDSC to alice and bob
    const mint = 1_000n * 10n ** 6n
    await usdsc.mint(alice.address, mint)
    await usdsc.mint(bob.address, mint)

    // Approve the contract
    const pmAddr = await pm.getAddress()
    await usdsc.connect(alice).approve(pmAddr, mint)
    await usdsc.connect(bob).approve(pmAddr, mint)

    return { pm, usdsc, owner, alice, bob, carol }
  }

  it('creates a pool', async () => {
    const { pm, alice } = await deploy()
    const deadline = (await time.latest()) + 3600
    await expect(pm.connect(alice).createPool('Who wins?', 'Japan', 'USA', deadline))
      .to.emit(pm, 'PoolCreated')
      .withArgs(0, alice.address, 'Who wins?', 'Japan', 'USA', deadline)

    expect((await pm.getPool(0)).question).to.equal('Who wins?')
  })

  it('places bets and resolves correctly', async () => {
    const { pm, usdsc, owner, alice, bob } = await deploy()
    const deadline = (await time.latest()) + 3600

    await pm.connect(alice).createPool('Who wins?', 'Japan', 'USA', deadline)

    const bet = 100n * 10n ** 6n
    // Option.A = 1, Option.B = 2
    await pm.connect(alice).placeBet(0, 1, bet) // Alice bets on A
    await pm.connect(bob).placeBet(0, 2, bet)   // Bob bets on B

    await time.increaseTo(deadline)
    await pm.connect(owner).resolvePool(0, 1) // Option.A wins

    const poolBefore = await usdsc.balanceOf(alice.address)
    await pm.connect(alice).claimWinnings(0)
    const poolAfter = await usdsc.balanceOf(alice.address)

    // Alice bet 100, total is 200, 80% = 160 → Alice gets 160 (only winner)
    const expectedPayout = 160n * 10n ** 6n
    expect(poolAfter - poolBefore).to.equal(expectedPayout)
  })

  it('sends all to protocol on no-winner', async () => {
    const { pm, owner, alice } = await deploy()
    const deadline = (await time.latest()) + 3600

    await pm.connect(alice).createPool('Who wins?', 'Japan', 'USA', deadline)
    await pm.connect(alice).placeBet(0, 1, 100n * 10n ** 6n)

    await time.increaseTo(deadline)
    await pm.connect(owner).resolvePoolNoWinner(0)

    expect(await pm.accumulatedFees()).to.equal(100n * 10n ** 6n)
  })

  it('prevents double claiming', async () => {
    const { pm, owner, alice, bob } = await deploy()
    const deadline = (await time.latest()) + 3600

    await pm.connect(alice).createPool('Who wins?', 'A', 'B', deadline)
    await pm.connect(alice).placeBet(0, 1, 100n * 10n ** 6n)
    await pm.connect(bob).placeBet(0, 2, 100n * 10n ** 6n)

    await time.increaseTo(deadline)
    await pm.connect(owner).resolvePool(0, 1)

    await pm.connect(alice).claimWinnings(0)
    await expect(pm.connect(alice).claimWinnings(0)).to.be.revertedWith('already claimed')
  })
})
