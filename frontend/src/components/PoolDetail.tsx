import { useState } from 'react'
import { formatUnits } from 'viem'
import { useReadContracts, useChainId } from 'wagmi'
import { PREDICTION_MARKET_ABI, CONTRACTS } from '../lib/contracts'
import { usePlaceBet } from '../hooks/usePlaceBet'
import { useClaimWinnings } from '../hooks/useClaimWinnings'
import { useUserBets } from '../hooks/usePools'
import { sdk } from '@farcaster/miniapp-sdk'

type Props = { poolId: bigint; address: `0x${string}`; onBack: () => void }

const STATUS: Record<number, string> = { 0: 'Open', 1: 'Resolved', 2: 'No winner' }

function fmt(n: bigint) { return formatUnits(n, 6) }

function pct(num: bigint, den: bigint) {
  if (den === 0n) return '50%'
  return ((Number(num) / Number(den)) * 100).toFixed(1) + '%'
}

function timeLeft(deadline: bigint) {
  const diff = Number(deadline) - Math.floor(Date.now() / 1000)
  if (diff <= 0) return 'Ended'
  const h = Math.floor(diff / 3600)
  const m = Math.floor((diff % 3600) / 60)
  return h > 24 ? `${Math.floor(h / 24)}d left` : h > 0 ? `${h}h ${m}m left` : `${m}m left`
}

