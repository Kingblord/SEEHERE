"use client"

import type React from "react"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AppSelect } from "@/components/ui/app-shell"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { db } from "@/lib/firebase"
import { addDoc, collection, serverTimestamp } from "firebase/firestore"
import { sendNotification } from "@/lib/notification-service"
import { CheckCircle2, Loader2 } from "lucide-react"
import { getCurrentUser } from "@/lib/auth-utils"
import { lookupAccountByNumber } from "@/lib/account-lookup"
import { isValidAccountNumber } from "@/lib/account-utils"
import { BankingGate, PinDialog, useBankingReadiness } from "@/components/banking-gate"

interface QuickTransferProps {
  accounts: {
    id: string
    accountType: string
    accountNumber: string
    balance: number
    currency: string
  }[]
}

interface ResolvedRecipient {
  accountId: string
  accountNumber: string
  holderName: string
  userId: string
  currency: string
}

export function QuickTransfer({ accounts }: QuickTransferProps) {
  const [fromAccount, setFromAccount] = useState("")
  const [recipientQuery, setRecipientQuery] = useState("")
  const [recipient, setRecipient] = useState<ResolvedRecipient | null>(null)
  const [lookupLoading, setLookupLoading] = useState(false)
  const [lookupError, setLookupError] = useState("")
  const [amount, setAmount] = useState("")
  const [description, setDescription] = useState("")
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState("")
  const [pinDialogOpen, setPinDialogOpen] = useState(false)

  const lookupRequestRef = useRef(0)
  const { readiness, loading: readinessLoading } = useBankingReadiness()

  const selectedAccount = accounts.find((account) => account.id === fromAccount)
  const currencySymbol = selectedAccount
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: selectedAccount.currency })
        .formatToParts(0)
        .find((part) => part.type === "currency")?.value || "$"
    : "$"

  const runLookup = async (accountNumber: string) => {
    setRecipient(null)
    setLookupError("")
    setError("")

    if (!isValidAccountNumber(accountNumber)) {
      setLookupError("Enter a valid 8-10 digit account number")
      return
    }

    const requestId = ++lookupRequestRef.current
    setLookupLoading(true)

    try {
      const result = await lookupAccountByNumber(accountNumber)
      if (requestId !== lookupRequestRef.current) return

      if (!result.found) {
        setLookupError("Account not found. Please check the number and try again.")
        return
      }

      const user = getCurrentUser()
      if (user && result.userId === user.uid) {
        setLookupError("You cannot send money to your own account.")
        return
      }

      setRecipient({
        accountId: result.accountId!,
        accountNumber: result.accountNumber!,
        holderName: result.holderName || "Unknown User",
        userId: result.userId!,
        currency: result.currency || "USD",
      })
    } catch (err) {
      if (requestId !== lookupRequestRef.current) return
      console.error("Error looking up account:", err)
      setLookupError("Failed to look up account. Please try again.")
    } finally {
      if (requestId === lookupRequestRef.current) setLookupLoading(false)
    }
  }

  // Auto-look up as soon as a complete 8-10 digit number is typed
  useEffect(() => {
    const digits = recipientQuery.replace(/\D/g, "")

    if (digits.length < 8) {
      lookupRequestRef.current += 1
      setRecipient(null)
      setLookupError("")
      setLookupLoading(false)
      return
    }

    const timer = setTimeout(() => {
      void runLookup(digits)
    }, 500)

    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipientQuery])

  const resetForm = () => {
    setAmount("")
    setDescription("")
    setRecipientQuery("")
    setRecipient(null)
    setLookupError("")
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess(false)

    if (!fromAccount) {
      setError("Please select an account")
      return
    }

    if (!recipient) {
      setError("Please enter a valid recipient account number")
      return
    }

    const value = Number.parseFloat(amount)
    if (!amount || Number.isNaN(value) || value <= 0) {
      setError("Please enter a valid amount")
      return
    }

    if ((selectedAccount?.balance || 0) < value) {
      setError("Insufficient funds")
      return
    }

    // All valid — authorise with the transaction PIN before moving money
    setPinDialogOpen(true)
  }

  const executeTransfer = async () => {
    setPinDialogOpen(false)
    setError("")
    setSuccess(false)

    const transferAmount = Number.parseFloat(amount)
    const source = accounts.find((account) => account.id === fromAccount)
    if (!source || !recipient || Number.isNaN(transferAmount) || transferAmount <= 0) {
      setError("Transfer details are incomplete. Please start again.")
      return
    }

    setLoading(true)

    try {
      const user = getCurrentUser()
      if (!user) throw new Error("User not authenticated")

      const senderName = user.displayName || user.email || "Another User"
      const transferDescription = description || `Transfer to ${recipient.holderName}`

      // Pending debit for the sender — funds move once the transfer is processed
      await addDoc(collection(db, "transactions"), {
        userId: user.uid,
        accountId: fromAccount,
        type: "withdrawal",
        amount: transferAmount,
        currency: source.currency,
        description: transferDescription,
        date: serverTimestamp(),
        status: "pending",
        toUserId: recipient.userId,
        toAccountId: recipient.accountId,
        toAccountNumber: recipient.accountNumber,
        accountNumber: source.accountNumber,
        senderName,
        senderAccountNumber: source.accountNumber,
        recipientName: recipient.holderName,
        recipientAccount: recipient.accountNumber,
        userName: senderName,
        transferType: "user-to-user",
      })

      // Pending credit for the recipient
      await addDoc(collection(db, "transactions"), {
        userId: recipient.userId,
        accountId: recipient.accountId,
        type: "deposit",
        amount: transferAmount,
        currency: recipient.currency,
        description: `Transfer from ${senderName}`,
        date: serverTimestamp(),
        status: "pending",
        fromUserId: user.uid,
        fromAccountId: fromAccount,
        fromAccountNumber: source.accountNumber,
        accountNumber: recipient.accountNumber,
        senderName,
        senderAccountNumber: source.accountNumber,
        recipientName: recipient.holderName,
        recipientAccount: recipient.accountNumber,
        userName: recipient.holderName,
        transferType: "user-to-user",
      })

      const formatAmount = (currency: string) =>
        new Intl.NumberFormat("en-US", { style: "currency", currency }).format(transferAmount)

      await sendNotification({
        userId: user.uid,
        title: "Transfer Initiated",
        message: `Your transfer of ${formatAmount(source.currency)} to ${recipient.holderName} has been initiated and is being processed.`,
        type: "info",
      })

      await sendNotification({
        userId: recipient.userId,
        title: "Incoming Transfer",
        message: `A transfer of ${formatAmount(recipient.currency)} from ${senderName} has been initiated and will be credited once processed.`,
        type: "info",
      })

      setSuccess(true)
      resetForm()
      setTimeout(() => setSuccess(false), 5000)
    } catch (err) {
      console.error("Transfer error:", err)
      setError("Failed to process transfer. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <BankingGate readiness={readiness} loading={readinessLoading}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert className="border-emerald-500/40 bg-emerald-500/10 text-emerald-300">
            <AlertDescription>Transfer initiated successfully.</AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <Label htmlFor="from-account">From Account</Label>
          <AppSelect
            value={fromAccount}
            onValueChange={setFromAccount}
            triggerId="from-account"
            placeholder="Select account"
            options={accounts.map((account) => ({
              value: account.id,
              label: `${account.accountType.charAt(0).toUpperCase() + account.accountType.slice(1)} (${new Intl.NumberFormat(
                "en-US",
                {
                  style: "currency",
                  currency: account.currency,
                },
              ).format(account.balance || 0)})`,
            }))}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="recipient-account">Recipient Account Number</Label>
          <div className="relative">
            <Input
              id="recipient-account"
              inputMode="numeric"
              placeholder="8-10 digit account number"
              value={recipientQuery}
              onChange={(e) => setRecipientQuery(e.target.value.replace(/[^\d]/g, ""))}
              maxLength={10}
              autoComplete="off"
            />
            {lookupLoading && (
              <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-slate-500" />
            )}
            {!lookupLoading && recipient && (
              <CheckCircle2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" />
            )}
          </div>
          {recipient && (
            <p className="flex items-center gap-1.5 text-sm text-emerald-500">
              <CheckCircle2 className="h-4 w-4" />
              {recipient.holderName}
            </p>
          )}
          {lookupError && <p className="text-sm text-red-500">{lookupError}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="amount">Amount</Label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <span className="text-muted-foreground">{currencySymbol}</span>
            </div>
            <Input
              id="amount"
              type="number"
              placeholder="0.00"
              className="pl-8"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              step="0.01"
              min="0"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Description (Optional)</Label>
          <Input
            id="description"
            placeholder="What's this for?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Processing..." : "Transfer Money"}
        </Button>
      </form>

      <PinDialog
        open={pinDialogOpen}
        onOpenChange={setPinDialogOpen}
        title="Authorise transfer"
        description="Enter your transaction PIN to confirm this transfer."
        confirmLabel="Authorise & Send"
        onVerified={executeTransfer}
      />
    </BankingGate>
  )
}
