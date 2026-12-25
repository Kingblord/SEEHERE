"use client"

import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AppModal, AppSelect } from "@/components/ui/app-shell"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  AlertCircle,
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard as CreditCardIcon,
  Eye,
  Lock,
  Package,
  Search,
  ShieldCheck,
  Snowflake,
  TrendingUp,
  XCircle,
} from "lucide-react"
import { safeGetDocs } from "@/lib/safe-doc"
import { formatCurrency, formatDate, normalizeDate } from "@/lib/admin-helpers"
import { getUserDisplayName, getFallbackDisplayName } from "@/lib/user-utils"
import { buildActionRequiredPayload, sanitizeActionRequired } from "@/lib/action-required"

const ITEMS_PER_PAGE = 10

interface CardActionRequired {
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

interface CardRecord {
  id: string
  userId: string
  userEmail: string
  userName: string
  cardType: "debit" | "credit"
  cardVariant: string
  status: "pending" | "approved" | "rejected" | "shipped" | "active" | "frozen" | "cancelled"
  requestedAt: Date | null
  updatedAt: Date | null
  requestedCreditLimit?: number
  annualIncome?: number
  cardNumber?: string
  expiryDate?: string
  reason?: string
  actionRequired?: CardActionRequired
}

interface AppUser {
  id: string
  name: string
  email: string
}

const CARD_STATUS_FLOW: Record<string, string[]> = {
  pending: ["approved", "rejected"],
  approved: ["shipped"],
  shipped: ["active"],
  active: ["frozen"],
  frozen: ["active", "cancelled"],
  rejected: [],
  cancelled: [],
}

export default function AdminCardsPage() {
  const [allCards, setAllCards] = useState<CardRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState<"all" | "debit" | "credit">("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)

  const [selectedCard, setSelectedCard] = useState<CardRecord | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [actionDialogOpen, setActionDialogOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState<string | null>(null)
  const [actionInProgress, setActionInProgress] = useState(false)
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  // Action form fields
  const [cardNumberInput, setCardNumberInput] = useState("")
  const [expiryInput, setExpiryInput] = useState("")
  const [reasonInput, setReasonInput] = useState("")

    // Require-action form fields
    const [requireActionOpen, setRequireActionOpen] = useState(false)
    const [actionFeeAmount, setActionFeeAmount] = useState("")
    const [actionFeeCurrency, setActionFeeCurrency] = useState("USD")
    const [actionChargeInCrypto, setActionChargeInCrypto] = useState(true)
    const [actionCryptoToken, setActionCryptoToken] = useState("ETH")
    const [actionPaymentMethod, setActionPaymentMethod] = useState<"crypto" | "support" | "both">("both")
    const [actionNotes, setActionNotes] = useState("")
    const [actionReqInProgress, setActionReqInProgress] = useState(false)
    const [resolvingAction, setResolvingAction] = useState(false)

  const [stats, setStats] = useState({
    totalCards: 0,
    pendingCount: 0,
    activeCount: 0,
    frozenCount: 0,
    cancelledCount: 0,
  })

  useEffect(() => {
    let active = true

    async function fetchData() {
      setLoading(true)
      try {
        const [usersSnap, cardsSnap] = await Promise.all([
          safeGetDocs("users"),
          safeGetDocs("cardRequests"),
        ])

        const usersMap = new Map<string, AppUser>()
        usersSnap.forEach((doc: any) => {
          const data = doc.data()
          usersMap.set(doc.id, {
            id: doc.id,
            name: getUserDisplayName(data),
            email: data?.email || "",
          })
        })

        const cardList: CardRecord[] = []
        cardsSnap.forEach((doc: any) => {
          const data = doc.data()
          const user = usersMap.get(data?.userId || "") || { name: getFallbackDisplayName({ userId: data?.userId, email: data?.userEmail }), email: "" }

          cardList.push({
            id: doc.id,
            userId: data?.userId || "",
            userEmail: user.email,
            userName: user.name,
            cardType: data?.cardType || "debit",
            cardVariant: data?.cardVariant || "standard",
            status: data?.status || "pending",
            requestedAt: normalizeDate(data?.requestedAt),
            updatedAt: normalizeDate(data?.updatedAt),
            requestedCreditLimit: data?.requestedCreditLimit,
            annualIncome: data?.annualIncome,
            cardNumber: data?.cardNumber,
            expiryDate: data?.expiryDate,
            reason: data?.reason,
                        actionRequired: data?.actionRequired || undefined,
          })
        })

        if (!active) return

        const pending = cardList.filter((c) => c.status === "pending")
        const activeCards = cardList.filter((c) => c.status === "active")
        const frozen = cardList.filter((c) => c.status === "frozen")
        const cancelled = cardList.filter((c) => c.status === "cancelled")

        setStats({
          totalCards: cardList.length,
          pendingCount: pending.length,
          activeCount: activeCards.length,
          frozenCount: frozen.length,
          cancelledCount: cancelled.length,
        })

        cardList.sort((a, b) => (b.requestedAt?.getTime() || 0) - (a.requestedAt?.getTime() || 0))
        setAllCards(cardList)
      } catch (error) {
        console.error("Error fetching card requests:", error)
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchData()
    return () => {
      active = false
    }
  }, [])

  const filteredCards = useMemo(() => {
    let result = allCards

    if (typeFilter !== "all") {
      result = result.filter((c) => c.cardType === typeFilter)
    }

    if (statusFilter !== "all") {
      result = result.filter((c) => c.status === statusFilter)
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (c) =>
          c.userName.toLowerCase().includes(q) ||
          c.userEmail.toLowerCase().includes(q) ||
          c.cardType.toLowerCase().includes(q) ||
          c.cardVariant.toLowerCase().includes(q) ||
          c.status.toLowerCase().includes(q) ||
          (c.cardNumber || "").toLowerCase().includes(q)
      )
    }

    return result
  }, [allCards, typeFilter, statusFilter, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredCards.length / ITEMS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedCards = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE
    return filteredCards.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredCards, safePage])

  useEffect(() => {
    setCurrentPage(1)
  }, [typeFilter, statusFilter, searchQuery])

  function getStatusBadge(status: string) {
    if (status === "pending")
      return (
        <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40">
          <Clock className="mr-1 h-3 w-3" /> Pending
        </Badge>
      )
    if (status === "approved")
      return (
        <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
          <Check className="mr-1 h-3 w-3" /> Approved
        </Badge>
      )
    if (status === "rejected")
      return (
        <Badge className="bg-red-500/20 text-red-300 border-red-500/40">
          <XCircle className="mr-1 h-3 w-3" /> Rejected
        </Badge>
      )
    if (status === "shipped")
      return (
        <Badge className="bg-sky-500/20 text-sky-300 border-sky-500/40">
          <Package className="mr-1 h-3 w-3" /> Shipped
        </Badge>
      )
    if (status === "active")
      return (
        <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
          <Check className="mr-1 h-3 w-3" /> Active
        </Badge>
      )
    if (status === "frozen")
      return (
        <Badge className="bg-sky-500/20 text-sky-300 border-sky-500/40">
          <Snowflake className="mr-1 h-3 w-3" /> Frozen
        </Badge>
      )
    if (status === "cancelled")
      return (
        <Badge className="bg-red-500/20 text-red-300 border-red-500/40">
          <AlertCircle className="mr-1 h-3 w-3" /> Cancelled
        </Badge>
      )
    return <Badge variant="secondary">{status}</Badge>
  }

  function openDetail(card: CardRecord) {
    setSelectedCard(card)
    setActionMessage(null)
    setDetailOpen(true)
  }

  function handleActionClick(action: string) {
    if (!selectedCard) return
    setPendingAction(action)
    setCardNumberInput(selectedCard.cardNumber || "")
    setExpiryInput(selectedCard.expiryDate || "")
    setReasonInput("")
    setActionDialogOpen(true)
  }

  function getActionLabel(action: string): string {
    const labels: Record<string, string> = {
      approved: "Approve Card",
      rejected: "Reject Card",
      shipped: "Mark as Shipped",
      active: "Activate Card",
      frozen: "Freeze Card",
      cancelled: "Cancel Card",
    }
    return labels[action] || action
  }

    async function openRequireActionDialog() {
      if (!selectedCard) return
      setActionMessage(null)
      try {
        const { loadActionFees, getActionFee } = await import("@/lib/action-fees")
        const fee = getActionFee(await loadActionFees(), "cardIssuance")
        if (fee) {
          setActionFeeAmount(String(fee.amount))
          setActionFeeCurrency(fee.currency || "USD")
          setActionChargeInCrypto(fee.chargeInCrypto)
          setActionCryptoToken(fee.cryptoToken || "ETH")
        } else {
          setActionFeeAmount("")
          setActionFeeCurrency("USD")
          setActionChargeInCrypto(true)
          setActionCryptoToken("ETH")
        }
      } catch (error) {
        console.error("Error loading action fees:", error)
        setActionFeeAmount("")
        setActionFeeCurrency("USD")
        setActionChargeInCrypto(true)
        setActionCryptoToken("ETH")
      }
      setActionPaymentMethod("both")
      setActionNotes("")
            setDetailOpen(false)
      setRequireActionOpen(true)
    }

    async function saveActionRequired() {
      if (!selectedCard || actionReqInProgress) return
      const amount = Number(actionFeeAmount)
      if (!amount || amount <= 0) {
        setActionMessage({ type: "error", text: "Enter a valid fee amount." })
        return
      }
      setActionReqInProgress(true)
      setActionMessage(null)
      try {
        const { updateDoc, doc } = await import("firebase/firestore")
        const { db } = await import("@/lib/firebase")
        const card = selectedCard
                const actionRequired = buildActionRequiredPayload({
          amount,
                  currency: actionFeeCurrency,
          chargeInCrypto: actionChargeInCrypto,
                  cryptoToken: actionCryptoToken,
          paymentMethod: actionPaymentMethod,
                  notes: actionNotes,
                })
        await updateDoc(doc(db, "cardRequests", card.id), {
          actionRequired,
          updatedAt: new Date(),
        })
        setSelectedCard({ ...card, actionRequired })
        setRequireActionOpen(false)
        setActionMessage({
          type: "success",
          text: "Action required set. Approve is disabled until the action is resolved.",
        })
        await refreshData()
      } catch (error) {
        console.error("Error setting required action:", error)
        setActionMessage({ type: "error", text: "Failed to set the required action. Please try again." })
      } finally {
        setActionReqInProgress(false)
      }
    }

    async function markActionResolved() {
      if (!selectedCard?.actionRequired || resolvingAction) return
      setResolvingAction(true)
      setActionMessage(null)
      try {
        const { updateDoc, doc } = await import("firebase/firestore")
        const { db } = await import("@/lib/firebase")
        const card = selectedCard
                const action = card.actionRequired
                if (!action) throw new Error("No required action found on card")
                const updated: CardActionRequired = sanitizeActionRequired({
                  ...action,
                  type: "fee",
                  status: "resolved",
                })
        await updateDoc(doc(db, "cardRequests", card.id), {
          actionRequired: updated,
          updatedAt: new Date(),
        })
        setSelectedCard({ ...card, actionRequired: updated })
        setActionMessage({ type: "success", text: "Action marked as resolved. Approve is now enabled." })
        await refreshData()
      } catch (error) {
        console.error("Error resolving required action:", error)
        setActionMessage({ type: "error", text: "Failed to resolve the action. Please try again." })
      } finally {
        setResolvingAction(false)
      }
    }

  async function confirmAction() {
    if (!selectedCard || !pendingAction || actionInProgress) return
    setActionInProgress(true)
    setActionMessage(null)
    try {
      const { updateDoc, doc } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")
      const card = selectedCard
      const action = pendingAction

        if (action === "approved" && card.actionRequired && card.actionRequired.status !== "resolved") {
          setActionMessage({
            type: "error",
            text: "An action is required for this card. Resolve the required action before approving.",
          })
          setActionDialogOpen(false)
          setPendingAction(null)
          setActionInProgress(false)
          return
        }

      const updateData: Record<string, any> = {
        status: action,
        updatedAt: new Date(),
      }

      if (action === "approved") {
        if (!cardNumberInput.trim()) {
          setActionMessage({ type: "error", text: "Please enter a card number." })
          setActionInProgress(false)
          return
        }
        if (!expiryInput.trim()) {
          setActionMessage({ type: "error", text: "Please enter an expiry date." })
          setActionInProgress(false)
          return
        }
        updateData.cardNumber = cardNumberInput.trim()
        updateData.expiryDate = expiryInput.trim()
      }

      if (action === "rejected" || action === "cancelled") {
        if (!reasonInput.trim()) {
          setActionMessage({ type: "error", text: "Please provide a reason." })
          setActionInProgress(false)
          return
        }
        updateData.reason = reasonInput.trim()
      }

      await updateDoc(doc(db, "cardRequests", card.id), updateData)

      let feeNote = ""
      if (action === "approved" && card.userId) {
              const actionPaid =
                card.actionRequired?.type === "fee" &&
                (card.actionRequired.status === "paid" || card.actionRequired.status === "resolved")
              if (!actionPaid) {
                const { loadActionFees, getActionFee, chargeFeeFromBalance, formatFeeAmount } = await import("@/lib/action-fees")
                const fee = getActionFee(await loadActionFees(), "cardIssuance")
                if (fee) {
                  const charged = await chargeFeeFromBalance({
                    userId: card.userId,
                    fee,
                    description: "Card issuance fee",
            })
                  if (charged.error) {
                    setActionMessage({
                      type: "error",
                      text: `Card approved, but the issuance fee could not be charged: ${charged.error}`,
                    })
                    setSelectedCard({ ...card, ...updateData })
                    setActionDialogOpen(false)
                    setPendingAction(null)
                    await refreshData()
                    setActionInProgress(false)
                    return
                  }
                  feeNote = ` A ${formatFeeAmount(fee)} issuance fee was charged.`
          }
              } else {
                feeNote = " The required action fee was already settled."
        }
      }

      setSelectedCard({ ...card, ...updateData })
      setActionMessage({ type: "success", text: `Card ${action} successfully.${feeNote}` })
      setActionDialogOpen(false)
      setPendingAction(null)
      await refreshData()
    } catch (error) {
      console.error("Error updating card:", error)
      setActionMessage({ type: "error", text: `Failed to update card. Please try again.` })
    } finally {
      setActionInProgress(false)
    }
  }

  async function refreshData() {
    try {
      const cardsSnap = await safeGetDocs("cardRequests")
      const cardMap = new Map<string, any>()
      cardsSnap.forEach((doc: any) => {
        cardMap.set(doc.id, { id: doc.id, ...doc.data() })
      })

      const updated = allCards.map((c) => {
        const fresh = cardMap.get(c.id)
        if (!fresh) return c
        return {
          ...c,
          status: fresh.status || c.status,
          cardNumber: fresh.cardNumber || c.cardNumber,
          expiryDate: fresh.expiryDate || c.expiryDate,
          reason: fresh.reason || c.reason,
                actionRequired: fresh.actionRequired || c.actionRequired,
          updatedAt: normalizeDate(fresh.updatedAt) || c.updatedAt,
        }
      })
      setAllCards(updated)

      const pending = updated.filter((c) => c.status === "pending")
      const activeCards = updated.filter((c) => c.status === "active")
      const frozen = updated.filter((c) => c.status === "frozen")
      const cancelled = updated.filter((c) => c.status === "cancelled")
      setStats((prev) => ({
        ...prev,
        pendingCount: pending.length,
        activeCount: activeCards.length,
        frozenCount: frozen.length,
        cancelledCount: cancelled.length,
      }))
    } catch (error) {
      console.error("Error refreshing cards:", error)
    }
  }

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-600 border-t-amber-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100 md:text-3xl">Cards</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage card requests and issued cards across the platform.
        </p>
      </div>

      {actionMessage && (
        <div
          className={`rounded-lg border p-3 text-sm ${
            actionMessage.type === "success"
              ? "bg-emerald-900/30 border-emerald-700 text-emerald-300"
              : "bg-red-900/30 border-red-700 text-red-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {actionMessage.type === "error" && <AlertCircle className="h-4 w-4" />}
            {actionMessage.type === "success" && <Check className="h-4 w-4" />}
            {actionMessage.text}
          </div>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <CreditCardIcon className="h-4 w-4 text-amber-400" /> Total Cards
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.totalCards}</div>
            <p className="text-xs text-slate-500 mt-1">all card requests</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-400" /> Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.pendingCount}</div>
            <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className="bg-amber-500 transition-all"
                style={{
                  width: `${stats.totalCards > 0 ? Math.round((stats.pendingCount / stats.totalCards) * 100) : 0}%`,
                }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">awaiting review</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Check className="h-4 w-4 text-emerald-400" /> Active
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.activeCount}</div>
            <p className="text-xs text-slate-500 mt-1">{stats.frozenCount} frozen</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-400" /> Cancelled
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.cancelledCount}</div>
            <p className="text-xs text-slate-500 mt-1">cancelled or rejected</p>
          </CardContent>
        </Card>
      </div>

      {/* Search + Filters */}
      <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
        <CardContent className="p-4 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input
              type="text"
              placeholder="Search by user name, email, card type, or status..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-900/80 border-slate-700/70 pl-9 text-slate-200 placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { value: "all", label: "All Types" },
              { value: "debit", label: "Debit" },
              { value: "credit", label: "Credit" },
            ].map((tab) => (
              <Button
                key={tab.value}
                variant="ghost"
                size="sm"
                onClick={() => {
                  setTypeFilter(tab.value as "all" | "debit" | "credit")
                  setCurrentPage(1)
                }}
                className={`rounded-full border px-3 py-1 text-xs ${
                  typeFilter === tab.value
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    : "border-slate-700 text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { value: "all", label: "All Status" },
              { value: "pending", label: "Pending" },
              { value: "approved", label: "Approved" },
              { value: "shipped", label: "Shipped" },
              { value: "active", label: "Active" },
              { value: "frozen", label: "Frozen" },
              { value: "cancelled", label: "Cancelled" },
              { value: "rejected", label: "Rejected" },
            ].map((tab) => (
              <Button
                key={tab.value}
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStatusFilter(tab.value)
                  setCurrentPage(1)
                }}
                className={`rounded-full border px-3 py-1 text-xs ${
                  statusFilter === tab.value
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    : "border-slate-700 text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Count */}
      <p className="text-sm text-slate-400">
        Showing {filteredCards.length} card{filteredCards.length !== 1 ? "s" : ""}
        {filteredCards.length !== allCards.length && ` (filtered from ${allCards.length})`}
      </p>

      {/* Mobile Card List */}
      <div className="md:hidden flex flex-col gap-3">
        {paginatedCards.map((card) => (
          <Card
            key={card.id}
            className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50 cursor-pointer"
          >
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-100">{card.userName}</span>
                    {getStatusBadge(card.status)}
                                      {card.actionRequired && card.actionRequired.status !== "resolved" && (
                                        <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40">
                                          <Lock className="mr-1 h-3 w-3" /> Action Required
                                        </Badge>
                                      )}
                  </div>
                  <p className="text-xs text-slate-500">{card.userEmail}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <Badge className="bg-slate-700/50 text-slate-300 border-slate-600/30 text-xs">
                      {card.cardType === "debit" ? "ðŸ’³ Debit" : "ðŸ’³ Credit"}
                    </Badge>
                    <Badge className="bg-slate-700/50 text-slate-300 border-slate-600/30 text-xs">
                      {card.cardVariant}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Requested {card.requestedAt ? formatDate(card.requestedAt) : "—"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => openDetail(card)}
                  className="text-sky-400 hover:text-sky-300"
                >
                  <Eye className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {paginatedCards.length === 0 && (
          <div className="py-8 text-center text-sm text-slate-500">No cards found matching your criteria.</div>
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <Table className="w-full border-slate-700/50">
          <TableHeader>
            <TableRow className="border-slate-700/50">
              <TableHead className="text-slate-400 text-xs">User</TableHead>
              <TableHead className="text-slate-400 text-xs">Type</TableHead>
              <TableHead className="text-slate-400 text-xs">Variant</TableHead>
              <TableHead className="text-slate-400 text-xs">Status</TableHead>
              <TableHead className="text-slate-400 text-xs">Card Number</TableHead>
              <TableHead className="text-slate-400 text-xs">Requested</TableHead>
              <TableHead className="text-slate-400 text-xs text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedCards.map((card) => (
              <TableRow key={card.id} className="border-slate-700/50 hover:bg-slate-800/40">
                <TableCell className="text-sm font-medium text-slate-200">{card.userName}</TableCell>
                <TableCell className="text-xs text-slate-300 capitalize">{card.cardType}</TableCell>
                <TableCell className="text-xs text-slate-300 capitalize">{card.cardVariant}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {getStatusBadge(card.status)}
                    {card.actionRequired && card.actionRequired.status !== "resolved" && (
                      <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40">
                        <Lock className="mr-1 h-3 w-3" /> Action
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-xs text-slate-400 font-mono">
                  {card.cardNumber ? `**** ${card.cardNumber.slice(-4)}` : "—"}
                </TableCell>
                <TableCell className="text-xs text-slate-400">
                  {card.requestedAt ? formatDate(card.requestedAt) : "—"}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openDetail(card)}
                    title="View details"
                    className="text-slate-400 hover:text-amber-300"
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {paginatedCards.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-sm text-slate-500">
                  No cards found matching your criteria.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {filteredCards.length > ITEMS_PER_PAGE && (
        <div className="flex items-center justify-center gap-3 mt-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
            disabled={safePage <= 1}
            className="text-slate-400 hover:text-slate-200"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm text-slate-400">
            Page {safePage} of {totalPages}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
            disabled={safePage >= totalPages}
            className="text-slate-400 hover:text-slate-200"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Detail Dialog */}
      <AppModal
        open={detailOpen}
        onOpenChange={setDetailOpen}
        size="md"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2 text-lg font-semibold">
            <CreditCardIcon className="h-5 w-5 text-amber-400" /> Card Details
          </span>
        }
        description={<span className="text-slate-400">{selectedCard?.id || "Card record"}</span>}
                footer={
                  <Button
                    variant="ghost"
                    onClick={() => setDetailOpen(false)}
                    className="text-slate-400 hover:text-slate-200"
                  >
                    Close
                  </Button>
                }
      >
          {actionMessage && (
            <div
              className={`rounded-lg border p-3 text-sm ${
                actionMessage.type === "success"
                  ? "bg-emerald-900/30 border-emerald-700 text-emerald-300"
                  : "bg-red-900/30 border-red-700 text-red-300"
              }`}
            >
              <div className="flex items-center gap-2">
                {actionMessage.type === "error" && <AlertCircle className="h-4 w-4" />}
                {actionMessage.type === "success" && <Check className="h-4 w-4" />}
                {actionMessage.text}
              </div>
            </div>
          )}

          {selectedCard && (
            <div className="space-y-4">
              {/* User Info */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  User Info
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Name</p>
                    <p className="mt-0.5 text-slate-300">{selectedCard.userName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Email</p>
                    <p className="mt-0.5 text-slate-300">{selectedCard.userEmail}</p>
                  </div>
                </div>
              </div>

              {/* Card Info */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Card Info
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Status</p>
                    <p className="mt-0.5">{getStatusBadge(selectedCard.status)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Card Type</p>
                    <p className="mt-0.5 text-slate-300 capitalize">{selectedCard.cardType}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Variant</p>
                    <p className="mt-0.5 text-slate-300 capitalize">{selectedCard.cardVariant}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Card Number</p>
                    <p className="mt-0.5 text-slate-300 font-mono">
                      {selectedCard.cardNumber || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Expiry</p>
                    <p className="mt-0.5 text-slate-300">{selectedCard.expiryDate || "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Requested</p>
                    <p className="mt-0.5 text-slate-300">
                      {selectedCard.requestedAt ? formatDate(selectedCard.requestedAt) : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Last Updated</p>
                    <p className="mt-0.5 text-slate-300">
                      {selectedCard.updatedAt ? formatDate(selectedCard.updatedAt) : "—"}
                    </p>
                  </div>
                </div>

                {selectedCard.requestedCreditLimit && (
                  <div className="mt-3 grid grid-cols-2 gap-3 text-sm border-t border-slate-700/50 pt-3">
                    <div>
                      <p className="text-xs text-slate-500">Credit Limit Requested</p>
                      <p className="mt-0.5 text-slate-300">
                        {formatCurrency(selectedCard.requestedCreditLimit)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Annual Income</p>
                      <p className="mt-0.5 text-slate-300">
                        {selectedCard.annualIncome ? formatCurrency(selectedCard.annualIncome) : "—"}
                      </p>
                    </div>
                  </div>
                )}

                {selectedCard.reason && (
                  <div className="mt-3 border-t border-slate-700/50 pt-3">
                    <p className="text-xs text-slate-500">Reason / Notes</p>
                    <p className="mt-0.5 text-sm text-slate-300">{selectedCard.reason}</p>
                  </div>
                )}
              </div>

              {/* Action Required */}
                                          {selectedCard.actionRequired || selectedCard.status === "pending" ? (
                            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
                              <div className="flex items-center gap-2">
                                <Lock className="h-4 w-4 text-amber-400" />
                                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                                  Action Required
                                </h3>
                                {selectedCard.actionRequired && (
                                  <Badge
                                    className={
                                      selectedCard.actionRequired.status === "resolved"
                                        ? "ml-auto bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                                        : "ml-auto bg-amber-500/20 text-amber-300 border-amber-500/40"
                                    }
                                  >
                                    {selectedCard.actionRequired.status === "resolved"
                                      ? "Resolved"
                                      : selectedCard.actionRequired.status === "paid"
                                        ? "Paid"
                                        : "Pending"}
                                  </Badge>
                                )}
                              </div>

                              {selectedCard.actionRequired ? (
                                <div className="mt-3 space-y-2 text-sm">
                                  <div className="grid grid-cols-2 gap-3">
                                    <div>
                                      <p className="text-xs text-slate-500">Fee</p>
                                      <p className="mt-0.5 text-slate-200">
                                        {selectedCard.actionRequired.chargeInCrypto
                                          ? `${selectedCard.actionRequired.amount} ${selectedCard.actionRequired.cryptoToken || "ETH"}`
                                          : formatCurrency(selectedCard.actionRequired.amount)}
                                      </p>
                                    </div>
                                    <div>
                                      <p className="text-xs text-slate-500">Payment Method</p>
                                      <p className="mt-0.5 capitalize text-slate-200">
                                        {selectedCard.actionRequired.paymentMethod === "crypto"
                                          ? "Crypto (through bank)"
                                          : selectedCard.actionRequired.paymentMethod === "support"
                                            ? "Contact Support"
                                            : "Crypto or Support"}
                                      </p>
                                    </div>
                                  </div>
                                  {selectedCard.actionRequired.notes && (
                                    <div>
                                      <p className="text-xs text-slate-500">Notes</p>
                                      <p className="mt-0.5 text-slate-300">{selectedCard.actionRequired.notes}</p>
                                    </div>
                                  )}
                                  {selectedCard.actionRequired.status !== "resolved" && (
                                    <Button
                                      size="sm"
                                      onClick={markActionResolved}
                                      disabled={resolvingAction}
                                      className="mt-1 bg-emerald-700 hover:bg-emerald-600 text-white"
                                    >
                                      <ShieldCheck className="mr-2 h-4 w-4" />
                                      {resolvingAction ? "Resolving..." : "Mark as Resolved"}
                                    </Button>
                                  )}
                                </div>
                              ) : selectedCard.status === "pending" ? (
                                <div className="mt-2 flex items-center justify-between gap-3">
                                  <p className="text-sm text-slate-300">
                                    Require a fee payment or support contact before this card can be approved.
                                  </p>
                                  <Button
                                    size="sm"
                                    onClick={openRequireActionDialog}
                                    className="bg-amber-600 hover:bg-amber-500 text-white"
                                  >
                                    <Lock className="mr-2 h-4 w-4" />
                                    Require Action
                                  </Button>
                                </div>
                              ) : null}
                                                          </div>
                            ) : null}

                            {/* Actions */}
              <div className="flex flex-wrap justify-end gap-3">
                              {CARD_STATUS_FLOW[selectedCard.status]?.map((action) => {
                                const actionLocked =
                                  action === "approved" &&
                                  !!selectedCard.actionRequired &&
                                  selectedCard.actionRequired.status !== "resolved"
                                return (
                                  <Button
                                    key={action}
                                    onClick={() => handleActionClick(action)}
                                    disabled={actionLocked}
                                    className={
                                      action === "rejected" || action === "cancelled"
                                        ? "bg-red-700 hover:bg-red-600 text-white"
                                        : action === "approved"
                                          ? `bg-emerald-700 hover:bg-emerald-600 text-white ${actionLocked ? "opacity-60" : ""}`
                                          : action === "frozen"
                                            ? "bg-sky-600 hover:bg-sky-500 text-white"
                                            : "bg-amber-600 hover:bg-amber-500 text-white"
                                    }
                                  >
                                    {getActionLabel(action)}
                                  </Button>
                                )
                              })}
              </div>
            </div>
          )}

        </AppModal>

      {/* Action Dialog */}
      <AppModal
        open={actionDialogOpen}
        onOpenChange={setActionDialogOpen}
        size="sm"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2 text-lg font-semibold">
            <Box className="h-5 w-5 text-amber-400" /> {pendingAction ? getActionLabel(pendingAction) : "Action"}
          </span>
        }
        description={
          <span className="text-slate-400">
            {selectedCard?.userName} — {selectedCard?.cardType} {selectedCard?.cardVariant}
          </span>
        }
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setActionDialogOpen(false)
                setPendingAction(null)
              }}
              className="text-slate-400 hover:text-slate-200"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmAction}
              disabled={actionInProgress}
              className={
                pendingAction === "rejected" || pendingAction === "cancelled"
                  ? "bg-red-700 hover:bg-red-600 text-white"
                  : "bg-amber-600 hover:bg-amber-500 text-white"
              }
            >
              {actionInProgress ? (
                <span className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Processing...
                </span>
              ) : (
                pendingAction ? getActionLabel(pendingAction) : "Confirm"
              )}
            </Button>
          </>
        }
      >
          <div className="space-y-4">
            {pendingAction === "approved" && (
              <>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Card Number</label>
                  <Input
                    value={cardNumberInput}
                    onChange={(e) => setCardNumberInput(e.target.value)}
                    placeholder="Enter card number (e.g., 4111111111111111)"
                    className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Expiry Date</label>
                  <Input
                    value={expiryInput}
                    onChange={(e) => setExpiryInput(e.target.value)}
                    placeholder="MM/YY (e.g., 12/28)"
                    className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
                  />
                </div>
              </>
            )}

            {(pendingAction === "rejected" || pendingAction === "cancelled") && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">Reason</label>
                <Input
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder="Enter reason for this action..."
                  className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
                />
              </div>
            )}

            {pendingAction && !["approved", "rejected", "cancelled"].includes(pendingAction) && (
              <p className="text-sm text-slate-300">
                Are you sure you want to {pendingAction} this card?
              </p>
            )}
          </div>
      </AppModal>

                  {/* Require Action Dialog */}
                  <AppModal
                    open={requireActionOpen}
                    onOpenChange={setRequireActionOpen}
                    size="sm"
                    className="border-slate-700 bg-slate-900 text-slate-100"
                    title={
                      <span className="flex items-center gap-2 text-lg font-semibold">
                        <Lock className="h-5 w-5 text-amber-400" /> Require Action
                      </span>
                    }
                    description={
                      <span className="text-slate-400">
                        Set a required action before this card can be approved — {selectedCard?.userName}
                      </span>
                    }
                    footer={
                      <>
                        <Button
                          variant="ghost"
                          onClick={() => setRequireActionOpen(false)}
                          className="text-slate-400 hover:text-slate-200"
                        >
                          Cancel
                        </Button>
                        <Button
                          onClick={saveActionRequired}
                          disabled={actionReqInProgress}
                          className="bg-amber-600 hover:bg-amber-500 text-white"
                        >
                          {actionReqInProgress ? (
                            <span className="flex items-center gap-2">
                              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                              Saving...
                            </span>
                          ) : (
                            "Save Action"
                          )}
                        </Button>
                      </>
                    }
                  >
                      <div className="space-y-4">
                        <div>
                          <label className="block text-xs text-slate-400 mb-1">Action Fee Amount</label>
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            value={actionFeeAmount}
                            onChange={(e) => setActionFeeAmount(e.target.value)}
                            placeholder="0.00"
                            className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
                          />
                          <p className="mt-1 text-xs text-slate-500">
                            Pre-filled from the configured Card issuance action fee. The customer must pay this
                            before the card can be approved.
                          </p>
                        </div>

                        <div>
                          <label className="block text-xs text-slate-400 mb-1">Currency</label>
                          <Input
                            value={actionFeeCurrency}
                            onChange={(e) => setActionFeeCurrency(e.target.value.toUpperCase())}
                            placeholder="USD"
                            className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="block text-xs text-slate-400">How should the fee be paid?</label>
                          <div className="grid grid-cols-1 gap-2">
                            <label
                              className={`flex items-center gap-3 rounded-lg border p-3 text-sm cursor-pointer transition-colors ${
                                actionPaymentMethod === "crypto"
                                  ? "border-amber-500/60 bg-amber-500/10"
                                  : "border-slate-700 hover:border-slate-600"
                              }`}
                            >
                              <input
                                type="radio"
                                name="paymentMethod"
                                className="accent-amber-500"
                                checked={actionPaymentMethod === "crypto"}
                                onChange={() => setActionPaymentMethod("crypto")}
                              />
                              <div>
                                <p className="text-slate-200 font-medium">Pay in crypto (through the bank)</p>
                                <p className="text-xs text-slate-500">
                                  Customer pays the fee from their crypto wallet, you settle it through the bank.
                                </p>
                              </div>
                            </label>
                            <label
                              className={`flex items-center gap-3 rounded-lg border p-3 text-sm cursor-pointer transition-colors ${
                                actionPaymentMethod === "support"
                                  ? "border-amber-500/60 bg-amber-500/10"
                                  : "border-slate-700 hover:border-slate-600"
                              }`}
                            >
                              <input
                                type="radio"
                                name="paymentMethod"
                                className="accent-amber-500"
                                checked={actionPaymentMethod === "support"}
                                onChange={() => setActionPaymentMethod("support")}
                              />
                              <div>
                                <p className="text-slate-200 font-medium">Contact support directly</p>
                                <p className="text-xs text-slate-500">
                                  Customer contacts support to arrange payment. Opens the chat widget with a
                                  prewritten message.
                                </p>
                              </div>
                            </label>
                            <label
                              className={`flex items-center gap-3 rounded-lg border p-3 text-sm cursor-pointer transition-colors ${
                                actionPaymentMethod === "both"
                                  ? "border-amber-500/60 bg-amber-500/10"
                                  : "border-slate-700 hover:border-slate-600"
                              }`}
                            >
                              <input
                                type="radio"
                                name="paymentMethod"
                                className="accent-amber-500"
                                checked={actionPaymentMethod === "both"}
                                onChange={() => setActionPaymentMethod("both")}
                              />
                              <div>
                                <p className="text-slate-200 font-medium">Let the customer choose</p>
                                <p className="text-xs text-slate-500">
                                  Customer sees both options — pay in crypto or contact support.
                                </p>
                              </div>
                            </label>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="block text-xs text-slate-400">Charge fee in crypto</label>
                          <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              className="accent-amber-500"
                              checked={actionChargeInCrypto}
                              onChange={(e) => setActionChargeInCrypto(e.target.checked)}
                            />
                            Deduct from the customer&apos;s crypto wallet
                          </label>
                          {actionChargeInCrypto && (
                            <AppSelect
                              value={actionCryptoToken}
                              onValueChange={(v: string) => setActionCryptoToken(v)}
                              triggerClassName="bg-slate-900/80 border-slate-700/70 text-slate-200"
                              className="bg-slate-800 border-slate-700"
                              options={[
                                { value: "ETH", label: "ETH (Ethereum)" },
                                { value: "BNB", label: "BNB (BNB Chain)" },
                              ]}
                            />
                          )}
                        </div>

                        <div>
                          <label className="block text-xs text-slate-400 mb-1">Notes (optional)</label>
                          <Input
                            value={actionNotes}
                            onChange={(e) => setActionNotes(e.target.value)}
                            placeholder="Instructions for the customer..."
                            className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
                          />
                        </div>
                      </div>
                  </AppModal>
    </div>
  )
}
