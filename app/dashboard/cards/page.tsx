"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { AppModal, AppSelect } from "@/components/ui/app-shell"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  CreditCard,
  Plus,
  Lock,
  Unlock,
  AlertTriangle,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  FileText,
  Ban,
  Wallet,
  LifeBuoy,
} from "lucide-react"
import { doc, getDoc, collection, query, where, getDocs, addDoc, updateDoc, serverTimestamp } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { getCurrentUser } from "@/lib/auth-utils"
import { BankingGate, PinDialog, useBankingReadiness } from "@/components/banking-gate"
import { chargeFeeFromCrypto } from "@/lib/action-fees"
import { useSmartsupp } from "@/hooks/use-smartsupp"

type CardActionRequired = {
  type: "fee"
  amount: number
  currency: string
  chargeInCrypto: boolean
  cryptoToken?: string
  paymentMethod: "crypto" | "support" | "both"
  status: "pending" | "paid" | "resolved"
  setAt: any
  notes?: string
}

type CardRequest = {
  id: string
  userId: string
  cardType: "debit" | "credit"
  cardVariant: string
  status: "pending" | "approved" | "rejected" | "shipped" | "active" | "frozen" | "cancelled"
  requestedAt: any
  updatedAt: any
  requestedCreditLimit?: number
  annualIncome?: number
  cardNumber?: string
  expiryDate?: string
  reason?: string
  actionRequired?: CardActionRequired
}

