"use client"

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"
import { doc, onSnapshot, setDoc, serverTimestamp } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { fetchCryptoPrices } from "@/lib/crypto/crypto-api"

export const SUPPORTED_TOKENS_DOC = "supportedTokens"

export type TokenChain = "btc" | "evm" | "bep20" | "sol" | "xrp" | "doge"

export interface SupportedToken {
  symbol: string // UPPERCASE, e.g. "BTC"
  name: string // "Bitcoin"
  coingeckoId: string // lowercase, e.g. "bitcoin"
  chain: TokenChain
  enabled: boolean
  order: number
}

export const TOKEN_CHAIN_LABELS: Record<TokenChain, string> = {
  btc: "Bitcoin",
  evm: "EVM (ETH/USDT)",
  bep20: "BEP-20 (BNB)",
  sol: "Solana",
  xrp: "XRP Ledger",
  doge: "Dogecoin",
}

export const COMMON_TOKEN_SUGGESTIONS: Array<{
  symbol: string
  name: string
  coingeckoId: string
  chain: TokenChain
}> = [
  { symbol: "USDC", name: "USD Coin", coingeckoId: "usd-coin", chain: "evm" },
  { symbol: "SOL", name: "Solana", coingeckoId: "solana", chain: "sol" },
  { symbol: "XRP", name: "XRP", coingeckoId: "ripple", chain: "xrp" },
  { symbol: "DOGE", name: "Dogecoin", coingeckoId: "dogecoin", chain: "doge" },
  { symbol: "ADA", name: "Cardano", coingeckoId: "cardano", chain: "evm" },
  { symbol: "LTC", name: "Litecoin", coingeckoId: "litecoin", chain: "btc" },
]

export const DEFAULT_SUPPORTED_TOKENS: SupportedToken[] = [
  {
    symbol: "BTC",
    name: "Bitcoin",
    coingeckoId: "bitcoin",
    chain: "btc",
    enabled: true,
    order: 0,
  },
  {
    symbol: "ETH",
    name: "Ethereum",
    coingeckoId: "ethereum",
    chain: "evm",
    enabled: true,
    order: 1,
  },
  {
    symbol: "USDT",
    name: "Tether",
    coingeckoId: "tether",
    chain: "evm",
    enabled: true,
    order: 2,
  },
  {
    symbol: "DHN",
    name: "DHN Token",
    coingeckoId: "dhn-token",
    chain: "evm",
    enabled: true,
    order: 3,
  },
  {
    symbol: "BNB",
    name: "Binance Coin",
    coingeckoId: "binancecoin",
    chain: "bep20",
    enabled: true,
    order: 4,
  },
]

// Fallback prices used when the CoinGecko API is unavailable.
// Mirrors the historical fallback in crypto-api.ts.
export const FALLBACK_PRICES: Record<string, number> = {
  bitcoin: 55000,
  ethereum: 3200,
  tether: 1,
  "dhn-token": 2.58,
  binancecoin: 580,
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0 ? value : fallback
}

function asChain(value: unknown, fallback: TokenChain): TokenChain {
  const chains: TokenChain[] = ["btc", "evm", "bep20", "sol", "xrp", "doge"]
  return typeof value === "string" && (chains as string[]).includes(value) ? (value as TokenChain) : fallback
}

/**
 * Merges a stored tokens document over the defaults so a partial or legacy
 * document never silently drops a token the app expected to exist.
 *
 * Once a tokens document exists it is authoritative: the admin may add and
 * remove tokens freely, so we do NOT re-attach deleted defaults. Defaults are
 * only used when no document has been saved yet.
 */
export function mergeSupportedTokens(raw: Record<string, any> | null | undefined): SupportedToken[] {
  const defaults = DEFAULT_SUPPORTED_TOKENS.map((t) => ({ ...t }))
  if (!raw || !Array.isArray(raw.tokens)) return defaults

  const stored = raw.tokens
    .filter((item: unknown) => item && typeof item === "object")
    .map((item: Record<string, unknown>, index: number) => ({
      symbol: asString(item.symbol, "").toUpperCase().trim(),
      name: asString(item.name, "Token"),
      coingeckoId: asString(item.coingeckoId, "").toLowerCase().trim(),
      chain: asChain(item.chain, "evm"),
      enabled: item.enabled !== false,
      order: typeof item.order === "number" ? item.order : index,
    }))
    .filter((item: SupportedToken) => item.symbol.length > 0 && item.coingeckoId.length > 0)

  // Stored list is authoritative when the document exists.
  if (stored.length > 0 || Array.isArray(raw.tokens)) {
    return stored.sort((a, b) => a.order - b.order)
  }
  return defaults
}

/**
 * Reads the supported-tokens document and merges it over defaults.
 * Admin UI uses this before writing back through saveSupportedTokens.
 */
