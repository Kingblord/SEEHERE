"use client"

import { useEffect, useState } from "react"
import { ArrowUpRight, Loader2, Lock, ShieldAlert, TrendingUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AppSelect } from "@/components/ui/app-shell"
import { getCurrentUser } from "@/lib/auth-utils"
import { db } from "@/lib/firebase"
import { safeGetDoc } from "@/lib/safe-doc"
import { doc, setDoc, serverTimestamp } from "firebase/firestore"
import { hasPin } from "@/lib/pin"
import {
  DEFAULT_TIER_ORDER,
  formatLimit,
  getUserTierLimits,
  loadAccountTiers,
} from "@/lib/account-tiers"

interface UserTierView {
  tierId: string
  tierName: string
  maxTransferLimit: number
  dailyTransferLimit: number
  monthlyTransferLimit: number
}

/**
 * Lets a customer request a transfer-limit increment. The request is written to
 * the `limitRequests` collection (pending) and notifies the admin team.
 */
export function TransferLimitRequestCard() {
  const [loading, setLoading] = useState(true)
  const [kycVerified, setKycVerified] = useState(false)
  const [pinSet, setPinSet] = useState(false)
  const [current, setCurrent] = useState<UserTierView | null>(null)
  const [availableTiers, setAvailableTiers] = useState<{ id: string; name: string }[]>([])
  const [targetTier, setTargetTier] = useState("")
  const [reason, setReason] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    const load = async () => {
      const user = getCurrentUser()
      if (!user) {
        setLoading(false)
        return
      }
      try {
        const [tiers, tierLimits, userSnap] = await Promise.all([
          loadAccountTiers(),
          getUserTierLimits(user.uid),
          safeGetDoc(doc(db, "users", user.uid), "users"),
        ])
        const data = userSnap.exists() ? (userSnap.data() as Record<string, unknown>) : null
                const kyc = (data?.kyc ?? {}) as Record<string, unknown>
                setKycVerified((data?.kycStatus as string) === "verified" || (kyc.status as string) === "verified")
        setPinSet(hasPin(data))

        const order: string[] = DEFAULT_TIER_ORDER.filter((id) => tiers[id])
        setAvailableTiers(order.map((id) => ({ id, name: tiers[id].name })))
        setCurrent({
          tierId: tierLimits.tierId,
          tierName: tierLimits.tier.name,
          maxTransferLimit: tierLimits.tier.maxTransferLimit,
          dailyTransferLimit: tierLimits.tier.dailyTransferLimit,
          monthlyTransferLimit: tierLimits.tier.monthlyTransferLimit,
        })
        const nextIdx = order.indexOf(tierLimits.tierId) + 1
        setTargetTier(nextIdx < order.length ? order[nextIdx] : tierLimits.tierId)
      } catch (loadError) {
        console.error("Error loading tier data:", loadError)
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  const canRequest = kycVerified && pinSet

  async function submitRequest() {
    const user = getCurrentUser()
    if (!user) return setError("You need to be signed in to request a limit increase.")
    if (!targetTier || targetTier === current?.tierId)
      return setError("Select a higher tier to request.")
    if (!reason.trim()) return setError("Please explain why you need a higher limit.")

    setSaving(true)
    setError("")
    setSuccess("")
    try {
      const userName = (await safeGetDoc(doc(db, "users", user.uid), "users"))?.data()?.name
        || user.displayName || user.email?.split("@")[0] || "Customer"

      const now = Date.now()
      await setDoc(
        doc(db, "limitRequests", `limit-${user.uid}-${now}`),
        {
          userId: user.uid,
          userName,
          userEmail: user.email || "",
          currentTier: current?.tierId || "standard",
          requestedTier: targetTier,
          requestedTierName: availableTiers.find((t) => t.id === targetTier)?.name || targetTier,
          reason: reason.trim(),
          status: "pending",
          requestedAt: new Date().toISOString(),
          createdAt: serverTimestamp(),
        }
      )

      // User notification
      await setDoc(
        doc(db, "notifications", `limit-${user.uid}-${now}`),
        {
          userId: user.uid,
          title: "Limit increase requested",
          message: `Your request to upgrade to the ${targetTier} tier is pending admin review.`,
          type: "limit",
          date: new Date().toISOString(),
          read: false,
        }
      )

      // Admin notification
      await setDoc(
        doc(db, "notifications", `admin-limit-${user.uid}-${now}`),
        {
          userId: user.uid,
          userName,
          userEmail: user.email || "",
          title: "Transfer limit increase request",
          message: `${userName} requested an upgrade from ${current?.tierName || "Standard"} to ${availableTiers.find((t) => t.id === targetTier)?.name || targetTier}.`,
          type: "limit",
          date: new Date().toISOString(),
          read: false,
          isAdminNotification: true,
        }
      )

      setSuccess("Your request was submitted. The bank will review it and notify you.")
      setReason("")
    } catch (err: any) {
      setError(err?.message || "We couldn't submit your request. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-emerald-500" />
          Transfer Limit Increase
        </CardTitle>
        <CardDescription>Request a higher transfer limit. Changes apply after admin approval.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading your limits…
          </div>
        ) : (
          <>
            {!canRequest && (
              <Alert>
                <ShieldAlert className="h-4 w-4" />
                <AlertDescription>
                  {!kycVerified
                    ? "Your identity must be verified before you can request a limit increase. Complete verification in Settings → Verification."
                    : "Set a transaction PIN before requesting a limit increase."}
                </AlertDescription>
              </Alert>
            )}

            {current && (
              <div className="grid grid-cols-1 gap-2 rounded-lg border bg-muted/40 p-3 text-sm sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Current tier</p>
                  <p className="font-semibold">{current.tierName}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Daily limit</p>
                  <p className="font-semibold">{formatLimit(current.dailyTransferLimit)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Monthly limit</p>
                  <p className="font-semibold">{formatLimit(current.monthlyTransferLimit)}</p>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="target-tier">Requested tier</Label>
              <AppSelect
                value={targetTier}
                onValueChange={(v) => {
                  setTargetTier(v)
                  setError("")
                }}
                disabled={!canRequest || saving}
                              options={availableTiers
                  .filter((t) => t.id !== current?.tierId)
                  .map((t) => ({ value: t.id, label: t.name }))}
                placeholder="Select a tier"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="limit-reason">Reason</Label>
              <Input
                id="limit-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={!canRequest || saving}
                placeholder="e.g. Large business payments, payroll…"
              />
            </div>

            {error && (
              <Alert variant="destructive">
                <Lock className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {success && (
              <Alert>
                <ArrowUpRight className="h-4 w-4" />
                <AlertDescription>{success}</AlertDescription>
              </Alert>
            )}

            <Button onClick={submitRequest} disabled={!canRequest || saving} className="w-fit">
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting…
                </>
              ) : (
                "Request limit increase"
              )}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  )
}