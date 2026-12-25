"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AppSelect } from "@/components/ui/app-shell"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { db } from "@/lib/firebase"
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  increment,
  addDoc,
  serverTimestamp,
} from "firebase/firestore"
import { sendNotification } from "@/lib/notification-service"
import { AlertTriangle, CheckCircle2, Clock, Search, UserCheck } from "lucide-react"
import { useSmartsupp } from "@/hooks/use-smartsupp"
// Import our auth utility
import { getCurrentUser } from "@/lib/auth-utils"
import { TransferSupportButton } from "@/components/transfer-support-button"
import { lookupAccountByNumber } from "@/lib/account-lookup"
import { isValidAccountNumber, maskAccountNumber, maskHolderName } from "@/lib/account-utils"
import { checkTierLimit, getUserTierLimits, formatLimit, applyOverrides, type AccountTier } from "@/lib/account-tiers"
import { BankingGate, PinDialog, useBankingReadiness } from "@/components/banking-gate"

interface Account {
  id: string
  accountType: string
  accountNumber: string
  balance: number
  currency: string
}

interface FrozenTransfer {
  id: string
  amount: number
  currency: string
  date: Date
  description: string
  instructions: string
  freezeFee?: number
  recipientName?: string
  recipientBank?: string
}

export default function TransfersPage() {
  const searchParams = useSearchParams()
  const fromAccountId = searchParams.get("from")

  const [accounts, setAccounts] = useState<Account[]>([])
  const [fromAccount, setFromAccount] = useState("")
  const [toAccount, setToAccount] = useState("")
  const [amount, setAmount] = useState("")
  const [description, setDescription] = useState("")
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState("")
  const [initialLoading, setInitialLoading] = useState(true)
  const [frozenTransfers, setFrozenTransfers] = useState<FrozenTransfer[]>([])

  // User-to-user transfer state
  const [lookupAccountQuery, setLookupAccountQuery] = useState("")
  const [lookupResult, setLookupResult] = useState<{
    accountId: string
    accountNumber: string
    accountType: string
    holderName: string
    maskedHolderName: string
    userId: string
    currency: string
  } | null>(null)
  const [lookupLoading, setLookupLoading] = useState(false)
  const [lookupError, setLookupError] = useState("")
  const [lookupConfirmed, setLookupConfirmed] = useState(false)
  const [userToUserAmount, setUserToUserAmount] = useState("")
  const [userToUserDescription, setUserToUserDescription] = useState("")
  const [userToUserSourceAccount, setUserToUserSourceAccount] = useState("")
  const [pinDialogOpen, setPinDialogOpen] = useState(false)
  const [pendingTransfer, setPendingTransfer] = useState<"domestic" | "other-user" | "international" | null>(null)
  const lookupRequestRef = useRef(0)

  const { readiness, loading: readinessLoading } = useBankingReadiness()

  // Account tier limit info
  const [tierInfo, setTierInfo] = useState<{
    tierName: string
      limits: AccountTier
  } | null>(null)

  // International transfer fields
  const [recipientName, setRecipientName] = useState("")
  const [recipientAccountNumber, setRecipientAccountNumber] = useState("")
  const [recipientBankName, setRecipientBankName] = useState("")
  const [swiftCode, setSwiftCode] = useState("")
  const [recipientAddress, setRecipientAddress] = useState("")
  const [transferPurpose, setTransferPurpose] = useState("")
  const [transferCurrency, setTransferCurrency] = useState("USD")

  const { openChat } = useSmartsupp()

  const accountOptions = (disabledId?: string) =>
    accounts.map((account) => ({
      value: account.id,
      label: `${account.accountType.charAt(0).toUpperCase() + account.accountType.slice(1)} (${new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: account.currency,
      }).format(account.balance || 0)})`,
      disabled: disabledId ? account.id === disabledId : false,
    }))

  // Replace the useEffect that fetches accounts with this updated version
  useEffect(() => {
    const fetchAccounts = async () => {
      // Get current user (either hardcoded or Firebase)
      const user = getCurrentUser()

      if (user) {
        try {
          const accountsQuery = query(collection(db, "accounts"), where("userId", "==", user.uid))
          const accountsSnapshot = await getDocs(accountsQuery)
          const accountsList: Account[] = []

          accountsSnapshot.forEach((doc) => {
            accountsList.push({
              id: doc.id,
              accountType: doc.data().accountType,
              accountNumber: doc.data().accountNumber,
              balance: doc.data().balance || 0,
              currency: doc.data().currency,
            })
          })

          setAccounts(accountsList)

          // Set initial from account if provided in URL
          if (fromAccountId) {
            setFromAccount(fromAccountId)
          }

          // Fetch frozen transfers
          const frozenTransfersQuery = query(
            collection(db, "transactions"),
            where("userId", "==", user.uid),
            where("status", "==", "frozen"),
          )

          const frozenTransfersSnapshot = await getDocs(frozenTransfersQuery)
          const frozenTransfersList: FrozenTransfer[] = []

          frozenTransfersSnapshot.forEach((doc) => {
            const data = doc.data()

            // Extract recipient info from description if it's an international transfer
            let recipientName, recipientBank
            if (data.description && data.description.includes("International transfer to")) {
              const match = data.description.match(/International transfer to (.*?) $$(.*?)$$/)
              if (match) {
                recipientName = match[1]
                recipientBank = match[2]
              }
            }

            frozenTransfersList.push({
              id: doc.id,
              amount: data.amount || 0,
              currency: data.currency || "USD",
              date: data.date?.toDate() || new Date(),
              description: data.description || "",
              instructions: data.instructions || "Please contact support for more information.",
              freezeFee: data.freezeFee,
              recipientName,
              recipientBank,
            })
          })

          setFrozenTransfers(frozenTransfersList)
        } catch (error) {
          console.error("Error fetching accounts:", error)
        } finally {
          setInitialLoading(false)
        }
      }
    }

    fetchAccounts()
  }, [fromAccountId])

      // Load the user's account tier limits for the info banner
      useEffect(() => {
        const loadTierInfo = async () => {
          const user = getCurrentUser()
          if (!user) return

          try {
            const limits = await getUserTierLimits(user.uid)
            if (limits) {
              setTierInfo({
                tierName: limits.tierId,
                          limits: applyOverrides(limits.tier, limits.overrides),
              })
            }
          } catch (err) {
            console.error("Error loading tier limits:", err)
          }
        }

        if (!initialLoading) loadTierInfo()
      }, [initialLoading])

  // Update the handleTransfer function to use our auth utility
  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess(false)

    if (!fromAccount) {
      setError("Please select a source account")
      return
    }

    if (!toAccount) {
      setError("Please select a destination account")
      return
    }

    if (fromAccount === toAccount) {
      setError("Source and destination accounts cannot be the same")
      return
    }

    if (!amount || Number.parseFloat(amount) <= 0) {
      setError("Please enter a valid amount")
      return
    }

    const sourceAccount = accounts.find((account) => account.id === fromAccount)
    if (!sourceAccount) {
      setError("Invalid source account selected")
      return
    }

    const destinationAccount = accounts.find((account) => account.id === toAccount)
    if (!destinationAccount) {
      setError("Invalid destination account selected")
      return
    }

    // Ensure balance is treated as 0 if undefined
    const accountBalance = sourceAccount.balance || 0

    if (accountBalance < Number.parseFloat(amount)) {
      setError("Insufficient funds")
      return
    }

        // Enforce account tier transfer limits
        const user = getCurrentUser()
        if (!user) {
          setError("Authentication required")
          return
        }

        const tierCheck = await checkTierLimit(user.uid, fromAccount, Number.parseFloat(amount))
        if (!tierCheck.allowed) {
          setError(tierCheck.message || "This transfer exceeds your account tier limits")
          return
        }

        // All valid — authorise with transaction PIN before moving money
        setPendingTransfer("domestic")
        setPinDialogOpen(true)
      }

  const executeDomesticTransfer = async () => {
    setError("")
    setSuccess(false)
    setPinDialogOpen(false)

    const sourceAccount = accounts.find((account) => account.id === fromAccount)
    if (!sourceAccount || !toAccount || !amount) {
      setError("Transfer details are incomplete. Please start again.")
      setPendingTransfer(null)
      return
    }

    setLoading(true)

    try {
      // Get current user (either hardcoded or Firebase)
      const user = getCurrentUser()
      if (!user) throw new Error("User not authenticated")

      const transferAmount = Number.parseFloat(amount)
      const transferDescription = description || "Transfer between accounts"

      // Update source account balance
      await updateDoc(doc(db, "accounts", fromAccount), {
        balance: increment(-transferAmount),
        updatedAt: serverTimestamp(),
      })

      // Create withdrawal transaction record - COMPLETED IMMEDIATELY
      await addDoc(collection(db, "transactions"), {
        userId: user.uid,
        accountId: fromAccount,
        type: "withdrawal",
        amount: transferAmount,
        currency: sourceAccount.currency,
        description: transferDescription,
        date: serverTimestamp(),
        status: "completed",
      })

      // Create deposit transaction record - COMPLETED IMMEDIATELY
      await addDoc(collection(db, "transactions"), {
        userId: user.uid,
        accountId: toAccount,
        type: "deposit",
        amount: transferAmount,
        currency: sourceAccount.currency,
        description: transferDescription,
        date: serverTimestamp(),
        status: "completed",
      })

      // Send notification
      await sendNotification({
        userId: user.uid,
        title: "Transfer Completed",
        message: `Your transfer of ${new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: sourceAccount.currency,
        }).format(transferAmount)} between accounts has been completed.`,
        type: "success",
      })

      setSuccess(true)
      setAmount("")
      setDescription("")
    } catch (error) {
      console.error("Transfer error:", error)
      setError("Failed to process transfer. Please try again.")
    } finally {
      setLoading(false)
      setPendingTransfer(null)
    }
  }

  // Handle lookup of another user's account by account number
  const runLookup = async (accountNumber: string) => {
    setLookupResult(null)
    setLookupConfirmed(false)
    setLookupError("")
    setError("")

    if (!isValidAccountNumber(accountNumber)) {
      setError("Please enter a valid 8-10 digit account number")
      return
    }

    const requestId = ++lookupRequestRef.current
    setLookupLoading(true)

    try {
      const result = await lookupAccountByNumber(accountNumber)

      // Ignore responses from superseded requests
      if (requestId !== lookupRequestRef.current) return

      if (!result.found) {
        setLookupError("Account not found. Please check the account number and try again.")
        return
      }

      // Don't allow sending to yourself
      const user = getCurrentUser()
      if (user && result.userId === user.uid) {
        setLookupError("You cannot send money to your own account. Use the 'My Accounts' tab instead.")
        return
      }

      setLookupResult({
        accountId: result.accountId!,
        accountNumber: result.accountNumber!,
        accountType: result.accountType || "checking",
        holderName: result.holderName!,
        maskedHolderName: result.maskedHolderName!,
        userId: result.userId!,
        currency: result.currency || "USD",
      })
    } catch (error) {
      if (requestId !== lookupRequestRef.current) return
      console.error("Error looking up account:", error)
      setLookupError("Failed to look up account. Please try again.")
    } finally {
      if (requestId === lookupRequestRef.current) setLookupLoading(false)
    }
  }

  // Auto-look up as soon as a complete 8-10 digit number is typed
  useEffect(() => {
    if (lookupConfirmed) return

    if (lookupAccountQuery.length < 8) {
      lookupRequestRef.current += 1
      setLookupResult(null)
      setLookupError("")
      setLookupLoading(false)
      return
    }

    const timer = setTimeout(() => {
      void runLookup(lookupAccountQuery)
    }, 500)

    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookupAccountQuery, lookupConfirmed])

  const handleLookupAccount = async () => {
    await runLookup(lookupAccountQuery)
  }

  const handleConfirmRecipient = () => {
    setLookupConfirmed(true)
    setLookupError("")
  }

  const handleChangeRecipient = () => {
    lookupRequestRef.current += 1
    setLookupResult(null)
    setLookupConfirmed(false)
    setLookupError("")
  }

  // Handle transfer to another CapitalBridge Bank user
  const handleUserTransfer = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess(false)

    if (!userToUserSourceAccount) {
      setError("Please select a source account")
      return
    }

    if (!userToUserAmount || Number.parseFloat(userToUserAmount) <= 0) {
      setError("Please enter a valid amount")
      return
    }

    const sourceAccount = accounts.find((account) => account.id === userToUserSourceAccount)
    if (!sourceAccount) {
      setError("Invalid source account selected")
      return
    }

    const accountBalance = sourceAccount.balance || 0
    if (accountBalance < Number.parseFloat(userToUserAmount)) {
      setError("Insufficient funds")
      return
    }

        // Enforce account tier transfer limits
        const user = getCurrentUser()
        if (!user) {
          setError("Authentication required")
          return
        }

        const tierCheck = await checkTierLimit(user.uid, userToUserSourceAccount, Number.parseFloat(userToUserAmount))
        if (!tierCheck.allowed) {
          setError(tierCheck.message || "This transfer exceeds your account tier limits")
          return
        }

        if (!lookupResult) {
          setError("Please look up and confirm the recipient account")
          return
        }

    // All valid — authorise with transaction PIN before moving money
    setPendingTransfer("other-user")
    setPinDialogOpen(true)
  }

  const executeUserTransfer = async () => {
    setError("")
    setSuccess(false)
    setPinDialogOpen(false)

    const sourceAccount = accounts.find((account) => account.id === userToUserSourceAccount)
    if (!sourceAccount || !lookupResult || !userToUserAmount) {
      setError("Transfer details are incomplete. Please start again.")
      setPendingTransfer(null)
      return
    }

    setLoading(true)

    try {
      const user = getCurrentUser()
      if (!user) throw new Error("User not authenticated")

      const transferAmount = Number.parseFloat(userToUserAmount)
      const transferDescription = userToUserDescription || `Transfer to ${lookupResult.holderName}`

      // Create pending withdrawal transaction (money NOT deducted yet)
      await addDoc(collection(db, "transactions"), {
        userId: user.uid,
        accountId: userToUserSourceAccount,
        type: "withdrawal",
        amount: transferAmount,
        currency: sourceAccount.currency,
        description: transferDescription,
        date: serverTimestamp(),
        status: "pending",
        toUserId: lookupResult.userId,
        toAccountId: lookupResult.accountId,
        toAccountNumber: lookupResult.accountNumber,
        accountNumber: sourceAccount.accountNumber,
        senderName: user.displayName || user.email || "Account holder",
        senderAccountNumber: sourceAccount.accountNumber,
        recipientName: lookupResult.holderName,
        recipientAccount: lookupResult.accountNumber,
        userName: user.displayName || user.email || "Account holder",
        transferType: "user-to-user",
      })

      // Create pending deposit transaction for recipient
      await addDoc(collection(db, "transactions"), {
        userId: lookupResult.userId,
        accountId: lookupResult.accountId,
        type: "deposit",
        amount: transferAmount,
        currency: lookupResult.currency,
        description: `Transfer from ${user.displayName || user.email || "Another User"}`,
        date: serverTimestamp(),
        status: "pending",
        fromUserId: user.uid,
        fromAccountId: userToUserSourceAccount,
        fromAccountNumber: sourceAccount.accountNumber,
        accountNumber: lookupResult.accountNumber,
        senderName: user.displayName || user.email || "Account holder",
        senderAccountNumber: sourceAccount.accountNumber,
        recipientName: lookupResult.holderName,
        recipientAccount: lookupResult.accountNumber,
        userName: lookupResult.holderName,
        transferType: "user-to-user",
      })

      // Send notification to sender
      await sendNotification({
        userId: user.uid,
        title: "Transfer Initiated",
        message: `Your transfer of ${new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: sourceAccount.currency,
        }).format(transferAmount)} to ${lookupResult.maskedHolderName} has been initiated and is being processed.`,
        type: "info",
      })

      // Send notification to recipient
      await sendNotification({
        userId: lookupResult.userId,
        title: "Incoming Transfer",
        message: `A transfer of ${new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: lookupResult.currency,
        }).format(transferAmount)} from ${user.displayName || user.email || "Another User"} has been initiated and will be credited once processed.`,
        type: "info",
      })

      setSuccess(true)
      setUserToUserAmount("")
      setUserToUserDescription("")
      setLookupResult(null)
      setLookupConfirmed(false)
      setLookupAccountQuery("")
    } catch (error) {
      console.error("User transfer error:", error)
      setError("Failed to process transfer. Please try again.")
    } finally {
      setLoading(false)
      setPendingTransfer(null)
    }
  }

  // Update the handleInternationalTransfer function similarly
  const handleInternationalTransfer = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess(false)

    if (!fromAccount) {
      setError("Please select a source account")
      return
    }

    if (!recipientName || !recipientAccountNumber || !recipientBankName || !swiftCode) {
      setError("Please fill in all required recipient details")
      return
    }

    if (!amount || Number.parseFloat(amount) <= 0) {
      setError("Please enter a valid amount")
      return
    }

    const sourceAccount = accounts.find((account) => account.id === fromAccount)
    if (!sourceAccount) {
      setError("Invalid source account selected")
      return
    }

    // Ensure balance is treated as 0 if undefined
    const accountBalance = sourceAccount.balance || 0

    // Add a 25 fee for international transfers
    const transferFee = 25
    const totalAmount = Number.parseFloat(amount) + transferFee

    if (accountBalance < totalAmount) {
      setError(`Insufficient funds. The transfer amount plus $${transferFee} fee exceeds your available balance.`)
      return
    }

        // Enforce account tier transfer limits (on the transfer amount, excluding fees)
        const user = getCurrentUser()
        if (!user) {
          setError("Authentication required")
          return
        }

        const tierCheck = await checkTierLimit(user.uid, fromAccount, Number.parseFloat(amount))
        if (!tierCheck.allowed) {
          setError(tierCheck.message || "This transfer exceeds your account tier limits")
          return
        }

        // All valid — authorise with transaction PIN before moving money
        setPendingTransfer("international")
        setPinDialogOpen(true)
      }

  const executeInternationalTransfer = async () => {
    setError("")
    setSuccess(false)
    setPinDialogOpen(false)

    const sourceAccount = accounts.find((account) => account.id === fromAccount)
    if (!sourceAccount) {
      setError("Invalid source account selected")
      setPendingTransfer(null)
      return
    }

    const transferFee = 25

    setLoading(true)

    try {
      // Get current user (either hardcoded or Firebase)
      const user = getCurrentUser()
      if (!user) throw new Error("User not authenticated")

      const transferAmount = Number.parseFloat(amount)
      const transferDesc = transferPurpose || "International transfer"

      // Create pending withdrawal transaction (money NOT deducted yet — will be deducted on admin approval)
      await addDoc(collection(db, "transactions"), {
        userId: user.uid,
        accountId: fromAccount,
        type: "withdrawal",
        amount: transferAmount,
        currency: sourceAccount.currency,
        description: `International transfer to ${recipientName} (${recipientBankName}): ${transferDesc}`,
        date: serverTimestamp(),
        status: "pending",
        transferType: "international",
        recipientName,
        recipientAccount: recipientAccountNumber,
        recipientBankName,
        swiftCode,
        accountNumber: sourceAccount.accountNumber,
        senderName: user.displayName || user.email || "Account holder",
        senderAccountNumber: sourceAccount.accountNumber,
        userName: user.displayName || user.email || "Account holder",
      })

      // Create fee transaction (also pending)
      await addDoc(collection(db, "transactions"), {
        userId: user.uid,
        accountId: fromAccount,
        type: "fee",
        amount: transferFee,
        currency: sourceAccount.currency,
        description: "International transfer fee",
        date: serverTimestamp(),
        status: "pending",
        transferType: "international-fee",
        accountNumber: sourceAccount.accountNumber,
        senderName: user.displayName || user.email || "Account holder",
        senderAccountNumber: sourceAccount.accountNumber,
        userName: user.displayName || user.email || "Account holder",
      })

      // Send notification
      await sendNotification({
        userId: user.uid,
        title: "International Transfer Initiated",
        message: `Your international transfer of ${new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: transferCurrency,
        }).format(
          transferAmount,
        )} to ${recipientName} has been initiated and is being processed. A fee of $${transferFee} may apply.`,
        type: "info",
      })

      setSuccess(true)
      setAmount("")
      setRecipientName("")
      setRecipientAccountNumber("")
      setRecipientBankName("")
      setSwiftCode("")
      setRecipientAddress("")
      setTransferPurpose("")
    } catch (error) {
      console.error("International transfer error:", error)
      setError("Failed to process international transfer. Please try again.")
    } finally {
      setLoading(false)
      setPendingTransfer(null)
    }
  }

  const handlePinVerified = async () => {
    const pending = pendingTransfer
    if (pending === "domestic") {
      await executeDomesticTransfer()
    } else if (pending === "other-user") {
      await executeUserTransfer()
    } else if (pending === "international") {
      await executeInternationalTransfer()
    } else {
      setPinDialogOpen(false)
    }
  }

  if (initialLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Transfer Money</h1>
        <p className="text-muted-foreground">Transfer funds between your accounts or internationally</p>
      </div>

            {tierInfo && (
              <div className="rounded-xl border bg-card p-4 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Your account tier:{" "}
                      <span className="font-semibold capitalize text-foreground">{tierInfo.tierName}</span>
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                                          Per transfer: <span className="font-medium text-foreground">{formatLimit(tierInfo.limits.maxTransferLimit)}</span>
                                          {" · "}Daily: <span className="font-medium text-foreground">{formatLimit(tierInfo.limits.dailyTransferLimit)}</span>
                                          {" · "}Monthly: <span className="font-medium text-foreground">{formatLimit(tierInfo.limits.monthlyTransferLimit)}</span>
                    </p>
                  </div>
                  <div className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 border border-emerald-200">
                    Active
                  </div>
                </div>
              </div>
            )}

            {frozenTransfers.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Frozen Transfers</h2>
          {frozenTransfers.map((transfer) => (
            <Alert key={transfer.id} variant="default" className="bg-amber-50 border-amber-200">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <AlertTitle className="text-amber-800">Transfer Temporarily Frozen</AlertTitle>
              <AlertDescription className="mt-2">
                <div className="space-y-2">
                  <p className="text-amber-800">
                    Your {transfer.description.toLowerCase().includes("international") ? "international " : ""}transfer
                    of{" "}
                    <span className="font-semibold">
                      {new Intl.NumberFormat("en-US", {
                        style: "currency",
                        currency: transfer.currency,
                      }).format(transfer.amount)}
                    </span>{" "}
                    on {transfer.date.toLocaleDateString()} has been temporarily frozen.
                  </p>
                  <div className="bg-white bg-opacity-50 p-3 rounded-md border border-amber-200 mt-2">
                    <p className="font-medium text-amber-900">Instructions:</p>
                    <p className="text-amber-800 whitespace-pre-line">{transfer.instructions}</p>
                  </div>

                  {transfer.freezeFee && transfer.freezeFee > 0 && (
                    <div className="bg-white bg-opacity-50 p-3 rounded-md border border-amber-200 mt-2">
                      <p className="font-medium text-amber-900">Required Fee:</p>
                      <p className="text-amber-800">
                        A fee of{" "}
                        {new Intl.NumberFormat("en-US", {
                          style: "currency",
                          currency: transfer.currency,
                        }).format(transfer.freezeFee)}{" "}
                        is required to process this transfer.
                      </p>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-4 mt-4">
                    <TransferSupportButton
                      variant="outline"
                      size="sm"
                      transferId={transfer.id}
                      transferAmount={transfer.amount}
                      transferCurrency={transfer.currency}
                      transferDate={transfer.date}
                      recipientName={transfer.recipientName}
                      recipientBank={transfer.recipientBank}
                      issue="frozen-transfer"
                    >
                      Contact Support Now
                    </TransferSupportButton>
                  </div>
                </div>
              </AlertDescription>
            </Alert>
          ))}
        </div>
      )}

      <BankingGate readiness={readiness} loading={readinessLoading}>
        <Tabs defaultValue="domestic" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="domestic">My Accounts</TabsTrigger>
          <TabsTrigger value="other-user">Another User</TabsTrigger>
          <TabsTrigger value="international">International</TabsTrigger>
        </TabsList>

        <TabsContent value="domestic">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>My Accounts</CardTitle>
              <CardDescription>Move money between your own accounts instantly</CardDescription>
            </CardHeader>
            <CardContent>
              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {success && (
                <Alert className="mb-4 bg-green-50 text-green-800 border-green-200">
                  <UserCheck className="h-4 w-4 text-green-600 mr-2" />
                  <AlertDescription>
                    Transfer completed successfully! Your funds have been moved instantly.
                  </AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleTransfer} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="from-account">From Account</Label>
                  <AppSelect
                    value={fromAccount}
                    onValueChange={setFromAccount}
                    triggerId="from-account"
                    placeholder="Select source account"
                    options={accountOptions()}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="to-account">To Account</Label>
                  <AppSelect
                    value={toAccount}
                    onValueChange={setToAccount}
                    triggerId="to-account"
                    placeholder="Select destination account"
                    options={accountOptions(fromAccount)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="amount">Amount</Label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                      <span className="text-gray-500">$</span>
                    </div>
                    <Input
                      id="amount"
                      type="number"
                      placeholder="0.00"
                      className="pl-7"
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
                    placeholder="What's this transfer for?"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              </form>
            </CardContent>
            <CardFooter>
              <Button onClick={handleTransfer} disabled={loading}>
                {loading ? "Processing..." : "Transfer Money"}
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="other-user">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>Transfer to Another User</CardTitle>
              <CardDescription>Send money to another CapitalBridge Bank user by account number</CardDescription>
            </CardHeader>
            <CardContent>
              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {lookupError && !error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription>{lookupError}</AlertDescription>
                </Alert>
              )}

              {success && (
                <Alert className="mb-4 bg-green-50 text-green-800 border-green-200">
                  <UserCheck className="h-4 w-4 text-green-600 mr-2" />
                  <AlertDescription>
                    Your transfer has been initiated and is being processed. You'll receive a notification once it's
                    complete.
                  </AlertDescription>
                </Alert>
              )}

              {!success && (
                <>
                  {/* Step 1: Look up recipient account */}
                  {!lookupConfirmed && (
                    <div className="space-y-4">
                      <div className="rounded-lg border bg-muted/40 p-4">
                        <h3 className="font-medium mb-2">Step 1: Enter Recipient Account Number</h3>
                        <p className="text-sm text-muted-foreground mb-4">
                          Enter the 8-10 digit CapitalBridge Bank account number of the person you want to send money to.
                        </p>
                        <div className="flex gap-2">
                          <Input
                            placeholder="Enter 8-10 digit account number"
                            value={lookupAccountQuery}
                            inputMode="numeric"
                            onChange={(e) => setLookupAccountQuery(e.target.value.replace(/\D/g, "").slice(0, 10))}
                            className="flex-1"
                            aria-invalid={Boolean(lookupError)}
                          />
                          <Button onClick={handleLookupAccount} disabled={lookupLoading || lookupAccountQuery.length < 8}>
                            {lookupLoading ? (
                              <>
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent mr-2" />
                                Searching...
                              </>
                            ) : (
                              <>
                                <Search className="h-4 w-4 mr-2" />
                                Look Up
                              </>
                            )}
                          </Button>
                        </div>

                        {lookupLoading && (
                          <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                            <Clock className="h-3.5 w-3.5" />
                            Checking account number…
                          </p>
                        )}
                      </div>

                      {lookupResult && (
                        <div className="rounded-lg border-2 border-green-500 bg-green-50 p-4">
                          <div className="flex items-start gap-3">
                            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-green-600" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-medium uppercase tracking-wide text-green-700">
                                Account verified
                              </p>
                              <p className="truncate text-base font-semibold text-green-900">
                                {lookupResult.holderName}
                              </p>
                              <p className="text-sm text-green-800">
                                {lookupResult.accountNumber} · <span className="capitalize">{lookupResult.accountType}</span> ·{" "}
                                {lookupResult.currency}
                              </p>
                            </div>
                          </div>
                          <div className="mt-4 flex gap-2">
                            <Button onClick={handleConfirmRecipient} size="sm">
                              <UserCheck className="h-4 w-4 mr-2" />
                              Confirm Recipient
                            </Button>
                            <Button onClick={handleChangeRecipient} variant="outline" size="sm">
                              Change Account
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Step 3: Send transfer */}
                  {lookupResult && lookupConfirmed && (
                    <form onSubmit={handleUserTransfer} className="space-y-4">
                      <div className="rounded-lg border bg-blue-50 border-blue-200 p-4">
                        <h3 className="font-medium text-blue-800 mb-2">Sending To</h3>
                        <div className="space-y-1 text-sm">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Recipient</span>
                            <span className="font-medium">{lookupResult.holderName}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Account</span>
                            <span className="font-medium">{lookupResult.accountNumber}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Type</span>
                            <span className="font-medium capitalize">{lookupResult.accountType}</span>
                          </div>
                        </div>
                        <Button onClick={handleChangeRecipient} variant="link" size="sm" className="mt-1 h-auto p-0 text-xs">
                          Change recipient
                        </Button>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="user-source">From Account</Label>
                        <AppSelect
                          value={userToUserSourceAccount}
                          onValueChange={setUserToUserSourceAccount}
                          triggerId="user-source"
                          placeholder="Select source account"
                          options={accountOptions()}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="user-amount">Amount</Label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                            <span className="text-gray-500">$</span>
                          </div>
                          <Input
                            id="user-amount"
                            type="number"
                            placeholder="0.00"
                            className="pl-7"
                            value={userToUserAmount}
                            onChange={(e) => setUserToUserAmount(e.target.value)}
                            step="0.01"
                            min="0"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="user-description">Description (Optional)</Label>
                        <Input
                          id="user-description"
                          placeholder="What's this transfer for?"
                          value={userToUserDescription}
                          onChange={(e) => setUserToUserDescription(e.target.value)}
                        />
                      </div>

                      <Alert className="bg-blue-50 text-blue-800 border-blue-200">
                        <AlertDescription>
                          This transfer will be processed after review. The recipient will be notified once funds are available.
                        </AlertDescription>
                      </Alert>

                      <Button type="submit" disabled={loading} className="w-full">
                        {loading ? "Processing..." : "Send Transfer"}
                      </Button>
                    </form>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="international">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>International Transfer</CardTitle>
              <CardDescription>Send money to international bank accounts</CardDescription>
            </CardHeader>
            <CardContent>
              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {success && (
                <Alert className="mb-4 bg-blue-50 text-blue-800 border-blue-200">
                  <Clock className="h-4 w-4 text-blue-600 mr-2" />
                  <AlertDescription>
                    International transfer initiated successfully! Your transaction is being processed.
                  </AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleInternationalTransfer} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="int-from-account">From Account</Label>
                  <AppSelect
                    value={fromAccount}
                    onValueChange={setFromAccount}
                    triggerId="int-from-account"
                    placeholder="Select source account"
                    options={accountOptions()}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="recipient-name">Recipient Name</Label>
                  <Input
                    id="recipient-name"
                    placeholder="Full name of recipient"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="recipient-account">Recipient Account Number / IBAN</Label>
                  <Input
                    id="recipient-account"
                    placeholder="Account number or IBAN"
                    value={recipientAccountNumber}
                    onChange={(e) => setRecipientAccountNumber(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="recipient-bank">Recipient Bank Name</Label>
                  <Input
                    id="recipient-bank"
                    placeholder="Bank name"
                    value={recipientBankName}
                    onChange={(e) => setRecipientBankName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="swift-code">SWIFT/BIC Code</Label>
                  <Input
                    id="swift-code"
                    placeholder="SWIFT or BIC code"
                    value={swiftCode}
                    onChange={(e) => setSwiftCode(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="recipient-address">Recipient Address (Optional)</Label>
                  <Textarea
                    id="recipient-address"
                    placeholder="Recipient's address"
                    value={recipientAddress}
                    onChange={(e) => setRecipientAddress(e.target.value)}
                    rows={3}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="int-amount">Amount</Label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                        <span className="text-gray-500">$</span>
                      </div>
                      <Input
                        id="int-amount"
                        type="number"
                        placeholder="0.00"
                        className="pl-7"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        step="0.01"
                        min="0"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="currency">Currency</Label>
                    <AppSelect
                      value={transferCurrency}
                      onValueChange={setTransferCurrency}
                      triggerId="currency"
                      placeholder="Select currency"
                      options={[
                        { value: "USD", label: "USD - US Dollar" },
                        { value: "EUR", label: "EUR - Euro" },
                        { value: "GBP", label: "GBP - British Pound" },
                        { value: "JPY", label: "JPY - Japanese Yen" },
                        { value: "CAD", label: "CAD - Canadian Dollar" },
                        { value: "AUD", label: "AUD - Australian Dollar" },
                      ]}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="transfer-purpose">Purpose of Transfer</Label>
                  <Input
                    id="transfer-purpose"
                    placeholder="Purpose of transfer"
                    value={transferPurpose}
                    onChange={(e) => setTransferPurpose(e.target.value)}
                  />
                </div>

                <Alert className="bg-blue-50 text-blue-800 border-blue-200">
                  <AlertDescription>
                    International transfers incur a $25 fee and are subject to review before processing.
                  </AlertDescription>
                </Alert>
              </form>
            </CardContent>
            <CardFooter>
              <Button onClick={handleInternationalTransfer} disabled={loading}>
                {loading ? "Processing..." : "Send International Transfer"}
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
      </BankingGate>

      <PinDialog
        open={pinDialogOpen}
        onOpenChange={(open) => {
          setPinDialogOpen(open)
          if (!open) setPendingTransfer(null)
        }}
        title="Authorise transfer"
        description="Enter your transaction PIN to confirm this transfer."
        confirmLabel="Authorise & Send"
        onVerified={handlePinVerified}
      />
    </div>
  )
}
