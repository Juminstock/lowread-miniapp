import { useEffect, useState } from 'react'
import { sdk } from '@farcaster/miniapp-sdk'
import { useAccount, useConnect } from 'wagmi'
import { PoolList } from './components/PoolList'
import { CreatePool } from './components/CreatePool'
import { PoolDetail } from './components/PoolDetail'

type View = { type: 'list' } | { type: 'detail'; poolId: bigint }

export function App() {
  const { address, isConnected } = useAccount()
  const { connect, connectors } = useConnect()
  const [view, setView] = useState<View>({ type: 'list' })
  const [showCreate, setShowCreate] = useState(false)

  // Required: signal the Startale host the mini app has loaded
  useEffect(() => {
    sdk.actions.ready()
  }, [])

  // Auto-connect inside the Startale host
  useEffect(() => {
    if (!isConnected && connectors.length > 0) {
      connect({ connector: connectors[0] })
    }
  }, [isConnected, connectors, connect])

  if (!isConnected) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100dvh', gap: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 700 }}>Lowread</h2>
        <p style={{ color: 'var(--muted)', fontSize: 14 }}>Connecting wallet…</p>
      </div>
    )
  }

  if (view.type === 'detail') {
    return (
      <PoolDetail
        poolId={view.poolId}
        address={address!}
        onBack={() => setView({ type: 'list' })}
      />
    )
  }

  return (
    <div style={{ maxWidth: 480, margin: '0 auto', padding: '16px 16px 32px' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.02em' }}>Lowread</h1>
          <p style={{ fontSize: 12, color: 'var(--muted)' }}>
            {address?.slice(0, 6)}…{address?.slice(-4)}
          </p>
        </div>
        <button className="btn-primary" onClick={() => setShowCreate(true)}>
          + Create pool
        </button>
      </header>

      <PoolList onSelect={(poolId) => setView({ type: 'detail', poolId })} />

      {showCreate && (
        <CreatePool
          address={address!}
          onClose={() => setShowCreate(false)}
        />
      )}
    </div>
  )
}
