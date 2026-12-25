"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  ACTION_FEE_CATALOG,
  CRYPTO_TOKENS,
  DEFAULT_ACTION_FEES,
  cloneActionFees,
  formatFeeAmount,
  getActionFee,
  loadActionFees,
  mergeActionFees,
  saveActionFees,
  type ActionFee,
  type ActionFeeKey,
  type ActionFeeMap,
} from "@/lib/action-fees"
import { Check, Coins, Loader2, Percent, RotateCcw, Wallet } from "lucide-react"

const inputClass = "bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
const labelClass = "text-xs font-semibold uppercase tracking-wide text-slate-400"

export function ActionFeesCard() {
  const [fees, setFees] = useState<ActionFeeMap>(() => cloneActionFees(DEFAULT_ACTION_FEES))
  const [baseline, setBaseline] = useState<ActionFeeMap>(() => cloneActionFees(DEFAULT_ACTION_FEES))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const loaded = await loadActionFees()
    setFees(loaded)
    setBaseline(loaded)
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const dirty = useMemo(() => JSON.stringify(fees) !== JSON.stringify(baseline), [fees, baseline])

  const activeCount = useMemo(
    () => ACTION_FEE_CATALOG.filter((meta) => getActionFee(fees, meta.key)).length,
    [fees],
  )

  function patch(key: ActionFeeKey, field: keyof ActionFee, value: ActionFee[keyof ActionFee]) {
    setFees((prev) => ({
      ...prev,
      [key]: { ...prev[key], [field]: value },
    }))
    setMessage(null)
  }

  async function handleSave() {
    setSaving(true)
    setMessage(null)
    const ok = await saveActionFees(fees)
    if (ok) {
      setBaseline(cloneActionFees(fees))
      setMessage({ type: "success", text: "Action fees saved. They apply to the next admin action." })
    } else {
      setMessage({ type: "error", text: "Could not save action fees. Please try again." })
    }
    setSaving(false)
  }

  function handleReset() {
    setFees(cloneActionFees(mergeActionFees(baseline)))
    setMessage(null)
  }

  return (
    <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-slate-100">
          <Percent className="h-5 w-5 text-amber-400" />
          Action Fees
        </CardTitle>
        <CardDescription className="text-slate-400">
          Attach a flat fee to any admin action. Fees can be charged in fiat from the customer account
          balance or in crypto from their wallet.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-700/70 bg-slate-900/60 px-2.5 py-1">
            <Wallet className="h-3.5 w-3.5 text-amber-400" />
            {activeCount} active {activeCount === 1 ? "fee" : "fees"}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-700/70 bg-slate-900/60 px-2.5 py-1">
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            {ACTION_FEE_CATALOG.length} configurable actions
          </span>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading fee configuration...
          </div>
        ) : (
          <div className="space-y-3">
            {ACTION_FEE_CATALOG.map((meta) => {
              const fee = fees[meta.key]
              return (
                <div
                  key={meta.key}
                  className={`rounded-lg border p-3 transition-colors ${
                    fee.enabled ? "border-amber-500/40 bg-slate-900/60" : "border-slate-700/50 bg-slate-900/40"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-200">{meta.label}</p>
                      <p className="text-xs text-slate-500">{meta.description}</p>
                      {meta.enforced === false && (
                        <p className="mt-1 text-[11px] text-amber-500/70">
                          Saved for later — no live flow charges this fee yet.
                        </p>
                      )}
                    </div>
                    <label className="flex cursor-pointer select-none items-center gap-2 text-xs text-slate-300">
                      <input
                        type="checkbox"
                        checked={fee.enabled}
                        onChange={(e) => patch(meta.key, "enabled", e.target.checked)}
                        className="h-4 w-4 rounded border-slate-600 bg-slate-900 accent-amber-500"
                      />
                      Charge a fee
                    </label>
                  </div>

                  {fee.enabled ? (
                    <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-700/50 pt-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="space-y-1">
                        <label className={labelClass}>Fee amount</label>
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={String(fee.amount)}
                          onChange={(e) => patch(meta.key, "amount", Math.max(0, Number(e.target.value) || 0))}
                          className={inputClass}
                        />
                      </div>

                      {fee.chargeInCrypto ? (
                        <div className="space-y-1">
                          <label className={labelClass}>Crypto token</label>
                          <select
                            value={fee.cryptoToken}
                            onChange={(e) => patch(meta.key, "cryptoToken", e.target.value)}
                            className="h-10 w-full rounded-md border border-slate-700/70 bg-slate-900/80 px-3 text-sm text-slate-200"
                          >
                            {CRYPTO_TOKENS.map((token) => (
                              <option key={token} value={token}>
                                {token}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <label className={labelClass}>Currency</label>
                          <Input
                            value={fee.currency}
                            onChange={(e) => patch(meta.key, "currency", e.target.value.toUpperCase())}
                            className={inputClass}
                          />
                        </div>
                      )}

                      <div className="space-y-1">
                        <label className={labelClass}>Charge in crypto</label>
                        <label className="flex h-10 cursor-pointer items-center gap-2 rounded-md border border-slate-700/70 bg-slate-900/80 px-3 text-sm text-slate-300">
                          <input
                            type="checkbox"
                            checked={fee.chargeInCrypto}
                            onChange={(e) => patch(meta.key, "chargeInCrypto", e.target.checked)}
                            className="h-4 w-4 rounded border-slate-600 bg-slate-900 accent-amber-500"
                          />
                          From wallet
                        </label>
                      </div>

                      <div className="space-y-1">
                        <label className={labelClass}>Preview</label>
                        <div className="flex h-10 items-center rounded-md border border-slate-700/50 bg-slate-950/60 px-3 text-sm font-medium text-amber-300">
                          {formatFeeAmount(fee)}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}

        {message ? (
          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
              message.type === "success"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/40 bg-red-500/10 text-red-300"
            }`}
          >
            {message.type === "success" ? <Check className="h-4 w-4" /> : null}
            {message.text}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-700/50 pt-4">
          <Button
            variant="outline"
            onClick={handleReset}
            disabled={saving || !dirty}
            className="border-slate-700/70 text-slate-300 hover:bg-slate-800/60"
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Discard changes
          </Button>
          <Button
            onClick={handleSave}
            disabled={saving || !dirty}
            className="bg-amber-600 text-white hover:bg-amber-500"
          >
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
            {saving ? "Saving..." : "Save action fees"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export default ActionFeesCard
