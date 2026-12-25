"use client"

import { useCallback, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { AppModal } from "@/components/ui/app-shell"
import {
  COMMON_TOKEN_SUGGESTIONS,
  TOKEN_CHAIN_LABELS,
  useSupportedTokens,
  saveSupportedTokens,
  type SupportedToken,
  type TokenChain,
} from "@/lib/crypto/crypto-tokens"
import { getCryptoLogo } from "@/lib/crypto/crypto-logos"
import { Check, ChevronDown, ChevronUp, Plus, Trash2, X } from "lucide-react"

const CHAINS: TokenChain[] = ["btc", "evm", "bep20", "sol", "xrp", "doge"]

export function SupportedTokensCard() {
  const { allTokens, loading } = useSupportedTokens()
  const [tokens, setTokens] = useState<SupportedToken[] | null>(null)
  const [saving, setSaving] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)

  // Add-token form state
  const [newSymbol, setNewSymbol] = useState("")
  const [newName, setNewName] = useState("")
  const [newCoingeckoId, setNewCoingeckoId] = useState("")
  const [newChain, setNewChain] = useState<TokenChain>("evm")

  const draft = tokens ?? allTokens

  const hasChanges = tokens !== null

  const handleToggle = useCallback(
    (index: number) => {
      const next = draft.map((t, i) => (i === index ? { ...t, enabled: !t.enabled } : t))
      setTokens(next)
    },
    [draft],
  )

  const handleRemove = useCallback(
    (index: number) => {
      const next = draft.filter((_, i) => i !== index)
      setTokens(next)
    },
    [draft],
  )

  const handleMoveUp = useCallback(
    (index: number) => {
      if (index === 0) return
      const next = [...draft]
      ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
      setTokens(next)
    },
    [draft],
  )

  const handleMoveDown = useCallback(
    (index: number) => {
      if (index >= draft.length - 1) return
      const next = [...draft]
      ;[next[index], next[index + 1]] = [next[index + 1], next[index]]
      setTokens(next)
    },
    [draft],
  )

  const handleAddToken = useCallback(() => {
    const symbol = newSymbol.trim().toUpperCase()
    if (!symbol) return

    const candidate: SupportedToken = {
      symbol,
      name: newName.trim() || symbol,
      coingeckoId: newCoingeckoId.trim().toLowerCase() || symbol.toLowerCase(),
      chain: newChain,
      enabled: true,
      order: draft.length,
    }

    // Replace if same symbol already exists
    const existing = draft.findIndex((t) => t.symbol === symbol)
    const next = [...draft]
    if (existing >= 0) {
      next[existing] = candidate
    } else {
      next.push(candidate)
    }
    setTokens(next)

    // Reset form
    setNewSymbol("")
    setNewName("")
    setNewCoingeckoId("")
    setNewChain("evm")
    setAddOpen(false)
    setShowSuggestions(false)
  }, [newSymbol, newName, newCoingeckoId, newChain, draft])

  const handlePickSuggestion = useCallback(
    (suggestion: (typeof COMMON_TOKEN_SUGGESTIONS)[number]) => {
      setNewSymbol(suggestion.symbol)
      setNewName(suggestion.name)
      setNewCoingeckoId(suggestion.coingeckoId)
      setNewChain(suggestion.chain)
      setShowSuggestions(false)
    },
    [],
  )

  const handleSave = async () => {
    setSaving(true)
    try {
      await saveSupportedTokens(draft)
      setTokens(null)
    } catch (err) {
      console.error("Failed to save tokens:", err)
    } finally {
      setSaving(false)
    }
  }

  const handleReset = () => setTokens(null)

  return (
    <Card className="border-slate-700/50 bg-gradient-to-br from-slate-800/90 to-slate-900/90">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg text-slate-200">
          <svg className="h-5 w-5 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          Supported Tokens
        </CardTitle>
        <CardDescription className="text-slate-400">
          Add, remove, and reorder supported tokens. Real-time prices will be shown across the app.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-sm text-slate-500">Loading tokens…</p>
        ) : (
          <div className="space-y-3">
            {draft.map((token, index) => (
              <div
                key={token.symbol}
                className="flex flex-wrap items-center gap-2 rounded-md border border-slate-700/50 bg-slate-900/60 px-3 py-2"
              >
                {/* Toggle enabled/disabled */}
                <button
                  onClick={() => handleToggle(index)}
                  className={`flex h-6 w-6 items-center justify-center rounded-full border text-xs font-bold transition-colors ${
                    token.enabled
                      ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-400"
                      : "border-slate-600 text-slate-500"
                  }`}
                  title={token.enabled ? "Enabled" : "Disabled"}
                >
                  {token.enabled && <Check className="h-3 w-3" />}
                </button>

                {/* Info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={getCryptoLogo(token.symbol)}
                                      alt={`${token.symbol} logo`}
                                      className="h-5 w-5 rounded-full object-contain"
                                      loading="lazy"
                                    />
                                    <span className="text-sm font-semibold text-slate-200">{token.symbol}</span>
                                    <span className="text-xs text-slate-400">{token.name}</span>
                                  </div>
                  <div className="flex gap-2 text-xs text-slate-500">
                    <span>{token.coingeckoId}</span>
                    <span>·</span>
                    <span>{TOKEN_CHAIN_LABELS[token.chain]}</span>
                  </div>
                </div>

                {/* Reorder */}
                <div className="flex items-center gap-0.5">
                  <button
                    onClick={() => handleMoveUp(index)}
                    disabled={index === 0}
                    className="rounded p-0.5 text-slate-500 hover:text-slate-300 disabled:opacity-30"
                    title="Move up"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleMoveDown(index)}
                    disabled={index >= draft.length - 1}
                    className="rounded p-0.5 text-slate-500 hover:text-slate-300 disabled:opacity-30"
                    title="Move down"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </div>

                {/* Remove */}
                <button
                  onClick={() => handleRemove(index)}
                  className="rounded p-0.5 text-red-400 hover:text-red-300"
                  title="Remove token"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}

            {/* Add token button */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAddOpen(true)}
              className="w-full border-dashed border-slate-600 text-slate-400 hover:border-slate-500 hover:text-slate-300"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Token
            </Button>

            {/* Save / Reset bar */}
            {hasChanges && (
              <div className="mt-4 flex items-center gap-3 rounded-md border border-amber-500/30 bg-amber-900/10 px-3 py-2">
                <p className="flex-1 text-xs text-amber-400">Unsaved changes</p>
                <Button size="sm" variant="ghost" onClick={handleReset} className="text-slate-400 hover:text-slate-300">
                  Reset
                </Button>
                <Button size="sm" onClick={handleSave} disabled={saving} className="bg-amber-600 hover:bg-amber-500 text-white">
                  {saving ? "Saving…" : "Save"}
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Add Token Modal */}
        <AppModal
          open={addOpen}
          onOpenChange={setAddOpen}
          size="sm"
          title="Add Supported Token"
          description="Enter the token details or pick from common suggestions."
          footer={
            <>
              <Button variant="outline" onClick={() => { setAddOpen(false); setShowSuggestions(false) }}>
                Cancel
              </Button>
              <Button onClick={handleAddToken} disabled={!newSymbol.trim()} className="bg-amber-600 hover:bg-amber-500 text-white">
                Add Token
              </Button>
            </>
          }
        >
          <div className="space-y-4 py-4">
            {/* Common suggestions */}
            {!showSuggestions ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowSuggestions(true)}
                className="w-full border-dashed border-slate-600 text-xs text-slate-400"
              >
                <Plus className="mr-1 h-3 w-3" />
                Pick from common tokens
              </Button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {COMMON_TOKEN_SUGGESTIONS.map((s) => (
                  <button
                    key={s.symbol}
                    onClick={() => handlePickSuggestion(s)}
                    className="rounded-md border border-slate-700/60 bg-slate-800/50 px-3 py-2 text-left text-sm text-slate-300 hover:border-slate-600 hover:bg-slate-700/50"
                  >
                    <span className="font-semibold">{s.symbol}</span>
                    <span className="ml-2 text-xs text-slate-500">{s.name}</span>
                  </button>
                ))}
                <button
                  onClick={() => setShowSuggestions(false)}
                  className="flex items-center justify-center rounded-md border border-slate-700/60 px-3 py-2 text-xs text-slate-500 hover:border-slate-600"
                >
                  <X className="mr-1 h-3 w-3" />
                  Custom
                </button>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Symbol (e.g. SOL)</label>
              <Input
                value={newSymbol}
                onChange={(e) => setNewSymbol(e.target.value)}
                placeholder="SOL"
                className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Name (e.g. Solana)</label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Solana"
                className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">CoinGecko ID (e.g. solana)</label>
              <Input
                value={newCoingeckoId}
                onChange={(e) => setNewCoingeckoId(e.target.value)}
                placeholder="solana"
                className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Blockchain</label>
              <div className="grid grid-cols-3 gap-2">
                {CHAINS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setNewChain(c)}
                    className={`rounded-md border px-2 py-1.5 text-xs transition-colors ${
                      newChain === c
                        ? "border-amber-500/50 bg-amber-500/10 text-amber-400"
                        : "border-slate-700/60 text-slate-400 hover:border-slate-600"
                    }`}
                  >
                    {TOKEN_CHAIN_LABELS[c]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </AppModal>
      </CardContent>
    </Card>
  )
}
