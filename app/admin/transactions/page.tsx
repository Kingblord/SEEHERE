"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AppModal } from "@/components/ui/app-shell"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"
import { safeGetDocs } from "@/lib/safe-doc"
import { formatCurrency, formatDate, normalizeDate } from "@/lib/admin-helpers"
import { getUserDisplayName, getFallbackDisplayName } from "@/lib/user-utils"
import {
  TrendingUp,
  DollarSign,
  PieChart,
  Search,
  Eye,
  Users,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Activity,
  CreditCard,
} from "lucide-react"

const ITEMS_PER_PAGE = 10

interface TransactionRecord {
  id: string
  userId: string
  type: string
  amount: number
  currency: string
  description: string
  date: Date | null
  status: string
  fromAccountId: string
  toAccountId: string
  userEmail?: string
  userName?: string
  fromAccountNumber?: string
  toAccountNumber?: string
}

export default function AdminTransactionsPage() {
  const [allTransactions, setAllTransactions] = useState<TransactionRecord[]>([])
  const [displayedTransactions, setDisplayedTransactions] = useState<TransactionRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState<"all" | "deposit" | "withdrawal" | "transfer" | "payment">("all")
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "completed" | "frozen">("all")
  const [currentPage, setCurrentPage] = useState(1)

  // Stats
  const [totalCount, setTotalCount] = useState(0)
  const [totalVolume, setTotalVolume] = useState(0)
  const [pendingCount, setPendingCount] = useState(0)
  const [frozenCount, setFrozenCount] = useState(0)
  const [depositCount, setDepositCount] = useState(0)
  const [withdrawalCount, setWithdrawalCount] = useState(0)
  const [transferCount, setTransferCount] = useState(0)
  const [paymentCount, setPaymentCount] = useState(0)
  const [largestTransaction, setLargestTransaction] = useState(0)

  // Detail dialog
  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null)
  const [detailDialogOpen, setDetailDialogOpen] = useState(false)

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch users for name/email lookup
        const usersSnapshot = await safeGetDocs("users")
                const userMap: Record<string, { name: string; email: string }> = {}
        usersSnapshot.forEach((doc) => {
          const data = doc.data()
                  userMap[doc.id] = {
                    name: getUserDisplayName(data),
                    email: data?.email || "unknown",
                  }
                })

                // Fetch accounts for account number lookup
                const accountsSnapshot = await safeGetDocs("accounts")
                const accountMap: Record<string, string> = {}
                accountsSnapshot.forEach((doc) => {
                  const data = doc.data()
                  accountMap[doc.id] = data?.accountNumber || doc.id.slice(-6)
                })

                const txsSnapshot = await safeGetDocs("transactions")
                const txList: TransactionRecord[] = []
                let vol = 0
                let pend = 0
                let frozen = 0
                let depCount = 0
                let wdCount = 0
                let trCount = 0
                let payCount = 0
                let largest = 0

                txsSnapshot.forEach((doc) => {
                  const data = doc.data()
                  const txType = data?.type || "transfer"
                  const amt = Math.abs(data?.amount || 0)
                  const txStatus = data?.status || "completed"
                  const userInfo = userMap[data?.userId || ""]
                  const fromAcctNum = accountMap[data?.fromAccountId || ""]
                  const toAcctNum = accountMap[data?.toAccountId || ""]

                  vol += amt
                  if (txStatus === "pending") pend++
                  if (txStatus === "frozen") frozen++
                  if (txType === "deposit") depCount++
                  else if (txType === "withdrawal") wdCount++
                  else if (txType === "transfer") trCount++
                  else if (txType === "payment") payCount++
                  if (amt > largest) largest = amt

                  txList.push({
                    id: doc.id,
                    userId: data?.userId || "",
                    type: txType,
                    amount: amt,
                    currency: data?.currency || "USD",
                    description: data?.description || "",
                    date: normalizeDate(data?.date),
                    status: txStatus,
                    fromAccountId: data?.fromAccountId || "",
                    toAccountId: data?.toAccountId || "",
                    userEmail: userInfo?.email || "unknown",
                    userName:
                      userInfo?.name ||
                      getFallbackDisplayName({ userId: data?.userId, email: data?.userEmail }),
                    fromAccountNumber: fromAcctNum || data?.fromAccountId?.slice(-6) || "—",
                    toAccountNumber: toAcctNum || data?.toAccountId?.slice(-6) || "—",
                  })
                })

        // Sort newest first
        txList.sort((a, b) => {
          const aTime = a.date?.getTime() ?? 0
          const bTime = b.date?.getTime() ?? 0
          return bTime - aTime
        })

        setAllTransactions(txList)
        setTotalCount(txList.length)
        setTotalVolume(vol)
        setPendingCount(pend)
        setFrozenCount(frozen)
        setDepositCount(depCount)
        setWithdrawalCount(wdCount)
        setTransferCount(trCount)
        setPaymentCount(payCount)
        setLargestTransaction(largest)
        setCurrentPage(1)
      } catch (error) {
        console.error("Error fetching transactions:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  // Apply search and filters
  useEffect(() => {
    let filtered = [...allTransactions]

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      filtered = filtered.filter(
              (tx) =>
                tx.description.toLowerCase().includes(q) ||
                (tx.userName ?? tx.userEmail ?? "").toLowerCase().includes(q) ||
                (tx.fromAccountNumber ?? "").toLowerCase().includes(q) ||
                (tx.toAccountNumber ?? "").toLowerCase().includes(q),
            )
    }

    if (typeFilter !== "all") {
      filtered = filtered.filter((tx) => tx.type === typeFilter)
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter((tx) => tx.status === statusFilter)
    }

    setDisplayedTransactions(filtered)
    setCurrentPage(1)
  }, [searchQuery, typeFilter, statusFilter, allTransactions])

  const totalPages = Math.max(1, Math.ceil(displayedTransactions.length / ITEMS_PER_PAGE))
  const paginatedTransactions = displayedTransactions.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  )

  // Helpers
  function getTypeIcon(type: string) {
    switch (type) {
      case "deposit": return <ArrowDownLeft className="h-4 w-4 text-green-400" />
      case "withdrawal": return <ArrowUpRight className="h-4 w-4 text-red-400" />
      case "transfer": return <Activity className="h-4 w-4 text-blue-400" />
      case "payment": return <CreditCard className="h-4 w-4 text-purple-400" />
      default: return <DollarSign className="h-4 w-4 text-slate-400" />
    }
  }

  function getStatusBadge(status: string, className = "") {
      const base = "inline-flex items-center rounded-full border px-2.5 py-0.5 font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 text-[10px]"
      switch (status) {
        case "pending":
          return <span className={`${base} text-amber-400 border-amber-500/50 bg-amber-500/10 ${className}`}>Pending</span>
        case "completed":
          return <span className={`${base} text-green-400 border-green-500/50 bg-green-500/10 ${className}`}>Completed</span>
        case "frozen":
          return <span className={`${base} text-sky-400 border-sky-500/50 bg-sky-500/10 ${className}`}>Frozen</span>
        default:
          return <span className={`${base} ${className}`}>{status.charAt(0).toUpperCase() + status.slice(1)}</span>
      }
    }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-amber-500 border-t-transparent"></div>
          <p className="text-white font-medium">Loading transactions...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-in-scale">
      {/* Page Header */}
      <div className="animate-slide-in-up">
        <h1 className="text-3xl font-bold tracking-tight text-white md:text-4xl">Transactions</h1>
        <p className="text-slate-400 text-base md:text-lg">
          View, search, and manage all financial transactions across the system
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 animate-slide-in-up">
        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Total Transactions</CardTitle>
            <div className="p-2 bg-gradient-to-r from-green-500/20 to-emerald-500/20 rounded-lg">
              <TrendingUp className="h-5 w-5 text-green-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-white mb-1">{totalCount.toLocaleString()}</div>
            <p className="text-xs text-slate-400 flex items-center">
              <Clock className="h-3 w-3 mr-1 text-amber-400" />
              {pendingCount} pending &middot; {frozenCount} frozen
            </p>
          </CardContent>
        </Card>

        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Total Volume</CardTitle>
            <div className="p-2 bg-gradient-to-r from-amber-500/20 to-yellow-500/20 rounded-lg">
              <DollarSign className="h-5 w-5 text-amber-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-white mb-1">
              {formatCurrency(totalVolume)}
            </div>
            <p className="text-xs text-slate-400 flex items-center">
              <DollarSign className="h-3 w-3 mr-1 text-amber-400" />
              Avg {totalCount > 0 ? formatCurrency(totalVolume / totalCount) : "$0"} per transaction
            </p>
          </CardContent>
        </Card>

        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Pending Queue</CardTitle>
            <div className="p-2 bg-gradient-to-r from-amber-500/20 to-orange-500/20 rounded-lg">
              <Clock className="h-5 w-5 text-amber-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2 mb-1">
              <span className="text-2xl md:text-3xl font-bold text-white">{pendingCount}</span>
              <span className="text-xs text-slate-400">pending</span>
              <span className="text-slate-600">|</span>
              <span className="text-lg font-bold text-white">{frozenCount}</span>
              <span className="text-xs text-slate-400">frozen</span>
            </div>
            {totalCount > 0 && (
              <div className="w-full h-1.5 rounded-full bg-slate-700 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-red-500 rounded-full"
                  style={{ width: `${((pendingCount + frozenCount) / totalCount) * 100}%` }}
                />
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Type Breakdown</CardTitle>
            <div className="p-2 bg-gradient-to-r from-purple-500/20 to-pink-500/20 rounded-lg">
              <PieChart className="h-5 w-5 text-purple-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-green-500" />
                {depositCount} deposits
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                {withdrawalCount} withdrawals
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                {transferCount} transfers
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-purple-500" />
                {paymentCount} payments
              </span>
            </div>
            {totalCount > 0 && (
              <div className="w-full h-1.5 rounded-full bg-slate-700 overflow-hidden flex">
                {(() => {
                  const d = (depositCount / totalCount) * 100
                  const w = (withdrawalCount / totalCount) * 100
                  const t = (transferCount / totalCount) * 100
                  const p = (paymentCount / totalCount) * 100
                  return (
                    <>
                      {d > 0 && <div className="h-full bg-green-500" style={{ width: `${d}%` }} />}
                      {w > 0 && <div className="h-full bg-red-500" style={{ width: `${w}%` }} />}
                      {t > 0 && <div className="h-full bg-blue-500" style={{ width: `${t}%` }} />}
                      {p > 0 && <div className="h-full bg-purple-500" style={{ width: `${p}%` }} />}
                    </>
                  )
                })()}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Search and Filter Bar */}
      <div className="animate-slide-in-up">
        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardContent>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              <div className="relative w-full sm:w-auto sm:min-w-[240px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search by description, ID, or user..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-800/60 border-slate-600 pl-9 text-white placeholder:text-slate-500"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { value: "all", label: "All" },
                  { value: "deposit", label: "Deposits" },
                  { value: "withdrawal", label: "Withdrawals" },
                  { value: "transfer", label: "Transfers" },
                  { value: "payment", label: "Payments" },
                ].map((tab) => (
                  <Button
                    key={tab.value}
                    variant={typeFilter === tab.value ? "default" : "ghost"}
                    size="sm"
                    className={
                      typeFilter === tab.value
                        ? "bg-amber-500 text-black"
                        : "text-slate-400 hover:text-white hover:bg-slate-800"
                    }
                    onClick={() => setTypeFilter(tab.value as "all" | "deposit" | "withdrawal" | "transfer" | "payment")}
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
                    variant={statusFilter === tab.value ? "default" : "ghost"}
                    size="sm"
                    className={
                      statusFilter === tab.value
                        ? "bg-amber-500 text-black"
                        : "text-slate-400 hover:text-white hover:bg-slate-800"
                    }
                    onClick={() => setStatusFilter(tab.value as "all" | "pending" | "completed" | "frozen")}
                  >
                    {tab.label}
                  </Button>
                ))}
              </div>

              <span className="hidden sm:inline text-xs text-slate-500 shrink-0">
                {displayedTransactions.length} transaction{displayedTransactions.length !== 1 ? "s" : ""}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-3 animate-slide-in-up">
        {paginatedTransactions.length === 0 ? (
          <div className="text-center py-10">
            <DollarSign className="mx-auto h-16 w-16 text-slate-600 opacity-50" />
            <p className="mt-4 text-slate-400 font-medium">No transactions found</p>
            <p className="text-sm text-slate-500">
              {searchQuery ? "Try a different search term or adjust filters" : "Transactions will appear once activity occurs"}
            </p>
          </div>
        ) : (
          paginatedTransactions.map((tx) => (
            <div
              key={tx.id}
              onClick={() => {
                setSelectedTx(tx)
                setDetailDialogOpen(true)
              }}
              className="rounded-lg bg-slate-800/40 border border-slate-700/50 p-4 transition-all hover:bg-slate-800/60 hover:border-amber-500/30 cursor-pointer"
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-center rounded-full p-1.5 bg-white/5">
                    {getTypeIcon(tx.type)}
                  </div>
                  <span className="font-medium text-white text-sm capitalize">{tx.type}</span>
                </div>
                <span className={`text-sm font-bold font-mono ${tx.type === "deposit" ? "text-green-400" : "text-amber-400"}`}>
                  {tx.type === "deposit" ? "+" : "-"}{formatCurrency(tx.amount)}
                </span>
              </div>
              <div className="text-xs text-slate-500 truncate mb-1.5">{tx.description}</div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  {getStatusBadge(tx.status, "text-[10px]")}
                </div>
                <span className="text-[10px] text-slate-500">
                  {tx.date ? formatDate(tx.date) : "N/A"}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block animate-slide-in-up">
        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-slate-700/50">
                  <TableHead className="text-slate-400 text-xs font-semibold">Type</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold">Description</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold text-right">Amount</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold">Status</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold">User</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold">Date</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedTransactions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-10 text-slate-500">
                      No transactions found
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedTransactions.map((tx) => (
                    <TableRow key={tx.id} className="border-slate-700/30 hover:bg-slate-800/40">
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <div className="flex items-center justify-center rounded-full p-1 bg-white/5">
                            {getTypeIcon(tx.type)}
                          </div>
                          <span className="text-xs text-white capitalize">{tx.type}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-300 max-w-[200px] truncate" title={tx.description}>
                        {tx.description}
                      </TableCell>
                      <TableCell className={`text-sm font-mono font-semibold text-right ${tx.type === "deposit" ? "text-green-400" : "text-amber-400"}`}>
                        {tx.type === "deposit" ? "+" : "-"}{formatCurrency(tx.amount)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {getStatusBadge(tx.status, "text-[11px]")}
                      </TableCell>
                      <TableCell className="text-xs text-slate-400 max-w-[140px] truncate" title={tx.userName || tx.userEmail}>
                        <Users className="h-3 w-3 mr-1 inline-block text-blue-400" />
                                              {tx.userName || tx.userEmail}
                      </TableCell>
                      <TableCell className="text-xs text-slate-400 whitespace-nowrap">
                        {tx.date ? formatDate(tx.date) : "N/A"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-slate-400 hover:text-white hover:bg-slate-800"
                          onClick={() => {
                            setSelectedTx(tx)
                            setDetailDialogOpen(true)
                          }}
                        >
                          <Eye className="h-4 w-4" />
                          <span className="sr-only">View transaction details</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 animate-fade-in-scale">
          <Button
            variant="outline"
            size="sm"
            className={`border-slate-600 text-slate-400 hover:bg-slate-800 ${currentPage <= 1 ? "opacity-40 pointer-events-none" : ""}`}
            onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
          >
            &larr; Prev
          </Button>
          <span className="text-xs text-slate-400">Page {currentPage} of {totalPages}</span>
          <Button
            variant="outline"
            size="sm"
            className={`border-slate-600 text-slate-400 hover:bg-slate-800 ${currentPage >= totalPages ? "opacity-40 pointer-events-none" : ""}`}
            onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
          >
            Next &rarr;
          </Button>
        </div>
      )}

      {/* Transaction Detail Dialog */}
      {detailDialogOpen && selectedTx && (
        <AppModal
          open={detailDialogOpen}
          onOpenChange={(open) => { if (!open) { setDetailDialogOpen(false); setSelectedTx(null) }}}
          size="md"
          className="bg-slate-900 border-slate-700 text-white"
          title={<span className="flex items-center gap-2 text-lg font-semibold"><DollarSign className="h-5 w-5 text-amber-400" />Transaction Details</span>}
          description={<span className="text-slate-400 text-sm">{selectedTx.type.charAt(0).toUpperCase() + selectedTx.type.slice(1)} &middot; {selectedTx.currency} &middot; {getStatusBadge(selectedTx.status, "text-[11px]")}</span>}
        >

            <div className="space-y-4">
              {/* Transaction Info */}
              <div className="rounded-lg bg-slate-800/50 p-4 space-y-2">
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Transaction Info</h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Transaction ID</p>
                    <p className="text-slate-400 text-xs font-mono break-all">{selectedTx.id}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Type</p>
                    <p className="capitalize text-white">{selectedTx.type}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Amount</p>
                    <p className={`font-bold text-lg font-mono ${selectedTx.type === "deposit" ? "text-green-400" : "text-amber-400"}`}>
                      {selectedTx.type === "deposit" ? "+" : "-"}{formatCurrency(selectedTx.amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Currency</p>
                    <p className="text-white">{selectedTx.currency}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-[10px] text-slate-500 uppercase">Description</p>
                    <p className="text-white text-sm">{selectedTx.description || "No description"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Date</p>
                    <p className="text-white">{selectedTx.date ? formatDate(selectedTx.date) : "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Status</p>
                    <p className="mt-1">{getStatusBadge(selectedTx.status)}</p>
                  </div>
                </div>
              </div>

              {/* User Info */}
              <div className="rounded-lg bg-slate-800/50 p-4 space-y-2">
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">User</h4>
                <div className="space-y-1.5 text-sm">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-blue-400" />
                    <span className="text-white">{selectedTx.userName || selectedTx.userEmail}</span>
                  </div>
                                      <p className="text-xs text-slate-500 font-mono">Email: {selectedTx.userEmail}</p>
                </div>
              </div>

              {/* Account Info */}
              <div className="rounded-lg bg-slate-800/50 p-4 space-y-2">
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Accounts</h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">From Account</p>
                    <p className="text-slate-400 text-xs font-mono">
                                          {selectedTx.fromAccountNumber || "N/A"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">To Account</p>
                    <p className="text-slate-400 text-xs font-mono">
                                          {selectedTx.toAccountNumber || "N/A"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
        </AppModal>
      )}
    </div>
  )
}