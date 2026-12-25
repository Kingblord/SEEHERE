"use client"

import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AppModal } from "@/components/ui/app-shell"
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
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  Eye,
  Globe2,
  Landmark,
  PieChart,
  Receipt,
  Search,
  Snowflake,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react"
import { safeGetDocs } from "@/lib/safe-doc"
import { formatCurrency, formatDate, normalizeDate } from "@/lib/admin-helpers"
import { getUserDisplayName, getFallbackDisplayName } from "@/lib/user-utils"

const ITEMS_PER_PAGE = 10

interface TransferRecord {
  id: string
  userId: string
  userName: string
  userEmail: string
  accountId: string
  accountNumber: string
  type: string
  transferType: string
  amount: number
  currency: string
  description: string
  date: Date | null
  status: string
  reason?: string
  fromUserId?: string
  fromAccountId?: string
  toUserId?: string
  toAccountId?: string
  toAccountNumber?: string
  recipientName?: string
  recipientBankName?: string
  swiftCode?: string
  recipientCountry?: string
  freezeFee?: number
  instructions?: string
}

interface AppUser {
  id: string
  name: string
  email: string
}

export default function AdminTransfersPage() {
  const [allTransfers, setAllTransfers] = useState<TransferRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)

  const [selectedTransfer, setSelectedTransfer] = useState<TransferRecord | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [approveOpen, setApproveOpen] = useState(false)
  const [freezeOpen, setFreezeOpen] = useState(false)
  const [actionInProgress, setActionInProgress] = useState(false)
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const [freezeFee, setFreezeFee] = useState("")
  const [instructions, setInstructions] = useState("")

  const [stats, setStats] = useState({
    totalCount: 0,
    totalVolume: 0,
    pendingCount: 0,
    frozenCount: 0,
    completedCount: 0,
    userToUserCount: 0,
    internationalCount: 0,
    feeCount: 0,
  })

  useEffect(() => {
    let active = true

    async function fetchData() {
      setLoading(true)
      try {
        const [usersSnap, txSnap, accountsSnap] = await Promise.all([
          safeGetDocs("users"),
          safeGetDocs("transactions"),
                  safeGetDocs("accounts"),
                ])

                const usersMap = new Map<string, AppUser>()
                usersSnap.forEach((doc: any) => {
                  const data = doc.data()
                  usersMap.set(doc.id, { id: doc.id, name: getUserDisplayName(data), email: data?.email || "" })
                })

                const accountsMap = new Map<string, string>()
                accountsSnap.forEach((doc: any) => {
                  const data = doc.data()
                  accountsMap.set(doc.id, data?.accountNumber || doc.id.slice(-6))
                })

                const txMap = new Map<string, any>()
        txSnap.forEach((doc: any) => {
          txMap.set(doc.id, { id: doc.id, ...doc.data() })
        })

        const transfers: TransferRecord[] = []
                txMap.forEach((record) => {
                  if (!record.transferType || record.type === "deposit") return

                  const user =
                    usersMap.get(record.userId) ||
                    { name: getFallbackDisplayName({ userId: record.userId, email: record.userEmail }), email: record.userEmail || "" }

                  const transfer: TransferRecord = {
                    id: record.id,
                    userId: record.userId,
                    userName: user.name,
                    userEmail: user.email,
                    accountId: record.accountId,
                    accountNumber: accountsMap.get(record.accountId) || record.accountId.slice(-6),
                    type: record.type,
                    transferType: record.transferType,
                    amount: Number(record.amount) || 0,
                    currency: record.currency || "USD",
                    description: record.description || "",
                    date: normalizeDate(record.date),
                    status: record.status || "pending",
                    reason: record.reason,
                    fromUserId: record.fromUserId,
                    fromAccountId: record.fromAccountId,
                    toUserId: record.toUserId,
                    toAccountId: record.toAccountId,
                    toAccountNumber: record.toAccountNumber,
                    recipientName: record.recipientName,
                    recipientBankName: record.recipientBankName,
                    swiftCode: record.swiftCode,
                    recipientCountry: record.recipientCountry,
                    freezeFee: record.freezeFee !== undefined && record.freezeFee !== null ? Number(record.freezeFee) : undefined,
                    instructions: record.instructions,
                  }

                  // descriptive label
                  if (record.transferType === "user-to-user") {
                    const recipient = usersMap.get(record.toUserId)
                    const recipientLabel = recipient?.name || record.toAccountNumber || "User"
                    transfer.description =
                      transfer.description || `Transfer to ${recipientLabel}`
                  } else if (record.transferType === "international") {
                    transfer.description =
                      transfer.description ||
                      (record.recipientName ? `International transfer to ${record.recipientName}` : "International transfer")
                  } else if (record.transferType === "international-fee") {
                    transfer.description = transfer.description || "International transfer fee"
                  }

                  transfers.push(transfer)
                })

        if (!active) return

        const pending = transfers.filter((t) => t.status === "pending")
        const frozen = transfers.filter((t) => t.status === "frozen")
        const completed = transfers.filter((t) => t.status === "completed")

        setStats({
                  totalCount: transfers.length,
                  totalVolume: transfers.reduce((sum, t) => sum + t.amount, 0),
                  pendingCount: pending.length,
                  frozenCount: frozen.length,
                  completedCount: completed.length,
                  userToUserCount: transfers.filter((t) => t.transferType === "user-to-user").length,
                  internationalCount: transfers.filter((t) => t.transferType === "international").length,
                  feeCount: transfers.filter((t) => t.transferType === "international-fee").length,
                })

        transfers.sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0))
        setAllTransfers(transfers)
      } catch (error) {
        console.error("Error fetching transfers:", error)
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchData()
    return () => {
      active = false
    }
  }, [])

  const filteredTransfers = useMemo(() => {
    let result = allTransfers

    if (typeFilter === "user-to-user") {
      result = result.filter((t) => t.transferType === "user-to-user")
    } else if (typeFilter === "international") {
      result = result.filter(
        (t) => t.transferType === "international" || t.transferType === "international-fee"
      )
    }

    if (statusFilter !== "all") {
      result = result.filter((t) => t.status === statusFilter)
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (t) =>
                t.userName.toLowerCase().includes(q) ||
                t.userEmail.toLowerCase().includes(q) ||
                (t.accountNumber || "").toLowerCase().includes(q) ||
                (t.recipientName || "").toLowerCase().includes(q) ||
                (t.toAccountNumber || "").toLowerCase().includes(q) ||
                t.description.toLowerCase().includes(q) ||
                t.transferType.toLowerCase().includes(q) ||
                t.id.toLowerCase().includes(q)
      )
    }

    return result
  }, [allTransfers, typeFilter, statusFilter, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredTransfers.length / ITEMS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedTransfers = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE
    return filteredTransfers.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredTransfers, safePage])

  useEffect(() => {
    setCurrentPage(1)
  }, [typeFilter, statusFilter, searchQuery])

  function getTransferTypeIcon(transferType: string) {
    if (transferType === "user-to-user") return Users
    if (transferType === "international") return Globe2
    return Receipt
  }

  function getTransferTypeLabel(transferType: string) {
    if (transferType === "user-to-user") return "User-to-User"
    if (transferType === "international") return "International"
    if (transferType === "international-fee") return "Intl. Fee"
    return transferType
  }

  function getStatusBadge(status: string) {
    if (status === "pending")
      return (
        <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40">
          <Clock className="mr-1 h-3 w-3" /> Pending
        </Badge>
      )
    if (status === "completed")
      return (
        <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
          <Check className="mr-1 h-3 w-3" /> Completed
        </Badge>
      )
    if (status === "frozen")
      return (
        <Badge className="bg-sky-500/20 text-sky-300 border-sky-500/40">
          <Snowflake className="mr-1 h-3 w-3" /> Frozen
        </Badge>
      )
    if (status === "failed")
      return (
        <Badge className="bg-red-500/20 text-red-300 border-red-500/40">
          <AlertCircle className="mr-1 h-3 w-3" /> Failed
        </Badge>
      )
    return <Badge variant="secondary">{status}</Badge>
  }

  function openDetail(transfer: TransferRecord) {
    setSelectedTransfer(transfer)
    setActionMessage(null)
    setDetailOpen(true)
  }

  function handleApproveClick() {
    if (!selectedTransfer) return
    setApproveOpen(true)
  }

  async function confirmApprove() {
    if (!selectedTransfer || actionInProgress) return
    setActionInProgress(true)
    setActionMessage(null)
    try {
        const { updateDoc, increment, doc, getDoc, getDocs, query, collection, where } = await import(
          "firebase/firestore"
        )
        const { db } = await import("@/lib/firebase")
        const { loadActionFees, getActionFee, chargeFeeFromBalance, formatFeeAmount } = await import(
          "@/lib/action-fees"
        )
        const transfer = selectedTransfer
        let transferFee: {
          enabled: boolean
          amount: number
          currency: string
          chargeInCrypto: boolean
          cryptoToken: string
        } | null = null

        if (transfer.type === "fee") {
          // approving a fee record
          await updateDoc(doc(db, "transactions", transfer.id), {
            status: "completed",
            approvedAt: new Date(),
          })
          await updateDoc(doc(db, "accounts", transfer.accountId), {
            balance: increment(-transfer.amount),
          })
        } else {
          // Charge the configured transfer fee, if any (on top of the transfer amount)
          const feeMap = await loadActionFees()
          transferFee = getActionFee(feeMap, "transfer")
          if (transferFee) {
            const feeResult = await chargeFeeFromBalance({
              userId: transfer.userId,
              fee: transferFee,
              accountId: transfer.accountId,
              description: `Transfer fee for ${formatCurrency(transfer.amount)} ${transfer.transferType || "transfer"}`,
            })
            if (feeResult.error) {
              setActionMessage({ type: "error", text: feeResult.error })
              setApproveOpen(false)
              setActionInProgress(false)
              return
            }
          }

          // approve the withdrawal (deduct from sender)
          await updateDoc(doc(db, "transactions", transfer.id), {
            status: "completed",
            approvedAt: new Date(),
          })
          await updateDoc(doc(db, "accounts", transfer.accountId), {
            balance: increment(-transfer.amount),
          })

          // user-to-user: approve paired deposit + credit recipient
          if (transfer.transferType === "user-to-user") {
            const txRef = doc(db, "transactions", transfer.id)
            const txSnap = await getDoc(txRef)
            const txData = txSnap.data()

            if (txData?.toUserId && txData?.toAccountId) {
              const depositDocs = await getDocs(
                query(
                  collection(db, "transactions"),
                  where("type", "==", "deposit"),
                  where("transferType", "==", "user-to-user"),
                  where("fromUserId", "==", transfer.userId),
                  where("fromAccountId", "==", transfer.accountId),
                  where("amount", "==", transfer.amount),
                  where("status", "==", "pending")
                )
              )
              depositDocs.forEach(async (depDoc: any) => {
                await updateDoc(depDoc.ref, {
                  status: "completed",
                  approvedAt: new Date(),
                })
              })

              await updateDoc(doc(db, "accounts", txData.toAccountId), {
                balance: increment(transfer.amount),
              })
            }
          }

          // international: approve the fee record if the withdrawal is approved
          if (transfer.transferType === "international") {
            const feeDocs = await getDocs(
              query(
                collection(db, "transactions"),
                where("type", "==", "fee"),
                where("transferType", "==", "international-fee"),
                where("userId", "==", transfer.userId),
                where("accountId", "==", transfer.accountId),
                where("amount", "==", 25),
                where("status", "==", "pending")
            )
          )
          feeDocs.forEach(async (feeDoc: any) => {
            await updateDoc(feeDoc.ref, {
              status: "completed",
              approvedAt: new Date(),
            })
          })
        }
      }

        setSelectedTransfer({
          ...transfer,
          status: "completed",
        })
        setActionMessage({ type: "success", text: "Transfer approved successfully." })

        if (transferFee) {
          const feeText = ` ${formatFeeAmount(transferFee)} transfer fee charged${transferFee.chargeInCrypto ? " in crypto" : ""}.`
          setActionMessage({ type: "success", text: `Transfer approved successfully.${feeText}` })
        }
        setApproveOpen(false)
        await refreshData()
      } catch (error) {
        console.error("Error approving transfer:", error)
        setActionMessage({ type: "error", text: "Failed to approve transfer. Please try again." })
      } finally {
        setActionInProgress(false)
      }
    }

  function handleFreezeClick() {
    if (!selectedTransfer) return
    setFreezeFee(String(selectedTransfer.freezeFee || ""))
    setInstructions(selectedTransfer.instructions || "")
    setFreezeOpen(true)
  }

  async function confirmFreeze() {
    if (!selectedTransfer || actionInProgress) return
    const fee = Number(freezeFee)
    if (isNaN(fee) || fee < 0) {
      setActionMessage({ type: "error", text: "Please enter a valid freeze fee." })
      return
    }
    setActionInProgress(true)
    setActionMessage(null)
    try {
          const { updateDoc, doc } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")
      const transfer = selectedTransfer

      await updateDoc(doc(db, "transactions", transfer.id), {
        status: "frozen",
        freezeFee: fee,
        instructions: instructions.trim() || "",
        frozenAt: new Date(),
      })

          setSelectedTransfer({
            ...transfer,
            status: "frozen",
            freezeFee: fee,
            instructions: instructions.trim() || "",
          })
          setActionMessage({ type: "success", text: "Transfer frozen successfully." })
      setFreezeOpen(false)
      await refreshData()
    } catch (error) {
      console.error("Error freezing transfer:", error)
      setActionMessage({ type: "error", text: "Failed to freeze transfer. Please try again." })
    } finally {
      setActionInProgress(false)
    }
  }

  async function refreshData() {
      try {
        const txSnap = await safeGetDocs("transactions")
        const txMap = new Map<string, any>()
        txSnap.forEach((doc: any) => {
          txMap.set(doc.id, { id: doc.id, ...doc.data() })
        })

        const updated = allTransfers.map((t) => {
          const fresh = txMap.get(t.id)
          if (!fresh) return t
          return {
            ...t,
            status: fresh.status || t.status,
            freezeFee: fresh.freezeFee !== undefined ? Number(fresh.freezeFee) : t.freezeFee,
            instructions: fresh.instructions || t.instructions,
          }
        })
        setAllTransfers(updated)

        const pending = updated.filter((t) => t.status === "pending")
        const frozen = updated.filter((t) => t.status === "frozen")
        setStats((prev) => ({
          ...prev,
          pendingCount: pending.length,
          frozenCount: frozen.length,
        }))
      } catch (error) {
        console.error("Error refreshing transfers:", error)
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
        <h1 className="text-2xl font-bold text-slate-100 md:text-3xl">Transfers</h1>
        <p className="mt-1 text-sm text-slate-400">
          Monitor and manage all bank transfers including user-to-user and international transfers.
        </p>
      </div>

      {actionMessage && (
        <div
          className={`rounded-lg border p-3 text-sm ${
            actionMessage.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/40 bg-red-500/10 text-red-300"
          }`}
        >
          {actionMessage.text}
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-amber-400" /> Total Transfers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.totalCount}</div>
            <p className="text-xs text-slate-500 mt-1">
              {stats.completedCount} completed · {stats.pendingCount} pending
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-400" /> Pending Oversight
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.pendingCount}</div>
            <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className="bg-amber-500 transition-all"
                              style={{
                                width: `${stats.totalCount > 0 ? Math.round((stats.pendingCount / stats.totalCount) * 100) : 0}%`,
                              }}
                            />
            </div>
            <p className="text-xs text-slate-500 mt-1">{stats.frozenCount} frozen</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <PieChart className="h-4 w-4 text-amber-400" /> Type Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">
              {stats.userToUserCount + stats.internationalCount}
            </div>
            <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className="bg-amber-500 transition-all"
                style={{
                  width: `${
                    stats.userToUserCount + stats.internationalCount > 0
                      ? (stats.userToUserCount / (stats.userToUserCount + stats.internationalCount)) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {stats.userToUserCount} user-to-user · {stats.internationalCount} international
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-amber-400" /> Total Volume
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">
              {formatCurrency(stats.totalVolume)}
            </div>
            <p className="text-xs text-slate-500 mt-1">across all transfers</p>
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
              placeholder="Search by email, recipient, account, or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-900/80 border-slate-700/70 pl-9 text-slate-200 placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { value: "all", label: "All Types" },
              { value: "user-to-user", label: "User-to-User" },
              { value: "international", label: "International" },
            ].map((tab) => (
              <Button
                key={tab.value}
                variant="ghost"
                size="sm"
                onClick={() => setTypeFilter(tab.value)}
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
              { value: "completed", label: "Completed" },
              { value: "frozen", label: "Frozen" },
            ].map((tab) => (
              <Button
                key={tab.value}
                variant="ghost"
                size="sm"
                onClick={() => setStatusFilter(tab.value)}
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

      {/* Count summary */}
      <div className="text-sm text-slate-500">
        Showing {paginatedTransfers.length} of {filteredTransfers.length} transfers
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {paginatedTransfers.length === 0 ? (
          <div className="rounded-lg border border-slate-700/50 bg-slate-800/50 p-8 text-center text-sm text-slate-500">
            No transfers found.
          </div>
        ) : (
          paginatedTransfers.map((transfer) => {
            const TypeIcon = getTransferTypeIcon(transfer.transferType)
            return (
              <div
                key={transfer.id}
                onClick={() => openDetail(transfer)}
                className="cursor-pointer rounded-lg border border-slate-700/50 bg-gradient-to-br from-slate-800/90 to-slate-900/90 p-4 transition hover:border-amber-500/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/10">
                      <TypeIcon className="h-5 w-5 text-amber-400" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-100 text-sm">
                        {transfer.transferType === "user-to-user"
                          ? `Transfer to ${transfer.toAccountNumber || "User"}`
                          : transfer.transferType === "international"
                            ? transfer.recipientName || "International Transfer"
                            : "International Transfer Fee"}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {getStatusBadge(transfer.status)}
                        <Badge
                          variant="secondary"
                          className="bg-slate-700/50 text-slate-300 border-slate-600/50"
                        >
                          {getTransferTypeLabel(transfer.transferType)}
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-100">
                      {transfer.type === "fee" ? "−" : ""}
                      {formatCurrency(transfer.amount)}
                    </p>
                    <p className="text-xs text-slate-500">{formatDate(transfer.date)}</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-700/50 pt-3 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                                      <Wallet className="h-3 w-3" /> {transfer.userName}
                  </span>
                  {transfer.transferType === "user-to-user" && transfer.toAccountNumber && (
                    <span className="inline-flex items-center gap-1">
                      <ArrowRight className="h-3 w-3" /> {transfer.toAccountNumber}
                    </span>
                  )}
                  {transfer.transferType === "international" && transfer.recipientBankName && (
                    <span className="inline-flex items-center gap-1">
                      <Landmark className="h-3 w-3" /> {transfer.recipientBankName}
                    </span>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Desktop table */}
      <Card className="hidden md:block bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-slate-700/50 hover:bg-transparent">
                <TableHead className="text-slate-400">Type</TableHead>
                <TableHead className="text-slate-400">Description</TableHead>
                <TableHead className="text-slate-400">Status</TableHead>
                <TableHead className="text-slate-400">User</TableHead>
                <TableHead className="text-slate-400 text-right">Amount</TableHead>
                <TableHead className="text-slate-400">Date</TableHead>
                <TableHead className="text-slate-400 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedTransfers.length === 0 ? (
                <TableRow className="border-slate-700/50 hover:bg-transparent">
                  <TableCell colSpan={7} className="py-8 text-center text-slate-500">
                    No transfers found.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedTransfers.map((transfer) => {
                  const TypeIcon = getTransferTypeIcon(transfer.transferType)
                  return (
                    <TableRow key={transfer.id} className="border-slate-700/50 hover:bg-slate-800/40">
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/10">
                            <TypeIcon className="h-4 w-4 text-amber-400" />
                          </div>
                          <span className="text-xs text-slate-300">
                            {getTransferTypeLabel(transfer.transferType)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm text-slate-200 line-clamp-1 max-w-[200px]">
                          {transfer.description}
                        </p>
                      </TableCell>
                      <TableCell>{getStatusBadge(transfer.status)}</TableCell>
                      <TableCell className="max-w-[160px]">
                        <p className="text-sm text-slate-300 line-clamp-1">{transfer.userName}</p>
                        <p className="text-xs text-slate-500 line-clamp-1">{transfer.userEmail}</p>
                        {transfer.recipientName && (
                          <p className="text-xs text-slate-500 line-clamp-1">
                            → {transfer.recipientName}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <p className="font-semibold text-slate-100">
                          {transfer.type === "fee" ? "−" : ""}
                          {formatCurrency(transfer.amount)}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm text-slate-400">
                        {formatDate(transfer.date)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openDetail(transfer)}
                          title="View details"
                          className="text-slate-400 hover:text-amber-300"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pagination */}
      {filteredTransfers.length > 0 && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Page {safePage} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
              disabled={safePage <= 1}
              className="border-slate-700 text-slate-400 hover:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
              disabled={safePage >= totalPages}
              className="border-slate-700 text-slate-400 hover:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Detail dialog */}
      <AppModal
        open={detailOpen}
        onOpenChange={setDetailOpen}
        size="md"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2 text-lg font-semibold">
            <Receipt className="h-5 w-5 text-amber-400" /> Transfer Details
          </span>
        }
        description={
          <span className="text-slate-400">{selectedTransfer?.id || "Transfer record"}</span>
        }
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
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-red-500/40 bg-red-500/10 text-red-300"
              }`}
            >
              {actionMessage.text}
            </div>
          )}

          {selectedTransfer && (
            <div className="space-y-4">
              {/* Transfer Info */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Transfer Info
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Transfer Type</p>
                    <p className="mt-0.5 flex items-center gap-1 text-slate-300">
                      {getTransferTypeLabel(selectedTransfer.transferType)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Record Type</p>
                    <p className="mt-0.5 text-slate-300 capitalize">{selectedTransfer.type}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Amount</p>
                    <p className="mt-0.5 font-semibold text-slate-100">
                      {formatCurrency(selectedTransfer.amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Status</p>
                    <div className="mt-0.5">{getStatusBadge(selectedTransfer.status)}</div>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Date</p>
                    <p className="mt-0.5 text-slate-300">{formatDate(selectedTransfer.date)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Description</p>
                    <p className="mt-0.5 text-slate-300">{selectedTransfer.description || "—"}</p>
                  </div>
                </div>
              </div>

              {/* Sender */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Sender
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                                  <p className="text-xs text-slate-500">Name</p>
                                  <p className="mt-0.5 text-slate-300 line-clamp-1">{selectedTransfer.userName}</p>
                                  <p className="text-xs text-slate-500 line-clamp-1">{selectedTransfer.userEmail}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-500">Account</p>
                                  <p className="mt-0.5 text-slate-300 line-clamp-1">{selectedTransfer.accountNumber}</p>
                                </div>
                              </div>
                            </div>

              {/* Recipient */}
              {(selectedTransfer.toAccountNumber ||
                selectedTransfer.recipientName ||
                selectedTransfer.recipientBankName ||
                selectedTransfer.swiftCode) && (
                <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                    Recipient
                  </h3>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {selectedTransfer.toAccountNumber && (
                      <>
                        <div>
                          <p className="text-xs text-slate-500">Account Number</p>
                          <p className="mt-0.5 text-slate-300">{selectedTransfer.toAccountNumber}</p>
                        </div>
                        {selectedTransfer.toUserId && (
                          <div>
                            <p className="text-xs text-slate-500">User ID</p>
                            <p className="mt-0.5 text-slate-300 line-clamp-1">
                              {selectedTransfer.toUserId}
                            </p>
                          </div>
                        )}
                      </>
                    )}
                    {selectedTransfer.recipientName && (
                      <div>
                        <p className="text-xs text-slate-500">Name</p>
                        <p className="mt-0.5 text-slate-300">{selectedTransfer.recipientName}</p>
                      </div>
                    )}
                    {selectedTransfer.recipientBankName && (
                      <div>
                        <p className="text-xs text-slate-500">Bank</p>
                        <p className="mt-0.5 text-slate-300">{selectedTransfer.recipientBankName}</p>
                      </div>
                    )}
                    {selectedTransfer.swiftCode && (
                      <div>
                        <p className="text-xs text-slate-500">SWIFT Code</p>
                        <p className="mt-0.5 text-slate-300">{selectedTransfer.swiftCode}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Freeze info */}
              {selectedTransfer.status === "frozen" && (
                <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-4">
                  <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-300">
                    <Snowflake className="h-3.5 w-3.5" /> Freeze Details
                  </h3>
                  <div className="grid grid-cols-1 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-slate-500">Freeze Fee</p>
                      <p className="mt-0.5 text-slate-200">
                        {selectedTransfer.freezeFee !== undefined
                          ? formatCurrency(selectedTransfer.freezeFee)
                          : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Instructions</p>
                      <p className="mt-0.5 whitespace-pre-wrap text-slate-200">
                        {selectedTransfer.instructions || "—"}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Actions */}
              {selectedTransfer.status === "pending" && (
                <div className="flex gap-2">
                  <Button
                    onClick={handleApproveClick}
                    disabled={actionInProgress}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    <Check className="mr-2 h-4 w-4" />
                    {actionInProgress ? "Processing..." : "Approve"}
                  </Button>
                  <Button
                    onClick={handleFreezeClick}
                    disabled={actionInProgress}
                    variant="outline"
                    className="flex-1 border-sky-500/40 text-sky-300 hover:bg-sky-500/10 hover:text-sky-200"
                  >
                    <Snowflake className="mr-2 h-4 w-4" />
                    Freeze
                  </Button>
                </div>
              )}

              {selectedTransfer.status === "frozen" && (
                <div className="flex gap-2">
                  <Button
                    onClick={handleApproveClick}
                    disabled={actionInProgress}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    <Check className="mr-2 h-4 w-4" /> Approve Despite Freeze
                  </Button>
                  <Button
                    onClick={handleFreezeClick}
                    disabled={actionInProgress}
                    variant="outline"
                    className="flex-1 border-sky-500/40 text-sky-300 hover:bg-sky-500/10 hover:text-sky-200"
                  >
                    <Snowflake className="mr-2 h-4 w-4" /> Edit Freeze
                  </Button>
                </div>
              )}
            </div>
          )}
      </AppModal>

      {/* Approve confirm dialog */}
      <AppModal
        open={approveOpen}
        onOpenChange={setApproveOpen}
        size="sm"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2 text-lg font-semibold">
            <Check className="h-5 w-5 text-emerald-400" /> Approve Transfer
          </span>
        }
        description={
          <span className="text-slate-400">
            {selectedTransfer?.transferType === "user-to-user"
              ? "This will complete the transfer and move the funds between the two users."
              : selectedTransfer?.transferType === "international"
                ? "This will complete the international transfer and deduct the amount from the sender's account."
                : "This will complete the fee record and deduct the amount from the sender's account."}
          </span>
        }
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setApproveOpen(false)}
              disabled={actionInProgress}
              className="text-slate-400 hover:text-slate-200"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmApprove}
              disabled={actionInProgress}
              className="bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              {actionInProgress ? (
                <>
                  <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-transparent" />
                  Processing...
                </>
              ) : (
                <>
                  <Check className="mr-2 h-4 w-4" /> Confirm Approve
                </>
              )}
            </Button>
          </>
        }
      >
          {selectedTransfer && (
            <div className="space-y-3 rounded-lg border border-slate-700/50 bg-slate-800/40 p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Amount</span>
                <span className="font-semibold text-slate-100">
                  {formatCurrency(selectedTransfer.amount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Type</span>
                <span className="text-slate-300">
                  {getTransferTypeLabel(selectedTransfer.transferType)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">User</span>
                <span className="text-slate-300 line-clamp-1">{selectedTransfer.userName}</span>
              </div>
            </div>
          )}
      </AppModal>

      {/* Freeze dialog */}
      <AppModal
        open={freezeOpen}
        onOpenChange={setFreezeOpen}
        size="sm"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2 text-lg font-semibold">
            <Snowflake className="h-5 w-5 text-sky-400" /> Freeze Transfer
          </span>
        }
        description={
          <span className="text-slate-400">
            Freeze this transfer and require the user to pay a fee to unfreeze it.
          </span>
        }
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setFreezeOpen(false)}
              disabled={actionInProgress}
              className="text-slate-400 hover:text-slate-200"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmFreeze}
              disabled={actionInProgress}
              className="bg-sky-600 hover:bg-sky-500 text-white"
            >
              {actionInProgress ? (
                <>
                  <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-transparent" />
                  Processing...
                </>
              ) : (
                <>
                  <Snowflake className="mr-2 h-4 w-4" /> Freeze Transfer
                </>
              )}
            </Button>
          </>
        }
      >
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm text-slate-300">
                Freeze Fee <span className="text-slate-500">(required)</span>
              </label>
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="e.g. 25"
                value={freezeFee}
                onChange={(e) => setFreezeFee(e.target.value)}
                className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm text-slate-300">Instructions</label>
              <textarea
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Explain why this transfer is being frozen..."
                rows={4}
                className="w-full rounded-md border border-slate-700/70 bg-slate-900/80 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              />
            </div>
          </div>
      </AppModal>
    </div>
  )
}