export async function getSupportedTokens(): Promise<SupportedToken[]> {
  try {
    const { getDoc } = await import("firebase/firestore")
    const snapshot = await getDoc(doc(db, "settings", SUPPORTED_TOKENS_DOC))
    return mergeSupportedTokens(snapshot.exists() ? (snapshot.data() as Record<string, any>) : null)
  } catch (error) {
    console.error("Error reading supported tokens:", error)
    return DEFAULT_SUPPORTED_TOKENS.map((t) => ({ ...t }))
  }
}

/**
 * Persists the full ordered token list. Tokens with enabled:false are kept in
 * the document so an admin can re-enable them later without re-adding.
 */
export async function saveSupportedTokens(tokens: SupportedToken[]): Promise<void> {
  const ordered = tokens
    .map((t, index) => ({ ...t, order: index }))
    .sort((a, b) => a.order - b.order)

  await setDoc(
    doc(db, "settings", SUPPORTED_TOKENS_DOC),
    {
      tokens: ordered,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

interface SupportedTokensContextValue {
  allTokens: SupportedToken[] // every token, enabled or not, ordered
  tokens: SupportedToken[] // enabled only, ordered
  prices: Record<string, number> // keyed by lowercase symbol, e.g. { btc: 55000 }
  loading: boolean
  refreshPrices: () => Promise<void>
}

const SupportedTokensContext = createContext<SupportedTokensContextValue>({
  allTokens: DEFAULT_SUPPORTED_TOKENS,
  tokens: DEFAULT_SUPPORTED_TOKENS.filter((t) => t.enabled),
  prices: {},
  loading: true,
  refreshPrices: async () => {},
})

/**
 * Live supported-token list + realtime price board. Mounted once at the app
 * root so every page (user dashboard + admin) shares the same list and prices.
 */
export function SupportedTokensProvider({ children }: { children: ReactNode }) {
  const [allTokens, setAllTokens] = useState<SupportedToken[]>(DEFAULT_SUPPORTED_TOKENS)
  const [prices, setPrices] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)

  const loadPrices = useCallback(async (tokenList: SupportedToken[]) => {
    const ids = tokenList.filter((t) => t.enabled && t.coingeckoId).map((t) => t.coingeckoId)
    if (ids.length === 0) {
      setPrices({})
      return
    }

    try {
      const data = (await fetchCryptoPrices(ids)) as Record<string, { usd?: number }>
      const next: Record<string, number> = {}
      for (const id of ids) {
        const raw = Array.isArray(data) ? undefined : data?.[id]?.usd
        const value = typeof raw === "number" && Number.isFinite(raw) ? raw : FALLBACK_PRICES[id] ?? 0
        next[id] = value
      }
      setPrices(next)
    } catch (error) {
      console.error("Error refreshing token prices:", error)
    }
  }, [])

  const refreshPrices = useCallback(async () => {
    await loadPrices(allTokens)
  }, [allTokens, loadPrices])

  // Subscribe to the Firestore tokens doc.
  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined

    try {
      unsubscribe = onSnapshot(
        doc(db, "settings", SUPPORTED_TOKENS_DOC),
        (snapshot) => {
          if (!active) return
          const merged = mergeSupportedTokens(snapshot.exists() ? (snapshot.data() as Record<string, any>) : null)
          setAllTokens(merged)
          void loadPrices(merged)
          setLoading(false)
        },
        () => {
          if (!active) return
          setLoading(false)
        },
      )
    } catch {
      setLoading(false)
    }

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [loadPrices])

  // Poll prices every 60s so conversion is kept reasonably fresh.
  useEffect(() => {
    const interval = setInterval(() => {
      void loadPrices(allTokens)
    }, 60_000)
    return () => clearInterval(interval)
  }, [allTokens, loadPrices])

  const values: SupportedTokensContextValue = {
    allTokens,
    tokens: allTokens.filter((t) => t.enabled).sort((a, b) => a.order - b.order),
    prices,
    loading,
    refreshPrices,
  }

  return <SupportedTokensContext.Provider value={values}>{children}</SupportedTokensContext.Provider>
}

export function useSupportedTokens() {
  return useContext(SupportedTokensContext)
}

/**
 * Maps a lowercase, dot/paren-stripped token symbol to the price board key.
 * The price board is keyed by coingecko id; this rolls up to the symbol level
 * (e.g. usdt -> usd value at that instant is always 1 for stablecoins).
 */
export function getTokenUsdPrice(prices: Record<string, number>, coingeckoId: string): number {
  const direct = prices[coingeckoId]
  if (typeof direct === "number" && Number.isFinite(direct)) return direct
  return FALLBACK_PRICES[coingeckoId] ?? 0
}

// Re-export convenience so callers don't need a separate import for the id.