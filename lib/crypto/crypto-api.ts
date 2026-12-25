// Known fallback prices used when the CoinGecko API is unavailable.
const KNOWN_FALLBACK_PRICES: Record<string, number> = {
  bitcoin: 55000,
  ethereum: 3200,
  tether: 1,
  "dhn-token": 2.58,
  binancecoin: 580,
}

// Function to fetch cryptocurrency prices from CoinGecko
export async function fetchCryptoPrices(ids: string[]) {
  try {
    const response = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(",")}&vs_currencies=usd`)

    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`)
    }

    const data = await response.json()
    return data
  } catch (error) {
    console.error("Error fetching crypto prices:", error)

    // Return fallback prices for every requested id so callers never hit undefined.usd
    const fallback: Record<string, { usd: number }> = {}
    for (const id of ids) {
      fallback[id] = { usd: KNOWN_FALLBACK_PRICES[id] ?? 0 }
    }
    return fallback
  }
}

type WalletChain = "btc" | "evm" | "bep20" | "sol" | "xrp" | "doge"

// Address prefixes per chain (used for mock address generation).
const CHAIN_ADDRESS_CONFIG: Record<WalletChain, { prefix: string; length: number }> = {
  btc: { prefix: "1", length: 33 },
  evm: { prefix: "0x", length: 40 },
  bep20: { prefix: "bnb1", length: 38 },
  sol: { prefix: "sol", length: 44 },
  xrp: { prefix: "r", length: 34 },
  doge: { prefix: "D", length: 34 },
}

// Symbol -> chain fallback so legacy callers without an explicit chain still work.
const SYMBOL_CHAIN_FALLBACK: Record<string, WalletChain> = {
  BTC: "btc",
  BNB: "bep20",
  DOGE: "doge",
  SOL: "sol",
  XRP: "xrp",
}

// Function to generate a mock wallet address for a token
export function generateWalletAddress(tokenSymbol: string, chain?: WalletChain): string {
  const resolvedChain: WalletChain = chain || SYMBOL_CHAIN_FALLBACK[tokenSymbol] || "evm"
  const config = CHAIN_ADDRESS_CONFIG[resolvedChain] || CHAIN_ADDRESS_CONFIG.evm
  const chars = "abcdef0123456789"
  let address = config.prefix

  // Generate random characters for the address
  for (let i = 0; i < config.length; i++) {
    address += chars.charAt(Math.floor(Math.random() * chars.length))
  }

  return address
}

// Function to calculate transaction fee for sending crypto
export function calculateTransactionFee(amountInUsd: number): number {
  // 0.09% of transaction amount in USD
  return amountInUsd * 0.0009
}

// Function to calculate exchange fee
export function calculateExchangeFee(amountInUsd: number): number {
  // 0.5% of exchange amount in USD
  return amountInUsd * 0.005
}

// Function to get current crypto prices
export function getCurrentPrices() {
  return {
    BTC: 55000,
    ETH: 3200,
    USDT: 1,
    DHN: 2.58,
    BNB: 580,
  }
}
