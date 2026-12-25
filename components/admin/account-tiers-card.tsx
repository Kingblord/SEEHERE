"use client"

import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  DEFAULT_TIER_ORDER,
  loadAccountTiers,
  saveAccountTiers,
  type AccountTier,
  type AccountTierMap,
} from "@/lib/account-tiers"

export function AccountTiersCard() {
  const [tiers, setTiers] = useState<AccountTierMap | null>(null)
  const [savedTiers, setSavedTiers] = useState<AccountTierMap | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let mounted = true
    loadAccountTiers().then((loaded) => {
      if (!mounted) return
      setTiers(loaded)
      setSavedTiers(loaded)
      setLoading(false)
    })
    return () => {
      mounted = false
    }
  }, [])

  const draft = tiers
  const hasChanges =
    tiers !== null && savedTiers !== null && JSON.stringify(tiers) !== JSON.stringify(savedTiers)

  const handleField = useCallback(
    (tierId: string, field: keyof AccountTier, value: string) => {
      setTiers((prev) => {
        if (!prev) return prev
        const tier = prev[tierId]
        if (!tier) return prev
        const next = { ...tier }
        if (field === "name" || field === "description") {
          next[field] = value
        } else {
          const n = Number(value)
          if (Number.isFinite(n) && n >= 0) next[field] = n as never
        }
        return { ...prev, [tierId]: next }
      })
    },
    [],
  )

  const handleSave = async () => {
    if (!draft) return
    setSaving(true)
    try {
      await saveAccountTiers(draft)
      setTiers(draft)
        setSavedTiers(draft)
      } catch (err) {
        console.error("Failed to save account tiers:", err)
      } finally {
        setSaving(false)
      }
    }

    const handleReset = async () => {
      setSaving(true)
      try {
        const loaded = await loadAccountTiers()
        setTiers(loaded)
        setSavedTiers(loaded)
      } catch (err) {
        console.error("Failed to reload account tiers:", err)
      } finally {
        setSaving(false)
      }
    }

  return (
    <Card className="border-slate-700/50 bg-gradient-to-br from-slate-800/90 to-slate-900/90">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg text-slate-200">
          <svg className="h-5 w-5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
            />
          </svg>
          Account Tiers & Limits
        </CardTitle>
        <CardDescription className="text-slate-400">
          Every user belongs to a tier that sets their transfer limits. Per-user overrides live on the Limits page.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-sm text-slate-500">Loading tiers…</p>
        ) : draft ? (
          <div className="space-y-4">
            {DEFAULT_TIER_ORDER.map((tierId) => {
              const tier = draft[tierId]
              if (!tier) return null
              return (
                <div
                  key={tierId}
                  className="rounded-md border border-slate-700/50 bg-slate-900/60 px-3 py-3"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
                        <Input
                          value={tier.name}
                          onChange={(e) => handleField(tierId, "name", e.target.value)}
                          className="h-7 w-44 border-slate-700/70 bg-slate-900/80 px-2 text-sm font-semibold text-slate-200"
                        />
                        <span className="text-xs uppercase tracking-wide text-slate-500">{tierId}</span>
                      </div>
                      <Input
                        value={tier.description}
                        onChange={(e) => handleField(tierId, "description", e.target.value)}
                        className="mt-1 h-7 w-full border-slate-700/70 bg-slate-900/80 px-2 text-xs text-slate-400"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-slate-500">
                        Per Tx
                      </label>
                      <Input
                        type="number"
                        value={tier.maxTransferLimit}
                        onChange={(e) => handleField(tierId, "maxTransferLimit", e.target.value)}
                        className="h-9 border-slate-700/70 bg-slate-900/80 text-sm text-slate-200"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-slate-500">
                        Daily
                      </label>
                      <Input
                        type="number"
                        value={tier.dailyTransferLimit}
                        onChange={(e) => handleField(tierId, "dailyTransferLimit", e.target.value)}
                        className="h-9 border-slate-700/70 bg-slate-900/80 text-sm text-slate-200"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-slate-500">
                        Monthly
                      </label>
                      <Input
                        type="number"
                        value={tier.monthlyTransferLimit}
                        onChange={(e) => handleField(tierId, "monthlyTransferLimit", e.target.value)}
                        className="h-9 border-slate-700/70 bg-slate-900/80 text-sm text-slate-200"
                      />
                    </div>
                  </div>
                </div>
              )
            })}

            {(hasChanges || saving) && (
              <div className="flex items-center gap-3 rounded-md border border-emerald-500/30 bg-emerald-900/10 px-3 py-2">
                <p className="flex-1 text-xs text-emerald-400">
                  {saving ? "Saving…" : "Unsaved changes — these apply across the whole system."}
                </p>
                <Button size="sm" variant="ghost" onClick={handleReset} disabled={saving} className="text-slate-400 hover:text-slate-300">
                  Reset
                </Button>
                <Button
                  size="sm"
                  onClick={handleSave}
                  disabled={saving}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  {saving ? "Saving…" : "Save"}
                </Button>
              </div>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}