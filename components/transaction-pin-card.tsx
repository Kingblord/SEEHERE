"use client"

import { useEffect, useState } from "react"
import { KeyRound, Loader2, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AppModal } from "@/components/ui/app-shell"
import { getCurrentUser } from "@/lib/auth-utils"
import { db } from "@/lib/firebase"
import { safeGetDoc } from "@/lib/safe-doc"
import { doc } from "firebase/firestore"
import { changeUserPin, hasPin, PIN_MAX_LENGTH, sanitizePin, setUserPin } from "@/lib/pin"

/**
 * Self-contained transaction PIN card used on the settings page.
 * A PIN authorises money movement and card requests; it is separate from the
 * Firebase Auth login password.
 */
export function TransactionPinCard() {
  const [pinSet, setPinSet] = useState(false)
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [currentPin, setCurrentPin] = useState("")
  const [nextPin, setNextPin] = useState("")
  const [confirmPin, setConfirmPin] = useState("")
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
        const snapshot = await safeGetDoc(doc(db, "users", user.uid), "users")
        const data = snapshot.exists() ? (snapshot.data() as Record<string, unknown>) : null
        setPinSet(hasPin(data))
      } catch (loadError) {
        console.error("Error loading PIN state:", loadError)
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  const resetForm = () => {
    setCurrentPin("")
    setNextPin("")
    setConfirmPin("")
    setError("")
  }

  const openDialog = () => {
    resetForm()
    setDialogOpen(true)
  }

  const submit = async () => {
    setError("")
    const user = getCurrentUser()
    if (!user) {
      setError("You need to be signed in to manage your PIN.")
      return
    }
    if (nextPin.length < 4) {
      setError("Your new PIN must be at least 4 digits.")
      return
    }
    if (nextPin !== confirmPin) {
      setError("The two PIN entries do not match.")
      return
    }

    const wasSet = pinSet
    setSaving(true)
    try {
      if (wasSet) {
        const result = await changeUserPin(user.uid, currentPin, nextPin)
        if (!result.ok) {
          setError(result.error || "We could not update your PIN.")
          return
        }
      } else {
        await setUserPin(user.uid, nextPin)
      }
      setPinSet(true)
      setDialogOpen(false)
      resetForm()
      setSuccess(wasSet ? "Your transaction PIN was updated." : "Your transaction PIN is now active.")
      window.setTimeout(() => setSuccess(""), 5000)
    } catch (submitError) {
      console.error("Error saving PIN:", submitError)
      setError("We could not save your PIN. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" />
            Transaction PIN
          </CardTitle>
          <CardDescription>
            Your PIN authorises transfers and card requests. It is separate from your login password.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3">
            <div className="flex items-center gap-2 text-sm">
              <ShieldCheck
                className={pinSet ? "h-4 w-4 text-green-600" : "h-4 w-4 text-amber-600"}
              />
              <span className="font-medium">
                {loading ? "Checking…" : pinSet ? "PIN is active" : "No PIN set yet"}
              </span>
            </div>
            <Button size="sm" onClick={openDialog} disabled={loading}>
              {pinSet ? "Change PIN" : "Set up PIN"}
            </Button>
          </div>
          {!pinSet && !loading && (
            <p className="text-xs text-muted-foreground">
              Set a PIN to unlock transfers and card requests. You can change it at any time.
            </p>
          )}
          {success && <p className="text-sm font-medium text-green-700">{success}</p>}
        </CardContent>
      </Card>

      <AppModal
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open)
          if (!open) resetForm()
        }}
        title={pinSet ? "Change transaction PIN" : "Set up transaction PIN"}
        description={
          pinSet
            ? "Enter your current PIN, then choose a new one."
            : "Choose a 4-6 digit PIN. Avoid obvious sequences such as 1234."
        }
        footer={
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {pinSet ? "Update PIN" : "Set PIN"}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {error && <p className="text-sm font-medium text-destructive">{error}</p>}

          {pinSet && (
            <div className="space-y-2">
              <Label htmlFor="current-pin">Current PIN</Label>
              <Input
                id="current-pin"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={PIN_MAX_LENGTH}
                value={currentPin}
                onChange={(event) => setCurrentPin(sanitizePin(event.target.value))}
                placeholder="••••"
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="next-pin">New PIN</Label>
            <Input
              id="next-pin"
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={PIN_MAX_LENGTH}
              value={nextPin}
              onChange={(event) => setNextPin(sanitizePin(event.target.value))}
              placeholder="4-6 digits"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm-pin">Confirm new PIN</Label>
            <Input
              id="confirm-pin"
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={PIN_MAX_LENGTH}
              value={confirmPin}
              onChange={(event) => setConfirmPin(sanitizePin(event.target.value))}
              placeholder="Re-enter your PIN"
            />
          </div>
        </div>
      </AppModal>
    </>
  )
}
