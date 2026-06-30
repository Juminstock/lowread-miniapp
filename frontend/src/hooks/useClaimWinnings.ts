import { useWriteContract, useChainId } from 'wagmi'
import { PREDICTION_MARKET_ABI, CONTRACTS } from '../lib/contracts'

export function useClaimWinnings() {
  const chainId = useChainId()
  const address = chainId === 1946
    ? CONTRACTS.minato.predictionMarket
    : CONTRACTS.soneium.predictionMarket

  const { writeContractAsync, isPending } = useWriteContract()

  const claim = async (poolId: bigint) => {
    return writeContractAsync({
      address,
      abi: PREDICTION_MARKET_ABI,
      functionName: 'claimWinnings',
      args: [poolId],
    })
  }

  return { claim, isPending }
}
