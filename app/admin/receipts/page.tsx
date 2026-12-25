"use client"

import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ReceiptModal, buildReceiptFromTransaction } from "@/components/receipts/receipt-shell"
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
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Eye,
  FileText,
  Plus,
  Search,
  TrendingUp,
  Users as UsersIcon,
} from "lucide-react"
import { safeGetDocs } from "@/lib/safe-doc"
import { formatCurrency, formatDate, normalizeDate } from "@/lib/admin-helpers"
import { getUserDisplayName, getFallbackDisplayName } from "@/lib/user-utils"

const ITEMS_PER_PAGE = 10

interface ReceiptRecord {
  id: string
  userId: string
  userName: string
  userEmail: string
  accountId: string
  accountNumber: string
  type: string
  amount: number
  description: string
  status: string
  reference: string
  category: string
  senderName?: string
  senderAccount?: string
  recipientName?: string
  recipientAccount?: string
  currency?: string
  fundedByAdmin?: boolean
  fee?: number
  createdAt: Date | null
}

interface AppUser {
  id: string
  name: string
  email: string
}

export default function AdminReceiptsPage() {
  const [allReceipts, setAllReceipts] = useState<ReceiptRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [currentPage, setCurrentPage] = useState(1)

  // Detail dialog
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptRecord | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const [stats, setStats] = useState({
    total: 0,
    totalVolume: 0,
    transferCount: 0,
    depositCount: 0,
    paymentCount: 0,
  })

  useEffect(() => {
    let active = true
    async function fetchData() {
      setLoading(true)
      try {
        const [usersSnap, transactionsSnap] = await Promise.all([
          safeGetDocs("users"),
          safeGetDocs("transactions"),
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

        const receiptList: ReceiptRecord[] = []
        let transferCount = 0
        let depositCount = 0
        let paymentCount = 0
        let totalVolume = 0

        transactionsSnap.forEach((doc: any) => {
          const data = doc.data()
          const type = data?.type || "transfer"
          const user =
            usersMap.get(data?.userId || "") ||
            { name: getFallbackDisplayName({ userId: data?.userId, email: data?.userEmail }), email: "" }

          if (type === "transfer") transferCount++
          else if (type === "deposit") depositCount++
          else if (type === "payment") paymentCount++
          totalVolume += data?.amount || 0

          receiptList.push({
            id: doc.id,
            userId: data?.userId || "",
            userName: user.name,
            userEmail: user.email,
            accountId: data?.accountId || "",
            accountNumber: data?.accountNumber || data?.recipientAccount || "",
            type,
            amount: data?.amount || 0,
            description: data?.description || data?.memo || "",
            status: data?.status || "completed",
            reference: data?.reference || data?.transactionId || doc.id.slice(0, 12),
            category: data?.category || data?.type || "general",
            senderName: data?.senderName || data?.fromName || "",
            senderAccount:
              data?.senderAccountNumber ||
              data?.senderAccount ||
              data?.fromAccountNumber ||
              data?.fromAccount ||
              "",
            recipientName: data?.recipientName || data?.toName || "",
            recipientAccount: data?.recipientAccount || data?.toAccount || "",
            currency: data?.currency || "USD",
            fundedByAdmin: Boolean(data?.fundedByAdmin || data?.adminFunding),
            fee: data?.fee || 0,
            createdAt: normalizeDate(data?.createdAt || data?.date || data?.timestamp),
          })
        })

        if (!active) return

        setStats({
          total: receiptList.length,
          totalVolume,
          transferCount,
          depositCount,
          paymentCount,
        })

        receiptList.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
        setAllReceipts(receiptList)
      } catch (error) {
        console.error("Error fetching receipts:", error)
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchData()
    return () => {
      active = false
    }
  }, [])

  const filteredReceipts = useMemo(() => {
    let result = allReceipts
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (r) =>
          r.userName.toLowerCase().includes(q) ||
          r.userEmail.toLowerCase().includes(q) ||
          r.type.toLowerCase().includes(q) ||
          r.status.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.reference.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q)
      )
    }
    return result
  }, [allReceipts, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredReceipts.length / ITEMS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedReceipts = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE
    return filteredReceipts.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredReceipts, safePage])

  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery])

  function openDetail(receipt: ReceiptRecord) {
    setSelectedReceipt(receipt)
    setDetailOpen(true)
  }

  const receiptProps = useMemo(() => {
    if (!selectedReceipt) {
      return { amount: 0, showActions: false } as const
    }
    const base = buildReceiptFromTransaction({
      id: selectedReceipt.id,
      type: selectedReceipt.type,
      amount: selectedReceipt.amount,
      currency: selectedReceipt.currency || "USD",
      description: selectedReceipt.description,
      status: selectedReceipt.status,
      date: selectedReceipt.createdAt,
      userName: selectedReceipt.userName,
      senderName: selectedReceipt.senderName,
      senderAccountNumber: selectedReceipt.senderAccount,
      accountNumber: selectedReceipt.accountNumber,
      recipientName: selectedReceipt.recipientName,
      recipientAccount: selectedReceipt.recipientAccount,
      reference: selectedReceipt.reference,
      adminFunding: selectedReceipt.fundedByAdmin,
      fundedByAdmin: selectedReceipt.fundedByAdmin,
    })

    const details = [...(base.details || [])]
    if (selectedReceipt.fee && selectedReceipt.fee > 0) {
      details.push({ label: "Fee", value: formatCurrency(selectedReceipt.fee), mono: true })
    }

    return { ...base, details }
  }, [selectedReceipt])

  function getTypeBadge(type: string) {
    const t = type.toLowerCase()
    if (t === "deposit")
      return (
        <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
          <Plus className="mr-1 h-3 w-3" /> Deposit
        </Badge>
      )
    if (t === "withdrawal")
      return (
        <Badge className="bg-red-500/20 text-red-300 border-red-500/40">
          <ArrowLeftRight className="mr-1 h-3 w-3" /> Withdrawal
        </Badge>
      )
    if (t === "transfer")
      return (
        <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40">
          <ArrowLeftRight className="mr-1 h-3 w-3" /> Transfer
        </Badge>
      )
    if (t === "payment")
      return (
        <Badge className="bg-sky-500/20 text-sky-300 border-sky-500/40">
          <CreditCard className="mr-1 h-3 w-3" /> Payment
        </Badge>
      )
    return <Badge variant="secondary">{type}</Badge>
  }

  function getStatusBadge(status: string) {
    const s = status.toLowerCase()
    if (s === "completed")
      return (
        <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
          <Check className="mr-1 h-3 w-3" /> Completed
        </Badge>
      )
    if (s === "pending")
      return (
        <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40">
          Pending
        </Badge>
      )
    if (s === "failed")
      return (
        <Badge className="bg-red-500/20 text-red-300 border-red-500/40">
          <AlertCircle className="mr-1 h-3 w-3" /> Failed
        </Badge>
      )
    return <Badge variant="secondary">{status}</Badge>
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
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 md:text-3xl">Receipts</h1>
          <p className="mt-1 text-sm text-slate-400">
            View all transaction receipts across the platform. Each receipt shows a complete record
            of a financial transaction.
          </p>
        </div>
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
              <FileText className="h-4 w-4 text-amber-400" /> Total Receipts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.total}</div>
            <p className="text-xs text-slate-500 mt-1">all transactions</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-400" /> Total Volume
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-emerald-400">
              {formatCurrency(stats.totalVolume)}
            </div>
            <p className="text-xs text-slate-500 mt-1">all transactions</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 text-amber-400" /> Transfers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.transferCount}</div>
            <p className="text-xs text-slate-500 mt-1">transfers</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-sky-400" /> Deposits & Payments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">
              {stats.depositCount + stats.paymentCount}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {stats.depositCount} deposits + {stats.paymentCount} payments
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input
              type="text"
              placeholder="Search by user, type, status, reference, description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-900/80 border-slate-700/70 pl-9 text-slate-200 placeholder:text-slate-500"
            />
          </div>
        </CardContent>
      </Card>

      {/* Count */}
      <p className="text-sm text-slate-400">
        Showing {filteredReceipts.length} receipt{filteredReceipts.length !== 1 ? "s" : ""}
        {filteredReceipts.length !== allReceipts.length && ` (filtered from ${allReceipts.length})`}
      </p>

      {/* Mobile Card List */}
      <div className="md:hidden flex flex-col gap-3">
        {paginatedReceipts.map((receipt) => (
          <Card
            key={receipt.id}
            className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50 cursor-pointer"
          >
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-100">{receipt.userName}</span>
                    {getTypeBadge(receipt.type)}
                  </div>
                  <p className="text-xs text-slate-500">
                    Ref: {receipt.reference} &middot; {receipt.userEmail}
                  </p>
                  <p className="text-lg font-bold mt-1 text-slate-100">
                    {formatCurrency(receipt.amount)}
                  </p>
                  <div className="flex items-center gap-2 flex-wrap mt-1">
                    {getStatusBadge(receipt.status)}
                    <span className="text-xs text-slate-500">
                      {receipt.createdAt ? formatDate(receipt.createdAt) : "—"}
                    </span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => openDetail(receipt)}
                  className="text-sky-400 hover:text-sky-300"
                >
                  <Eye className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {paginatedReceipts.length === 0 && (
          <div className="py-8 text-center text-sm text-slate-500">No receipts found.</div>
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <Table className="w-full border-slate-700/50">
          <TableHeader>
            <TableRow className="border-slate-700/50">
              <TableHead className="text-slate-400 text-xs">Receipt ID</TableHead>
              <TableHead className="text-slate-400 text-xs">User</TableHead>
              <TableHead className="text-slate-400 text-xs">Type</TableHead>
              <TableHead className="text-slate-400 text-xs text-right">Amount</TableHead>
              <TableHead className="text-slate-400 text-xs">Description</TableHead>
              <TableHead className="text-slate-400 text-xs">Status</TableHead>
              <TableHead className="text-slate-400 text-xs">Date</TableHead>
              <TableHead className="text-slate-400 text-xs text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedReceipts.map((receipt) => (
              <TableRow key={receipt.id} className="border-slate-700/50 hover:bg-slate-800/40">
                <TableCell className="text-xs text-slate-400 font-mono">
                  {receipt.reference}
                </TableCell>
                <TableCell className="text-sm font-medium text-slate-200">
                  {receipt.userName}
                  <span className="block text-xs text-slate-500">{receipt.userEmail}</span>
                </TableCell>
                <TableCell>{getTypeBadge(receipt.type)}</TableCell>
                <TableCell
                  className={`text-right text-sm font-mono ${
                    receipt.type === "deposit" ? "text-emerald-400" : "text-slate-200"
                  }`}
                >
                  {formatCurrency(receipt.amount)}
                </TableCell>
                <TableCell className="max-w-[160px] truncate text-xs text-slate-400">
                  {receipt.description || "—"}
                </TableCell>
                <TableCell>{getStatusBadge(receipt.status)}</TableCell>
                <TableCell className="text-xs text-slate-400">
                  {receipt.createdAt ? formatDate(receipt.createdAt) : "—"}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openDetail(receipt)}
                    title="View receipt"
                    className="text-slate-400 hover:text-amber-300"
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {paginatedReceipts.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-sm text-slate-500">
                  No receipts found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {filteredReceipts.length > ITEMS_PER_PAGE && (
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

      {/* Receipt Detail Dialog — rendered through the shared receipt builder */}
      <ReceiptModal open={detailOpen} onOpenChange={setDetailOpen} {...receiptProps} />
    </div>
  )
}
