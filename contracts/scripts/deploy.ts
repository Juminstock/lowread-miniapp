import { ethers, network } from 'hardhat'

const USDSC: Record<string, string> = {
  minato:  '0xF2c10dC1beB13ee96036DE3F922eA871Ff2e0A7e',
  soneium: '0x3f99231dD03a9F0E7e3421c92B7b90fbe012985a',
}

async function main() {
  const [deployer] = await ethers.getSigners()
  const net = network.name as keyof typeof USDSC

  const usdsc = USDSC[net]
  if (!usdsc) throw new Error(`No USDSC address for network ${net}`)

  console.log(`Deploying PredictionMarket on ${net}`)
  console.log(`Deployer: ${deployer.address}`)
  console.log(`USDSC:    ${usdsc}`)

  const factory = await ethers.getContractFactory('PredictionMarket')
  const contract = await factory.deploy(usdsc, deployer.address)
  await contract.waitForDeployment()

  const address = await contract.getAddress()
  console.log(`PredictionMarket deployed to: ${address}`)
  console.log(`\nAdd to frontend/src/lib/contracts.ts:`)
  console.log(`  ${net === 'soneium' ? 'MAINNET' : 'MINATO'}_CONTRACT: '${address}',`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
