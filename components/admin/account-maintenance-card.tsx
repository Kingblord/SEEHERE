"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { migrateAllAccountNumbers, type AccountNumberMigrationResult } from "@/lib/account-migration"
import { AlertTriangle, CheckCircle2, Loader2, Wrench } from "lucide-react"

export function AccountMaintenanceCard() {
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<AccountNumberMigrationResult | null>(null)
  const [error, setError] = useState("")

  async function handleRepair() {
    setRunning(true)
    setError("")
    setResult(null)
    try {
      const outcome = await migrateAllAccountNumbers()
      setResult(outcome)
    } catch (err) {
      console.error("Account number migration failed:", err)
      setError("The repair run failed. Please try again.")
    } finally {
      setRunning(false)
    }
  }

  return (
    <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10">
            <Wrench className="h-5 w-5 text-amber-400" />
          </div>
          <div>
            <CardTitle className="text-slate-100">Account number maintenance</CardTitle>
            <CardDescription className="text-slate-400">
              Normalise legacy 8-digit account numbers to the 10-digit standard.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-lg border border-slate-700/50 bg-slate-900/40 p-3">
          <p className="text-xs text-slate-400">
            Lookups and transfers only accept 10-digit account numbers. This scans every account and left-pads any
            short number to ten digits while keeping existing numbers unique.
          </p>
        </div>

        {result && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <p className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4" />
              Repair finished
            </p>
            <p className="mt-1">
              {result.scanned} scanned · {result.updated} updated · {result.failed} failed
            </p>
            {result.changes.length > 0 && (
              <ul className="mt-2 space-y-0.5 font-mono text-[11px] text-emerald-300/80">
                {result.changes.slice(0, 10).map((change) => (
                  <li key={change.accountId}>
                    {change.from} → {change.to}
                  </li>
                ))}
                {result.changes.length > 10 && <li>… and {result.changes.length - 10} more</li>}
              </ul>
            )}
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <Button
          type="button"
          onClick={handleRepair}
          disabled={running}
          className="bg-amber-600 hover:bg-amber-500 text-white"
        >
          {running ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Scanning accounts...
            </>
          ) : (
            "Repair account numbers"
          )}
        </Button>
      </CardContent>
    </Card>
  )
}

export default AccountMaintenanceCard
