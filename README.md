# Lowread — Prediction Market Mini App

Binary prediction pools on Soneium, settled in USDSC. Reference implementation for the Startale Mini App ecosystem.

## Architecture

```
lowread-miniapp/
├── contracts/       Solidity — PredictionMarket.sol (Hardhat)
├── frontend/        Vite + React + wagmi — the Mini App UI
└── backend/         Hono — notification webhook server
```

## How it works

1. Anyone creates a pool with a question, two options, and a deadline.
2. Users bet USDSC on either option. Approve + bet happen atomically via `wallet_sendCalls` (EIP-5792) — one tap, no double confirmation.
3. After the deadline the protocol owner resolves the pool.
4. Winners claim their proportional share of **80%** of the pool. Protocol keeps **20%** always. If no winner, 100% goes to the protocol.
5. The backend listens for NS webhooks and pushes "pool resolved" notifications to bettors.

## Setup

### 1. Install

```bash
pnpm install
```

### 2. Deploy the contract

```bash
cd contracts
cp .env.example .env     # fill in DEPLOYER_PRIVATE_KEY
pnpm deploy:minato       # Soneium Minato testnet
```

Copy the deployed address into `frontend/src/lib/contracts.ts`.

### 3. Run the frontend

```bash
pnpm dev   # starts Vite on localhost:5173
```

Register `http://localhost:5173` in the [Startale Mini App sandbox](https://github.com/StartaleGroup/miniapp-sandbox).

### 4. Run the backend

```bash
cd backend
cp .env.example .env     # fill in NS_JWKS_URL, INTERNAL_SECRET
pnpm dev                 # starts on port 3000
```

Expose it with ngrok for local NS webhook testing:
```bash
ngrok http 3000
```
Register the resulting URL as `webhookUrl` in `public/.well-known/farcaster.json`.

## Contract security

- `ReentrancyGuard` on all state-mutating user functions
- `SafeERC20` for all USDSC transfers
- Resolution is owner-only and only possible after the deadline
- Fee accounting is separate from bet accounting — `accumulatedFees` is tracked independently
- Double-claim prevention via `_claimed` mapping

## Documentation issues found during development

| Issue | Location |
|-------|----------|
| `quickstart.mdx` imports `soneium` from `wagmi/chains` but Minato testnet needs `soneiumMinato` — chain ID mismatch for testnet developers | `miniapps/quickstart.mdx` step 2 |
| `notifications.mdx` mentions `NS_JWKS_URL` but provides no staging value or self-hosted JWKS instructions for local testing | `miniapps/notifications.mdx` |
| `pay-with-usdsc.mdx` Note says "read decimals at runtime" but the code example hardcodes `parseUnits(amount, 6)` — contradictory | `app-sdk/pay-with-usdsc.mdx` |

## Docs claims verified

| Claim | Status |
|-------|--------|
| `wallet_sendCalls` batches approve+placeBet atomically (EIP-5792) | Implemented in `frontend/src/hooks/usePlaceBet.ts` |
| `sdk.actions.ready()` required on mount | `frontend/src/App.tsx` |
| `startaleConnector()` replaces Farcaster connector in wagmi | `frontend/src/wagmi.ts` |
| Haptic feedback gated on `features.haptics` | Used after bet and claim in `PoolDetail.tsx` |
| NS verify-before-parse order enforced | `backend/src/index.ts` |
| USDSC Minato: `0xF2c10dC1beB13ee96036DE3F922eA871Ff2e0A7e` | `frontend/src/lib/contracts.ts` |
