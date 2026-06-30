import { useWriteContract, useChainId } from 'wagmi'
import { PREDICTION_MARKET_ABI, CONTRACTS } from '../lib/contracts'

export function useCreatePool() {
  const chainId = useChainId()
  const address = chainId === 1946
    ? CONTRACTS.minato.predictionMarket
    : CONTRACTS.soneium.predictionMarket

  const { writeContractAsync, isPending } = useWriteContract()

  const createPool = async ({
    question,
    optionA,
    optionB,
    deadlineUnix,
  }: {
    question: string
    optionA: string
    optionB: string
    deadlineUnix: number
  }) => {
    return writeContractAsync({
      address,
      abi: PREDICTION_MARKET_ABI,
      functionName: 'createPool',
      args: [question, optionA, optionB, BigInt(deadlineUnix)],
    })
  }

  return { createPool, isPending }
}
