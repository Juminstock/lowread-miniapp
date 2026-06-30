// Update these after deploying PredictionMarket.sol
export const CONTRACTS = {
  minato: {
    predictionMarket: '0x0000000000000000000000000000000000000000' as `0x${string}`,
    usdsc: '0xF2c10dC1beB13ee96036DE3F922eA871Ff2e0A7e' as `0x${string}`,
  },
  soneium: {
    predictionMarket: '0x0000000000000000000000000000000000000000' as `0x${string}`,
    usdsc: '0x3f99231dD03a9F0E7e3421c92B7b90fbe012985a' as `0x${string}`,
  },
} as const

export const PREDICTION_MARKET_ABI = [
  {
    type: 'function',
    name: 'createPool',
    inputs: [
      { name: 'question', type: 'string' },
      { name: 'optionA', type: 'string' },
      { name: 'optionB', type: 'string' },
      { name: 'deadline', type: 'uint256' },
    ],
    outputs: [{ name: 'poolId', type: 'uint256' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'placeBet',
    inputs: [
      { name: 'poolId', type: 'uint256' },
      { name: 'option', type: 'uint8' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'claimWinnings',
    inputs: [{ name: 'poolId', type: 'uint256' }],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'getPool',
    inputs: [{ name: 'poolId', type: 'uint256' }],
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'question', type: 'string' },
          { name: 'optionA', type: 'string' },
          { name: 'optionB', type: 'string' },
          { name: 'deadline', type: 'uint256' },
          { name: 'totalA', type: 'uint256' },
          { name: 'totalB', type: 'uint256' },
          { name: 'winner', type: 'uint8' },
          { name: 'status', type: 'uint8' },
          { name: 'creator', type: 'address' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getUserBets',
    inputs: [
      { name: 'poolId', type: 'uint256' },
      { name: 'user', type: 'address' },
    ],
    outputs: [
      { name: 'betA', type: 'uint256' },
      { name: 'betB', type: 'uint256' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'hasClaimed',
    inputs: [
      { name: 'poolId', type: 'uint256' },
      { name: 'user', type: 'address' },
    ],
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'poolCount',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'event',
    name: 'PoolCreated',
    inputs: [
      { name: 'poolId', type: 'uint256', indexed: true },
      { name: 'creator', type: 'address', indexed: true },
      { name: 'question', type: 'string', indexed: false },
      { name: 'optionA', type: 'string', indexed: false },
      { name: 'optionB', type: 'string', indexed: false },
      { name: 'deadline', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'BetPlaced',
    inputs: [
      { name: 'poolId', type: 'uint256', indexed: true },
      { name: 'bettor', type: 'address', indexed: true },
      { name: 'option', type: 'uint8', indexed: false },
      { name: 'amount', type: 'uint256', indexed: false },
    ],
  },
] as const
