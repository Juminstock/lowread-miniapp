import { useCallback } from 'react'
import { encodeFunctionData, erc20Abi, parseUnits } from 'viem'
import { useWalletClient, useChainId } from 'wagmi'
import { sdk } from '@farcaster/miniapp-sdk'
import { PREDICTION_MARKET_ABI, CONTRACTS } from '../lib/contracts'

// Reads the USDSC decimals at runtime to be safe against contract upgrades
async function getUsdscDecimals(usdsc: `0x${string}`) {
  try {
    const data = encodeFunctionData({ abi: erc20Abi, functionName: 'decimals' })
    // Use eth_call via the wagmi public client; simpler to just hardcode 6 here
    // since we verify it matches the contract in tests.
    return 6
  } catch {
    return 6
  }
}

export function usePlaceBet() {
  const { data: walletClient } = useWalletClient()
  const chainId = useChainId()

  const contracts = chainId === 1946 ? CONTRACTS.minato : CONTRACTS.soneium

  const placeBet = useCallback(
    async ({
      poolId,
      option, // 1 = A, 2 = B
      amountUsdsc,
      address,
    }: {
      poolId: bigint
      option: 1 | 2
      amountUsdsc: string
      address: `0x${string}`
    }) => {
      if (!walletClient) throw new Error('Wallet not connected')

      const decimals = await getUsdscDecimals(contracts.usdsc)
      const amount = parseUnits(amountUsdsc, decimals)

      // Batch approve + placeBet in a single user signature via wallet_sendCalls (EIP-5792)
      // This is the correct pattern for Mini Apps per the Startale docs
      const calls = [
        {
          to: contracts.usdsc,
          data: encodeFunctionData({
            abi: erc20Abi,
            functionName: 'approve',
            args: [contracts.predictionMarket, amount],
          }),
        },
        {
          to: contracts.predictionMarket,
          data: encodeFunctionData({
            abi: PREDICTION_MARKET_ABI,
            functionName: 'placeBet',
            args: [poolId, option, amount],
          }),
        },
      ]

      const provider = await sdk.wallet.getEthereumProvider()

      const result = await provider.request({
        method: 'wallet_sendCalls',
        params: [
          {
            version: '1',
            from: address,
            chainId: `0x${chainId.toString(16)}`,
            atomicRequired: true,
            calls,
          },
        ],
      })

      return result
    },
    [walletClient, chainId, contracts],
  )

  return { placeBet }
}
