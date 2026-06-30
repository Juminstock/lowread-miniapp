import { useState } from 'react'
import { useCreatePool } from '../hooks/useCreatePool'

type Props = { address: `0x${string}`; onClose: () => void }

export function CreatePool({ onClose }: Props) {
  const { createPool, isPending } = useCreatePool()
  const [form, setForm] = useState({ question: '', optionA: '', optionB: '', hours: '24' })
  const [error, setError] = useState('')
  const [txHash, setTxHash] = useState('')

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!form.question.trim() || !form.optionA.trim() || !form.optionB.trim()) {
      setError('Fill in all fields.')
      return
    }
    const hours = parseFloat(form.hours)
    if (isNaN(hours) || hours < 0.1) {
      setError('Duration must be at least 0.1 hours.')
      return
    }

    try {
      const deadlineUnix = Math.floor(Date.now() / 1000) + Math.round(hours * 3600)
      const hash = await createPool({ question: form.question, optionA: form.optionA, optionB: form.optionB, deadlineUnix })
      setTxHash(hash)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Transaction failed')
    }
  }

  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)',
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 100,
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        className="card"
        style={{ width: '100%', maxWidth: 480, borderRadius: '16px 16px 0 0', padding: 24 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2 style={{ fontSize: 17, fontWeight: 700 }}>Create prediction pool</h2>
          <button className="btn-ghost" onClick={onClose} style={{ padding: '6px 12px' }}>✕</button>
        </div>

        {txHash ? (
          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <p style={{ color: 'var(--green)', fontWeight: 600, marginBottom: 8 }}>Pool created!</p>
            <p style={{ fontSize: 12, color: 'var(--muted)', wordBreak: 'break-all' }}>{txHash}</p>
            <button className="btn-primary" onClick={onClose} style={{ marginTop: 20, width: '100%' }}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 6 }}>
                Question
              </label>
              <input
                placeholder="Who will win the match today?"
                value={form.question}
                onChange={set('question')}
                maxLength={120}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 6 }}>
                  Option A
                </label>
                <input placeholder="Japan" value={form.optionA} onChange={set('optionA')} maxLength={40} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 6 }}>
                  Option B
                </label>
                <input placeholder="USA" value={form.optionB} onChange={set('optionB')} maxLength={40} />
              </div>
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 6 }}>
                Duration (hours)
              </label>
              <input type="number" min="0.1" step="0.1" value={form.hours} onChange={set('hours')} />
            </div>

            <div className="divider" style={{ margin: '4px 0' }} />

            <div className="card" style={{ padding: 12, background: 'var(--bg)' }}>
              <p style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.6 }}>
                Protocol fee: <strong style={{ color: 'var(--text)' }}>20%</strong> on resolution.
                Winners split <strong style={{ color: 'var(--text)' }}>80%</strong> of the pool proportionally.
                If no winner is declared, the full amount goes to the protocol.
              </p>
            </div>

            {error && <p className="error">{error}</p>}

            <button className="btn-primary" type="submit" disabled={isPending} style={{ width: '100%', padding: 14 }}>
              {isPending ? 'Waiting for approval…' : 'Create pool'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
