import { useReadContracts, useChainId } from 'wagmi'
import { PREDICTION_MARKET_ABI, CONTRACTS } from '../lib/contracts'

export type PoolData = {
  id: bigint
  question: string
  optionA: string
  optionB: string
  deadline: bigint
  totalA: bigint
  totalB: bigint
  winner: number
  status: number // 0=Open, 1=Resolved, 2=NoWinner
  creator: `0x${string}`
}

function useContractAddress() {
  const chainId = useChainId()
  return chainId === 1946
    ? CONTRACTS.minato.predictionMarket
    : CONTRACTS.soneium.predictionMarket
}

export function usePoolCount() {
  const address = useContractAddress()
  return useReadContracts({
    contracts: [{
      address,
      abi: PREDICTION_MARKET_ABI,
      functionName: 'poolCount',
    }],
  })
}

export function usePools(count: number) {
  const address = useContractAddress()
  const ids = Array.from({ length: count }, (_, i) => BigInt(i))

  const results = useReadContracts({
    contracts: ids.map((id) => ({
      address,
      abi: PREDICTION_MARKET_ABI,
      functionName: 'getPool',
      args: [id],
    })),
  })

  const pools: PoolData[] = []
  for (let i = 0; i < ids.length; i++) {
    const r = results.data?.[i]
    if (r?.status === 'success' && r.result) {
      const p = r.result as {
        question: string; optionA: string; optionB: string
        deadline: bigint; totalA: bigint; totalB: bigint
        winner: number; status: number; creator: `0x${string}`
      }
      pools.push({ id: ids[i], ...p })
    }
  }

  return { pools, isLoading: results.isLoading }
}

export function useUserBets(poolId: bigint, user: `0x${string}`) {
  const address = useContractAddress()
  return useReadContracts({
    contracts: [
      {
        address,
        abi: PREDICTION_MARKET_ABI,
        functionName: 'getUserBets',
        args: [poolId, user],
      },
      {
        address,
        abi: PREDICTION_MARKET_ABI,
        functionName: 'hasClaimed',
        args: [poolId, user],
      },
    ],
  })
}
