import { startaleConnector } from '@startale/app-sdk'
import { http, createConfig } from 'wagmi'
import { soneiumMinato } from 'wagmi/chains'

// Using Minato testnet for development; swap to soneium for production
export const config = createConfig({
  chains: [soneiumMinato],
  connectors: [startaleConnector()],
  transports: {
    [soneiumMinato.id]: http(),
  },
})