export default function CardsPage() {
  const router = useRouter()
  const { readiness, loading: readinessLoading } = useBankingReadiness()
  const [loading, setLoading] = useState(true)
  const [cards, setCards] = useState<CardRequest[]>([])
  const [showRequestDialog, setShowRequestDialog] = useState(false)
  const [requestType, setRequestType] = useState<"debit" | "credit">("debit")
  const [debitVariant, setDebitVariant] = useState("standard")
  const [creditVariant, setCreditVariant] = useState("standard")
  const [creditLimit, setCreditLimit] = useState("")
  const [annualIncome, setAnnualIncome] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [pinDialogOpen, setPinDialogOpen] = useState(false)
  const [actionBusy, setActionBusy] = useState<Record<string, boolean>>({})
  const [actionError, setActionError] = useState<Record<string, string>>({})
  const { openChat: openSupportChat } = useSmartsupp()

  useEffect(() => {
    const user = getCurrentUser()
    if (!user) {
      router.push("/login")
      return
    }
    fetchCards(user.uid)
  }, [router])

  const fetchCards = async (userId: string) => {
    try {
      const q = query(collection(db, "cardRequests"), where("userId", "==", userId))
      const snapshot = await getDocs(q)
      const fetchedCards: CardRequest[] = []
      snapshot.forEach((doc) => {
        const raw = doc.data() as Record<string, any>
        fetchedCards.push({
          id: doc.id,
                  userId: raw.userId || userId,
          cardType: raw.cardType === "credit" ? "credit" : "debit",
          cardVariant: raw.cardVariant || "standard",
          status: raw.status || "pending",
          requestedAt: raw.requestedAt ?? null,
          updatedAt: raw.updatedAt ?? null,
          requestedCreditLimit: Number(raw.requestedCreditLimit) || 0,
          annualIncome: Number(raw.annualIncome) || 0,
          cardNumber: raw.cardNumber,
          expiryDate: raw.expiryDate,
          reason: raw.reason,
                    actionRequired: raw.actionRequired || undefined,
        })
      })
      setCards(fetchedCards.sort((a, b) => {
        const aTime = a.requestedAt?.toMillis?.() || 0
        const bTime = b.requestedAt?.toMillis?.() || 0
        return bTime - aTime
      }))
    } catch (err) {
      console.error("Error fetching cards:", err)
    } finally {
      setLoading(false)
    }
  }

  const handleRequestCard = () => {
    setError("")
    setSuccess("")

    if (requestType === "credit") {
      const limit = Number(creditLimit || 0)
      if (!limit || limit <= 0) {
        setError("Enter the credit limit you would like to request.")
        return
      }
      if (!annualIncome || Number(annualIncome) <= 0) {
        setError("Enter your annual income so we can assess this request.")
        return
      }
    }

    setPinDialogOpen(true)
  }

  const executeRequestCard = async () => {
    setSaving(true)
    setError("")
    setSuccess("")

    try {
      const user = getCurrentUser()
      if (!user) throw new Error("Not authenticated")

      await addDoc(collection(db, "cardRequests"), {
        userId: user.uid,
        cardType: requestType,
        cardVariant: requestType === "debit" ? debitVariant : creditVariant,
        status: "pending",
        requestedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        ...(requestType === "credit" ? {
          requestedCreditLimit: creditLimit ? Number(creditLimit) : 0,
          annualIncome: annualIncome ? Number(annualIncome) : 0,
        } : {}),
      })

      setSuccess("Card request submitted successfully! We'll notify you once it's processed.")
      setShowRequestDialog(false)
      setRequestType("debit")
      setDebitVariant("standard")
      setCreditVariant("standard")
      setCreditLimit("")
      setAnnualIncome("")

      // Refresh
      const currentUser = getCurrentUser()
      if (currentUser) fetchCards(currentUser.uid)
    } catch (err: any) {
      setError(err.message || "Failed to submit card request")
    } finally {
      setSaving(false)
      setPinDialogOpen(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return (
          <Badge variant="outline" className="text-yellow-500 border-yellow-500">
            <Clock className="h-3 w-3 mr-1" />
            Pending
          </Badge>
        )
      case "approved":
        return (
          <Badge variant="outline" className="text-blue-500 border-blue-500">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Approved
          </Badge>
        )
      case "rejected":
        return (
          <Badge variant="outline" className="text-red-500 border-red-500">
            <XCircle className="h-3 w-3 mr-1" />
            Rejected
          </Badge>
        )
      case "shipped":
        return (
          <Badge variant="outline" className="text-purple-500 border-purple-500">
            <FileText className="h-3 w-3 mr-1" />
            Shipped
          </Badge>
        )
      case "active":
        return (
          <Badge variant="outline" className="text-green-500 border-green-500">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Active
          </Badge>
        )
      case "frozen":
        return (
          <Badge variant="outline" className="text-slate-500 border-slate-500">
            <Snowflake className="h-3 w-3 mr-1" />
            Frozen
          </Badge>
        )
      case "cancelled":
        return (
          <Badge variant="outline" className="text-red-500 border-red-500">
            <XCircle className="h-3 w-3 mr-1" />
            Cancelled
          </Badge>
        )
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const getCardVariantLabel = (type: string, variant: string) => {
    if (type === "debit") {
      switch (variant) {
        case "standard": return "Standard Debit"
        case "premium": return "Premium Metal Debit"
        case "student": return "Student Debit"
        default: return variant
      }
    } else {
      switch (variant) {
        case "standard": return "Standard Credit"
        case "rewards": return "Rewards Card"
        case "travel": return "Travel Rewards"
        case "secured": return "Secured Credit"
        default: return variant
      }
    }
  }

  const maskCardNumber = (num?: string) => {
    const value = typeof num === "string" ? num.trim() : ""
    if (!value) return "•••• •••• •••• ••••"
    return `•••• •••• •••• ${value.slice(-4)}`
  }

    const payActionFee = async (card: CardRequest) => {
      const action = card.actionRequired
      if (!action || action.status !== "pending" || actionBusy[card.id]) return
      setActionBusy((prev) => ({ ...prev, [card.id]: true }))
      setActionError((prev) => {
        const next = { ...prev }
        delete next[card.id]
        return next
      })
      setSuccess("")
      setError("")
      try {
        const token = (action.cryptoToken || "ETH").toLowerCase()
        const walletSnap = await getDoc(doc(db, "cryptoWallets", card.userId))
        if (!walletSnap.exists()) {
          setActionError((prev) => ({
            ...prev,
            [card.id]:
              "You don't have a crypto wallet yet. Create a crypto wallet and deposit ETH/BNB to pay this fee in crypto, then try again.",
          }))
          return
        }
        const walletData = walletSnap.data() as Record<string, any>
        const bucket = walletData[token] || {}
        const balance = Number(bucket.balance) || 0
        if (balance < action.amount) {
          setActionError((prev) => ({
            ...prev,
            [card.id]: `Insufficient ${action.cryptoToken || "ETH"} balance. You need at least ${action.amount} ${
              action.cryptoToken || "ETH"
            } in your crypto wallet to pay this fee.`,
          }))
          return
        }
        const fee = {
          enabled: true,
          amount: action.amount,
          currency: action.currency || "USD",
          chargeInCrypto: true,
          cryptoToken: action.cryptoToken || "ETH",
        }
        const result = await chargeFeeFromCrypto({
          userId: card.userId,
          fee,
          description: `Card issuance fee for ${getCardVariantLabel(card.cardType, card.cardVariant)}`,
        })
        if (!result.charged) {
          setActionError((prev) => ({ ...prev, [card.id]: result.error || "Failed to charge the fee." }))
          return
        }
        await updateDoc(doc(db, "cardRequests", card.id), {
          "actionRequired.status": "paid",
          updatedAt: serverTimestamp(),
        })
        setCards((prev) =>
          prev.map((c) =>
            c.id === card.id && c.actionRequired
              ? { ...c, actionRequired: { ...c.actionRequired, status: "paid" } }
              : c,
          ),
        )
        setSuccess("Card fee paid. Your card will be approved once the bank confirms the payment.")
      } catch (err: any) {
        console.error("Error paying card fee:", err)
        setActionError((prev) => ({ ...prev, [card.id]: err.message || "Failed to pay the fee. Please try again." }))
      } finally {
        setActionBusy((prev) => {
          const next = { ...prev }
          delete next[card.id]
          return next
        })
      }
    }

    const contactSupport = async (card: CardRequest) => {
      const action = card.actionRequired
      if (!action || !card.userId) return
      const feeLabel =
        action.chargeInCrypto
          ? `${action.amount} ${action.cryptoToken || "ETH"}`
          : `${action.currency || "$"}${action.amount.toLocaleString()}`
      const variantLabel = getCardVariantLabel(card.cardType, card.cardVariant)
      await openSupportChat({
        message: `Hello, I need help paying the required fee of ${feeLabel} for my card (${variantLabel}, request ${card.id}). The bank asked me to contact support to arrange this payment.`,
        tags: ["card-fee", "action-required"],
        attributes: {
          cardId: card.id,
          cardVariant: variantLabel,
          fee: feeLabel,
        },
      })
    }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    )
  }

  return (
    <BankingGate
      readiness={readiness}
      loading={readinessLoading}
      heading="Card services are locked"
      require="all"
    >
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Card Services</h1>
          <p className="text-slate-400">Manage your debit and credit cards</p>
        </div>
        <Button
          onClick={() => setShowRequestDialog(true)}
          className="bg-amber-500 hover:bg-amber-600 text-black"
        >
          <Plus className="mr-2 h-4 w-4" />
          Request New Card
        </Button>
      </div>

      <AppModal
        open={showRequestDialog}
        onOpenChange={setShowRequestDialog}
        size="sm"
        className="border-slate-700 bg-slate-900 text-white"
        title="Request a New Card"
        description={
          <span className="text-slate-400">
            Choose the type of card you&apos;d like to request
          </span>
        }
        footer={
          <Button
            onClick={handleRequestCard}
            disabled={saving}
            className="w-full bg-amber-500 hover:bg-amber-600 text-black sm:w-auto"
          >
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : (
              "Submit Request"
            )}
          </Button>
        }
      >
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-slate-300">Card Type</Label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRequestType("debit")}
                    className={`p-4 rounded-lg border-2 text-center transition-all ${
                      requestType === "debit"
                        ? "border-amber-500 bg-amber-500/10"
                        : "border-slate-600 hover:border-slate-500"
                    }`}
                  >
                    <CreditCard className="h-6 w-6 mx-auto mb-1 text-amber-500" />
                    <div className="text-sm font-medium text-white">Debit Card</div>
                    <div className="text-xs text-slate-400">Linked to checking</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRequestType("credit")}
                    className={`p-4 rounded-lg border-2 text-center transition-all ${
                      requestType === "credit"
                        ? "border-amber-500 bg-amber-500/10"
                        : "border-slate-600 hover:border-slate-500"
                    }`}
                  >
                    <CreditCard className="h-6 w-6 mx-auto mb-1 text-blue-500" />
                    <div className="text-sm font-medium text-white">Credit Card</div>
                    <div className="text-xs text-slate-400">Build your credit</div>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-slate-300">Card Design</Label>
                <AppSelect
                  value={requestType === "debit" ? debitVariant : creditVariant}
                  onValueChange={(v: string) =>
                    requestType === "debit" ? setDebitVariant(v) : setCreditVariant(v)
                  }
                  triggerClassName="bg-slate-800 border-slate-600 text-white"
                  className="bg-slate-800 border-slate-700"
                  placeholder="Select design"
                  options={
                    requestType === "debit"
                      ? [
                          { value: "standard", label: "Standard (Classic)" },
                          { value: "premium", label: "Premium (Metal)" },
                          { value: "student", label: "Student Design" },
                        ]
                      : [
                          { value: "standard", label: "Standard Credit" },
                          { value: "rewards", label: "Rewards (Cash Back)" },
                          { value: "travel", label: "Travel Rewards" },
                          { value: "secured", label: "Secured Credit" },
                        ]
                  }
                />
              </div>

              {requestType === "credit" && (
                <>
                  <div className="space-y-2">
                    <Label className="text-slate-300">Desired Credit Limit ($)</Label>
                    <Input
                      type="number"
                      placeholder="5000"
                      value={creditLimit}
                      onChange={(e) => setCreditLimit(e.target.value)}
                      className="bg-slate-800 border-slate-600 text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-slate-300">Annual Income ($)</Label>
                    <Input
                      type="number"
                      placeholder="60000"
                      value={annualIncome}
                      onChange={(e) => setAnnualIncome(e.target.value)}
                      className="bg-slate-800 border-slate-600 text-white"
                    />
                  </div>
                </>
              )}

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

            </div>
      </AppModal>

      {success && (
        <Alert className="bg-green-500/10 border-green-500/20">
          <CheckCircle2 className="h-4 w-4 text-green-500" />
          <AlertTitle className="text-green-500">Success</AlertTitle>
          <AlertDescription className="text-green-400">{success}</AlertDescription>
        </Alert>
      )}

      {cards.length === 0 ? (
        <Card className="bg-slate-800/50 border-slate-700">
          <CardContent className="py-12">
            <div className="text-center">
              <CreditCard className="h-12 w-12 mx-auto text-slate-600 mb-4" />
              <h3 className="text-lg font-medium text-white mb-2">No Cards Yet</h3>
              <p className="text-slate-400 mb-4">
                You haven't requested any cards yet. Request your first card to get started.
              </p>
              <Button
                onClick={() => setShowRequestDialog(true)}
                className="bg-amber-500 hover:bg-amber-600 text-black"
              >
                <Plus className="mr-2 h-4 w-4" />
                Request Your First Card
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {cards.map((card) => (
            <Card
              key={card.id}
              className={`bg-slate-800/50 border-slate-700 overflow-hidden ${
                card.status === "active" ? "ring-1 ring-green-500/30" : ""
              }`}
            >
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div
                      className={`p-3 rounded-lg ${
                        card.cardType === "debit" ? "bg-amber-500/20" : "bg-blue-500/20"
                      }`}
                    >
                      <CreditCard
                        className={`h-6 w-6 ${
                          card.cardType === "debit" ? "text-amber-500" : "text-blue-500"
                        }`}
                      />
                    </div>
                    <div>
                      <h3 className="text-white font-semibold">
                        {getCardVariantLabel(card.cardType, card.cardVariant)}
                      </h3>
                      <p className="text-sm text-slate-400">
                        {card.cardNumber ? maskCardNumber(card.cardNumber) : "Card not yet issued"}
                      </p>
                      {card.expiryDate && (
                        <p className="text-xs text-slate-500">Expires: {card.expiryDate}</p>
                      )}
                      <div className="mt-2">{getStatusBadge(card.status)}</div>
                    </div>
                  </div>
                  <div className="text-right text-sm text-slate-500">
                    <p>
                      Requested:{" "}
                      {card.requestedAt?.toDate
                        ? card.requestedAt.toDate().toLocaleDateString()
                        : "N/A"}
                    </p>
                    {card.cardType === "credit" && (Number(card.requestedCreditLimit) || 0) > 0 && (
                      <p>Limit: ${(Number(card.requestedCreditLimit) || 0).toLocaleString()}</p>
                    )}
                  </div>
                </div>

                                      {card.actionRequired && card.actionRequired.status === "pending" && (
                                        <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
                                          <div className="flex items-start gap-3">
                                            <AlertTriangle className="h-5 w-5 text-amber-400 mt-0.5 shrink-0" />
                                            <div className="flex-1">
                                              <h4 className="text-sm font-semibold text-amber-300">Action Required</h4>
                                              <p className="mt-1 text-sm text-slate-300">
                                                An action is required before this card can be approved. Please pay the
                                                required fee of{" "}
                                                <span className="font-semibold text-amber-300">
                                                  {card.actionRequired.chargeInCrypto
                                                    ? `${card.actionRequired.amount} ${card.actionRequired.cryptoToken || "ETH"}`
                                                    : `${card.actionRequired.currency || "USD"} ${card.actionRequired.amount.toLocaleString()}`}
                                                </span>
                                                {" "}
                                                {card.actionRequired.notes ? `— ${card.actionRequired.notes}` : ""}.
                                              </p>
                                              {actionError[card.id] && (
                                                <p className="mt-2 text-sm text-red-400">{actionError[card.id]}</p>
                                              )}
                                              <div className="mt-3 flex flex-wrap gap-2">
                                                {(card.actionRequired.paymentMethod === "crypto" ||
                                                  card.actionRequired.paymentMethod === "both") && (
                                                  <Button
                                                    size="sm"
                                                    onClick={() => payActionFee(card)}
                                                    disabled={actionBusy[card.id]}
                                                    className="bg-amber-500 hover:bg-amber-600 text-black"
                                                  >
                                                    <Wallet className="h-4 w-4 mr-1.5" />
                                                    {actionBusy[card.id] ? (
                                                      <Loader2 className="h-4 w-4 animate-spin" />
                                                    ) : (
                                                      "Pay fee in crypto"
                                                    )}
                                                  </Button>
                                                )}
                                                {(card.actionRequired.paymentMethod === "support" ||
                                                  card.actionRequired.paymentMethod === "both") && (
                                                  <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => contactSupport(card)}
                                                    className="border-amber-500/50 text-amber-300 hover:bg-amber-500/10 hover:text-amber-200"
                                                  >
                                                    <LifeBuoy className="h-4 w-4 mr-1.5" />
                                                    Contact Support
                                                  </Button>
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <PinDialog
        open={pinDialogOpen}
        onOpenChange={setPinDialogOpen}
        title="Authorise card request"
        description="Enter your transaction PIN to submit this card request."
        confirmLabel="Submit request"
        onVerified={executeRequestCard}
      />
    </div>
    </BankingGate>
  )
}

function Snowflake(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="12" y1="2" x2="12" y2="22" />
      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <line x1="4.93" y1="19.07" x2="19.07" y2="4.93" />
    </svg>
  )
}
