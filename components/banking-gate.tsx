"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { KeyRound, Loader2, Lock, ShieldAlert, Snowflake } from "lucide-react"
import { doc } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { getCurrentUser } from "@/lib/auth-utils"
import { safeGetDoc } from "@/lib/safe-doc"
import { getBankingReadiness, type BankingReadiness } from "@/lib/access-control"
import { hasPin, PIN_MAX_LENGTH, PIN_MIN_LENGTH, sanitizePin, verifyUserPin } from "@/lib/pin"
import { AppModal } from "@/components/ui/app-shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/**
 * Loads the signed-in user's document and derives what they are allowed to do.
 * `readiness` is null while loading and also when there is no user session.
 */
export function useBankingReadiness() {
  const [readiness, setReadiness] = useState<BankingReadiness | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const user = getCurrentUser()
    if (!user) {
      setReadiness(null)
      setLoading(false)
      return
    }

    try {
      const snapshot = await safeGetDoc(doc(db, "users", user.uid), "users")
      const data = snapshot.exists() ? (snapshot.data() as Record<string, unknown>) : null
      setReadiness(getBankingReadiness(data))
    } catch (error) {
      console.error("Unable to load banking readiness:", error)
      setReadiness(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { readiness, loading, refresh }
}

interface BankingGateProps {
  readiness: BankingReadiness | null
  loading?: boolean
  /** Shown above the blockers, e.g. "Transfers are locked" */
  heading?: string
  /** Narrows the gate to a single requirement instead of the full `canBank` check. */
  require?: "kyc" | "pin" | "all"
  children: React.ReactNode
}

/**
 * Blocks a banking feature until KYC is approved and a transaction PIN exists.
 * Renders the actionable blocker list instead of the feature.
 */
export function BankingGate({
  readiness,
  loading = false,
  heading = "This feature is locked",
  require = "all",
  children,
}: BankingGateProps) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Checking your account status...
      </div>
    )
  }

  const blockers =
    readiness?.blockers.filter((blocker) => require === "all" || blocker.code === require) ?? []

  if (blockers.length === 0) return <>{children}</>

  return (
    <div className="mx-auto max-w-2xl space-y-4 py-4">
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-5">
        <div className="mb-2 flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-amber-400" />
          <h2 className="text-base font-semibold text-white">{heading}</h2>
        </div>
        <p className="text-sm text-amber-200/80">
          Complete the steps below to unlock this feature. You can still sign in, view your balances and
          receive money in the meantime.
        </p>
      </div>

      {blockers.map((blocker) => (
        <div
          key={blocker.code}
          className="rounded-xl border border-slate-700 bg-slate-900/60 p-4 sm:p-5"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-lg bg-slate-800 p-2">
              {blocker.code === "pin" ? (
                <KeyRound className="h-4 w-4 text-amber-400" />
                            ) : blocker.code === "frozen" ? (
                              <Snowflake className="h-4 w-4 text-blue-400" />
                            ) : (
                              <Lock className="h-4 w-4 text-amber-400" />
                            )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-white">{blocker.title}</p>
              <p className="mt-1 text-sm text-slate-400">{blocker.description}</p>
              <Button asChild size="sm" className="mt-3">
                <Link href={blocker.href}>{blocker.actionLabel}</Link>
              </Button>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

interface PinDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  description?: React.ReactNode
  confirmLabel?: string
  /** Called only after the entered PIN matches the stored one. */
  onVerified: () => void | Promise<void>
}

/**
 * Shared transaction-PIN prompt used by transfers, card requests and any other
 * action that must be authorised. Built on the common AppModal shell.
 */
export function PinDialog({
  open,
  onOpenChange,
  title = "Enter your transaction PIN",
  description = "Your PIN authorises this action and cannot be undone once confirmed.",
  confirmLabel = "Authorise",
  onVerified,
}: PinDialogProps) {
  const [pin, setPin] = useState("")
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [pinExists, setPinExists] = useState(true)

  useEffect(() => {
    if (!open) {
      setPin("")
      setError("")
      setSubmitting(false)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    let cancelled = false
    const user = getCurrentUser()
    if (!user) return

    void (async () => {
      try {
        const snapshot = await safeGetDoc(doc(db, "users", user.uid), "users")
        const data = snapshot.exists() ? (snapshot.data() as Record<string, unknown>) : null
        if (!cancelled) setPinExists(hasPin(data))
      } catch {
        if (!cancelled) setPinExists(true)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [open])

  const handleSubmit = async () => {
    const user = getCurrentUser()
    if (!user) {
      setError("Your session expired. Please sign in again.")
      return
    }
    if (pin.length < PIN_MIN_LENGTH) {
      setError(`Your PIN must be at least ${PIN_MIN_LENGTH} digits.`)
      return
    }

    setSubmitting(true)
    setError("")
    try {
      const ok = await verifyUserPin(user.uid, pin)
      if (!ok) {
        setError("Incorrect PIN. Please try again.")
        return
      }
      await onVerified()
      onOpenChange(false)
    } catch (err) {
      console.error("PIN verification failed:", err)
      setError("We could not verify your PIN. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          {pinExists ? (
            <Button onClick={handleSubmit} disabled={submitting || pin.length < PIN_MIN_LENGTH}>
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                confirmLabel
              )}
            </Button>
          ) : (
            <Button asChild>
              <Link href="/dashboard/settings">Set up PIN</Link>
            </Button>
          )}
        </div>
      }
    >
      {pinExists ? (
        <div className="space-y-2">
          <Label htmlFor="transaction-pin" className="text-slate-300">
            Transaction PIN
          </Label>
          <Input
            id="transaction-pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            value={pin}
            maxLength={PIN_MAX_LENGTH}
            onChange={(event) => {
              setPin(sanitizePin(event.target.value))
              setError("")
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && pin.length >= PIN_MIN_LENGTH && !submitting) {
                event.preventDefault()
                void handleSubmit()
              }
            }}
            placeholder="Enter your PIN"
            className="bg-slate-900 border-slate-600 text-white tracking-[0.5em] text-center text-lg"
          />
          {error ? <p className="text-sm text-red-400">{error}</p> : null}
        </div>
      ) : (
        <div className="space-y-3 text-sm text-slate-400">
          <p>You have not created a transaction PIN yet, so this action cannot be authorised.</p>
          <p>Set a 4–6 digit PIN in Settings and try again.</p>
        </div>
      )}
    </AppModal>
  )
}