export function PoolDetail({ poolId, address, onBack }: Props) {
  const chainId = useChainId()
  const contractAddress = chainId === 1946
    ? CONTRACTS.minato.predictionMarket
    : CONTRACTS.soneium.predictionMarket

  const { data, isLoading, refetch } = useReadContracts({
    contracts: [{
      address: contractAddress,
      abi: PREDICTION_MARKET_ABI,
      functionName: 'getPool',
      args: [poolId],
    }],
  })

  const pool = data?.[0]?.result as {
    question: string; optionA: string; optionB: string
    deadline: bigint; totalA: bigint; totalB: bigint
    winner: number; status: number; creator: `0x${string}`
  } | undefined

  const userBetsResult = useUserBets(poolId, address)
  const [betA, betB, hasClaimed] = (() => {
    const r0 = userBetsResult.data?.[0]?.result as [bigint, bigint] | undefined
    const r1 = userBetsResult.data?.[1]?.result as boolean | undefined
    return [r0?.[0] ?? 0n, r0?.[1] ?? 0n, r1 ?? false]
  })()

  const { placeBet } = usePlaceBet()
  const { claim, isPending: claimPending } = useClaimWinnings()
  const [selectedOption, setSelectedOption] = useState<1 | 2 | null>(null)
  const [amount, setAmount] = useState('')
  const [betPending, setBetPending] = useState(false)
  const [error, setError] = useState('')
  const [txHash, setTxHash] = useState('')

  const handleBet = async () => {
    if (!selectedOption || !amount) { setError('Select an option and enter amount.'); return }
    const n = parseFloat(amount)
    if (isNaN(n) || n < 1) { setError('Minimum bet is 1 USDSC.'); return }
    setError('')
    setBetPending(true)
    try {
      await placeBet({ poolId, option: selectedOption, amountUsdsc: amount, address })
      setTxHash('Bet placed!')
      await refetch()
      // Haptic success feedback
      const ctx = await sdk.context
      if ((ctx as { features?: { haptics?: boolean } }).features?.haptics) {
        await sdk.actions.notificationOccurred({ type: 'success' })
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Transaction failed')
    } finally {
      setBetPending(false)
    }
  }

  const handleClaim = async () => {
    setError('')
    try {
      await claim(poolId)
      await refetch()
      const ctx = await sdk.context
      if ((ctx as { features?: { haptics?: boolean } }).features?.haptics) {
        await sdk.actions.notificationOccurred({ type: 'success' })
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Claim failed')
    }
  }

  if (isLoading || !pool) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100dvh' }}>
        <p style={{ color: 'var(--muted)' }}>Loading…</p>
      </div>
    )
  }

  const total = pool.totalA + pool.totalB
  const isOpen = pool.status === 0
  const isResolved = pool.status === 1
  const userWinOption = isResolved ? pool.winner : null
  const userBet = userWinOption === 1 ? betA : userWinOption === 2 ? betB : 0n
  const canClaim = isResolved && userBet > 0n && !hasClaimed

  return (
    <div style={{ maxWidth: 480, margin: '0 auto', padding: '16px 16px 32px' }}>
      <button
        className="btn-ghost"
        onClick={onBack}
        style={{ marginBottom: 16, padding: '8px 14px', fontSize: 13 }}
      >
        ← Back
      </button>

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 16 }}>
          <h2 style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.4 }}>{pool.question}</h2>
          <span
            className={`tag ${pool.status === 0 ? 'tag-open' : pool.status === 1 ? 'tag-resolved' : 'tag-nowinner'}`}
          >
            {STATUS[pool.status]}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
          {([pool.optionA, pool.optionB] as const).map((label, i) => {
            const opt = (i + 1) as 1 | 2
            const poolTotal = opt === 1 ? pool.totalA : pool.totalB
            const isWinner = pool.status === 1 && pool.winner === opt
            return (
              <div
                key={opt}
                style={{
                  flex: 1,
                  background: isWinner ? 'rgba(34,197,94,0.08)' : 'var(--bg)',
                  border: `1px solid ${isWinner ? 'var(--green)' : 'var(--border)'}`,
                  borderRadius: 10,
                  padding: '12px 14px',
                }}
              >
                <p style={{ fontWeight: 700, fontSize: 15, color: isWinner ? 'var(--green)' : 'var(--text)' }}>
                  {label}
                </p>
                <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                  {pct(poolTotal, total)}
                </p>
                <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                  {fmt(poolTotal)} USDSC
                </p>
              </div>
            )
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--muted)' }}>
          <span>Total pool: {fmt(total)} USDSC</span>
          <span>{timeLeft(pool.deadline)}</span>
        </div>

        {(betA > 0n || betB > 0n) && (
          <div className="card" style={{ marginTop: 14, background: 'var(--bg)', padding: 12 }}>
            <p style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>Your bets</p>
            {betA > 0n && <p style={{ fontSize: 13 }}>{pool.optionA}: {fmt(betA)} USDSC</p>}
            {betB > 0n && <p style={{ fontSize: 13 }}>{pool.optionB}: {fmt(betB)} USDSC</p>}
          </div>
        )}
      </div>

      {isOpen && (
        <div className="card">
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}>Place a bet</h3>

          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            {([pool.optionA, pool.optionB] as const).map((label, i) => {
              const opt = (i + 1) as 1 | 2
              return (
                <button
                  key={opt}
                  onClick={() => setSelectedOption(opt)}
                  style={{
                    flex: 1,
                    padding: '10px 0',
                    background: selectedOption === opt ? 'var(--accent)' : 'var(--bg)',
                    border: `1px solid ${selectedOption === opt ? 'var(--accent)' : 'var(--border)'}`,
                    borderRadius: 8,
                    color: selectedOption === opt ? '#fff' : 'var(--text)',
                    fontSize: 14,
                    fontWeight: 600,
                  }}
                >
                  {label}
                </button>
              )
            })}
          </div>

          <div style={{ position: 'relative', marginBottom: 14 }}>
            <input
              type="number"
              min="1"
              step="1"
              placeholder="Amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <span style={{
              position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
              fontSize: 13, color: 'var(--muted)', pointerEvents: 'none',
            }}>
              USDSC
            </span>
          </div>

          {selectedOption && amount && parseFloat(amount) >= 1 && (
            <div className="card" style={{ padding: 10, background: 'var(--bg)', marginBottom: 14, fontSize: 12, color: 'var(--muted)' }}>
              Estimated payout (if {selectedOption === 1 ? pool.optionA : pool.optionB} wins):
              {' '}
              <strong style={{ color: 'var(--text)' }}>
                {(() => {
                  const bet = parseFloat(amount) * 1e6
                  const winPool = selectedOption === 1 ? Number(pool.totalA) + bet : Number(pool.totalB) + bet
                  const totalPool = Number(total) + bet
                  const payout = (totalPool * 0.8 * bet) / winPool
                  return (payout / 1e6).toFixed(2)
                })()}
                {' '}USDSC
              </strong>
            </div>
          )}

          {txHash && <p style={{ color: 'var(--green)', fontSize: 13, marginBottom: 10 }}>{txHash}</p>}
          {error && <p className="error" style={{ marginBottom: 10 }}>{error}</p>}

          <button
            className="btn-primary"
            onClick={handleBet}
            disabled={betPending || !selectedOption || !amount}
            style={{ width: '100%', padding: 14 }}
          >
            {betPending ? 'Waiting for approval…' : 'Bet with USDSC'}
          </button>

          <p style={{ fontSize: 11, color: 'var(--muted)', textAlign: 'center', marginTop: 10 }}>
            Approve + bet in one click. Gas sponsored by Startale paymaster.
          </p>
        </div>
      )}

      {canClaim && (
        <div className="card">
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>Claim winnings</h3>
          <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 14 }}>
            You bet on the winning option. Claim your share of 80% of the pool.
          </p>
          {error && <p className="error" style={{ marginBottom: 10 }}>{error}</p>}
          <button className="btn-primary" onClick={handleClaim} disabled={claimPending} style={{ width: '100%', padding: 14 }}>
            {claimPending ? 'Claiming…' : 'Claim winnings'}
          </button>
        </div>
      )}

      {isResolved && hasClaimed && (
        <div className="card" style={{ textAlign: 'center', padding: 20 }}>
          <p style={{ color: 'var(--green)', fontWeight: 600 }}>Winnings claimed</p>
        </div>
      )}

      {pool.status === 2 && (
        <div className="card" style={{ textAlign: 'center', padding: 20 }}>
          <p style={{ color: 'var(--muted)', fontSize: 14 }}>
            No winner was declared. Pool funds went to the protocol.
          </p>
        </div>
      )}
    </div>
  )
}
