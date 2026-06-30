import { usePoolCount, usePools, type PoolData } from '../hooks/usePools'
import { PoolCard } from './PoolCard'

type Props = { onSelect: (poolId: bigint) => void }

export function PoolList({ onSelect }: Props) {
  const countResult = usePoolCount()
  const count = Number(countResult.data?.[0]?.result ?? 0)
  const { pools, isLoading } = usePools(count)

  if (countResult.isLoading || isLoading) {
    return (
      <div style={{ color: 'var(--muted)', textAlign: 'center', paddingTop: 40 }}>
        Loading pools…
      </div>
    )
  }

  if (pools.length === 0) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <p style={{ color: 'var(--muted)', fontSize: 14 }}>No pools yet. Create the first one!</p>
      </div>
    )
  }

  // Show newest first
  const sorted = [...pools].reverse()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {sorted.map((pool: PoolData) => (
        <PoolCard key={pool.id.toString()} pool={pool} onClick={() => onSelect(pool.id)} />
      ))}
    </div>
  )
}
