import { formatUnits } from 'viem'
import type { PoolData } from '../hooks/usePools'

const STATUS_LABELS: Record<number, string> = { 0: 'open', 1: 'resolved', 2: 'no winner' }
const STATUS_TAG: Record<number, string> = { 0: 'tag-open', 1: 'tag-resolved', 2: 'tag-nowinner' }

function totalUsdsc(a: bigint, b: bigint) {
  return formatUnits(a + b, 6)
}

function oddsLabel(totalA: bigint, totalB: bigint, option: 'A' | 'B') {
  const total = totalA + totalB
  if (total === 0n) return '50%'
  const num = option === 'A' ? totalA : totalB
  return ((Number(num) / Number(total)) * 100).toFixed(1) + '%'
}

function timeLeft(deadline: bigint) {
  const diff = Number(deadline) - Math.floor(Date.now() / 1000)
  if (diff <= 0) return 'Ended'
  const h = Math.floor(diff / 3600)
  const m = Math.floor((diff % 3600) / 60)
  if (h > 24) return `${Math.floor(h / 24)}d left`
  if (h > 0) return `${h}h ${m}m left`
  return `${m}m left`
}

type Props = { pool: PoolData; onClick: () => void }

export function PoolCard({ pool, onClick }: Props) {
  const total = pool.totalA + pool.totalB

  return (
    <button
      onClick={onClick}
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius)',
        padding: 18,
        textAlign: 'left',
        width: '100%',
        cursor: 'pointer',
        transition: 'border-color 0.15s',
      }}
      onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.borderColor = 'var(--accent)')}
      onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.borderColor = 'var(--border)')}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <p style={{ fontWeight: 600, fontSize: 15, lineHeight: 1.4 }}>{pool.question}</p>
        <span className={`tag ${STATUS_TAG[pool.status]}`}>{STATUS_LABELS[pool.status]}</span>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
        <OptionBar label={pool.optionA} pct={oddsLabel(pool.totalA, pool.totalB, 'A')} winner={pool.status === 1 && pool.winner === 1} />
        <OptionBar label={pool.optionB} pct={oddsLabel(pool.totalA, pool.totalB, 'B')} winner={pool.status === 1 && pool.winner === 2} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, fontSize: 12, color: 'var(--muted)' }}>
        <span>{totalUsdsc(pool.totalA, pool.totalB)} USDSC in pool</span>
        <span>{timeLeft(pool.deadline)}</span>
      </div>
    </button>
  )
}

function OptionBar({ label, pct, winner }: { label: string; pct: string; winner: boolean }) {
  return (
    <div
      style={{
        flex: 1,
        background: winner ? 'rgba(34,197,94,0.1)' : 'var(--bg)',
        border: `1px solid ${winner ? 'var(--green)' : 'var(--border)'}`,
        borderRadius: 8,
        padding: '8px 10px',
      }}
    >
      <p style={{ fontSize: 13, fontWeight: 600, color: winner ? 'var(--green)' : 'var(--text)' }}>{label}</p>
      <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{pct}</p>
    </div>
  )
}
