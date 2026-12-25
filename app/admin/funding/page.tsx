"use client"

import { useEffect, useMemo, useRef, useState } from "react"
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
  ArrowLeftRight,
  Banknote,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  PiggyBank,
  Plus,
  Search,
  TrendingUp,
  Users as UsersIcon,
  Wallet,
} from "lucide-react"
import { safeGetDocs } from "@/lib/safe-doc"
import { formatCurrency, formatDate, normalizeDate } from "@/lib/admin-helpers"
import { getUserDisplayName } from "@/lib/user-utils"

const ITEMS_PER_PAGE = 10

interface FundingRecord {
  id: string
  userId: string
  userEmail: string
  userName: string
  accountId: string
  accountNumber: string
  type: "deposit" | "withdrawal"
  amount: number
  description: string
    senderName?: string
    status: "completed" | "pending" | "failed"
    createdAt: Date | null
  }

interface AppUser {
  id: string
  name: string
  email: string
}

interface AccountInfo {
  id: string
  userId: string
  accountNumber: string
  balance: number
  currency: string
  type: string
}

export default function AdminFundingPage() {
  const [allFunding, setAllFunding] = useState<FundingRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [currentPage, setCurrentPage] = useState(1)

  // New funding dialog
  const [showNewFunding, setShowNewFunding] = useState(false)
  const [userSearch, setUserSearch] = useState("")
  const [searchResults, setSearchResults] = useState<AppUser[]>([])
  const [selectedUser, setSelectedUser] = useState<AppUser | null>(null)
  const [userAccounts, setUserAccounts] = useState<AccountInfo[]>([])
  const [selectedAccountId, setSelectedAccountId] = useState("")
  const [fundAmount, setFundAmount] = useState("")
  const [fundDescription, setFundDescription] = useState("")
    const [fundSenderName, setFundSenderName] = useState("")
    const [fundProcessing, setFundProcessing] = useState(false)
  const [fundError, setFundError] = useState("")

  // Detail dialog
  const [selectedRecord, setSelectedRecord] = useState<FundingRecord | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const [stats, setStats] = useState({
    totalFunded: 0,
    totalAmount: 0,
    pendingCount: 0,
    failedCount: 0,
  })

  // Users cache for search
  const [allUsers, setAllUsers] = useState<AppUser[]>([])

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
        const userList: AppUser[] = []
        usersSnap.forEach((doc: any) => {
          const data = doc.data()
          const user = {
            id: doc.id,
                      name: getUserDisplayName(data),
            email: data?.email || "",
          }
          usersMap.set(doc.id, user)
          userList.push(user)
        })
        setAllUsers(userList)

        const fundingList: FundingRecord[] = []
        transactionsSnap.forEach((doc: any) => {
          const data = doc.data()
          const type = data?.type || ""
          if (type !== "deposit" && type !== "withdrawal") return

          const user = usersMap.get(data?.userId || "") || { name: getUserDisplayName(data), email: "" }

          fundingList.push({
            id: doc.id,
            userId: data?.userId || "",
            userEmail: user.email,
            userName: user.name,
            accountId: data?.accountId || "",
            accountNumber: data?.accountNumber || data?.accountId?.slice(-6) || "—",
            type: type as "deposit" | "withdrawal",
            amount: data?.amount || 0,
            description: data?.description || "",
                        senderName: data?.senderName || "",
                        status: data?.status || "completed",
                        createdAt: normalizeDate(data?.createdAt || data?.date),
                      })
                    })

                    if (!active) return

        const totalAmount = fundingList.reduce((sum, f) => sum + (f.type === "deposit" ? f.amount : 0), 0)
        const pendingCount = fundingList.filter((f) => f.status === "pending").length
        const failedCount = fundingList.filter((f) => f.status === "failed").length

        setStats({
          totalFunded: fundingList.length,
          totalAmount,
          pendingCount,
          failedCount,
        })

        fundingList.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
        setAllFunding(fundingList)
      } catch (error) {
        console.error("Error fetching funding data:", error)
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchData()
    return () => {
      active = false
    }
  }, [])

  // Auto-open the funding dialog with a pre-selected user when arriving via
  // ?user=<id> (e.g. from the "Fund" button on the Users page)
  const userParamHandled = useRef(false)
  useEffect(() => {
    if (loading || allUsers.length === 0 || userParamHandled.current) return
    const targetId = new URLSearchParams(window.location.search).get("user")
    if (!targetId) return
    const targetUser = allUsers.find((u) => u.id === targetId)
    if (!targetUser) return
    userParamHandled.current = true
    setShowNewFunding(true)
    selectUserForFunding(targetUser)
  }, [loading, allUsers])

  const filteredFunding = useMemo(() => {
    let result = allFunding
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (f) =>
          f.userName.toLowerCase().includes(q) ||
          f.userEmail.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q) ||
          f.accountNumber.toLowerCase().includes(q) ||
          f.status.toLowerCase().includes(q)
      )
    }
    return result
  }, [allFunding, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredFunding.length / ITEMS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedFunding = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE
    return filteredFunding.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredFunding, safePage])

  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery])

  // User search for new funding
  function searchUsers(query: string) {
    setUserSearch(query)
    if (!query.trim()) {
      setSearchResults([])
      return
    }
    const q = query.toLowerCase()
    setSearchResults(
      allUsers.filter(
        (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
      ).slice(0, 10)
    )
  }

  async function selectUserForFunding(user: AppUser) {
    setSelectedUser(user)
    setSearchResults([])
    setUserSearch(user.name)
    setSelectedAccountId("")
    setFundAmount("")
    setFundDescription("")
    setFundError("")

    try {
      const { query, where, getDocs, collection } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")
      const q = query(collection(db, "accounts"), where("userId", "==", user.id))
      const snap = await getDocs(q)
      const accounts: AccountInfo[] = []
      snap.forEach((doc: any) => {
        const data = doc.data()
        accounts.push({
          id: doc.id,
          userId: data.userId || "",
          accountNumber: data.accountNumber || doc.id.slice(-6),
          balance: data.balance || 0,
          currency: data.currency || "USD",
          type: data.type || "checking",
        })
      })
      setUserAccounts(accounts)
      if (accounts.length > 0) {
        setSelectedAccountId(accounts[0].id)
      } else {
        setSelectedAccountId("")
      }
    } catch (error) {
      console.error("Error fetching user accounts:", error)
      setUserAccounts([])
      setSelectedAccountId("")
    }
  }

  function clearSelection() {
    setSelectedUser(null)
    setUserSearch("")
    setSearchResults([])
    setUserAccounts([])
    setSelectedAccountId("")
    setFundAmount("")
    setFundDescription("")
    setFundSenderName("")
    setFundError("")
  }

  async function executeFunding() {
    if (!selectedUser || !selectedAccountId || !fundAmount.trim()) {
      setFundError("Please select a user, account, and enter an amount.")
      return
    }
    const amount = Number(fundAmount)
    if (amount <= 0) {
      setFundError("Amount must be greater than 0.")
      return
    }

    setFundProcessing(true)
    setFundError("")
    setActionMessage(null)

    try {
      const { increment, doc, updateDoc, addDoc, collection, serverTimestamp } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")
      const { loadActionFees, getActionFee, applyIncomingFee, formatFeeAmount } = await import("@/lib/action-fees")
      const selectedAccount = userAccounts.find((a) => a.id === selectedAccountId)
            const receiverName = selectedUser.name || selectedUser.email?.split("@")[0] || "user"
            const description = fundDescription.trim() || `Funding from ${fundSenderName.trim() || "CapitalBridge Bank"}`
            const senderName = fundSenderName.trim() || receiverName

            // Apply the configured funding fee, if any
            const feeMap = await loadActionFees()
            const fundingFee = getActionFee(feeMap, "funding")
            const feeResult = await applyIncomingFee({
              userId: selectedUser.id,
              amount,
              fee: fundingFee,
              description: `Funding fee for ${formatCurrency(amount)} deposit`,
            })
            if (feeResult.error) {
              setFundError(feeResult.error)
              setFundProcessing(false)
              return
            }
            const netAmount = feeResult.netAmount

            // Create transaction record
            await addDoc(collection(db, "transactions"), {
              userId: selectedUser.id,
              accountId: selectedAccountId,
              accountNumber: selectedAccount?.accountNumber || selectedAccountId.slice(-6),
              type: "deposit",
              amount: netAmount,
              grossAmount: amount,
              feeAmount: feeResult.feeAmount,
              description,
              senderName,
              userName: receiverName,
              userEmail: selectedUser.email || "",
              recipientName: receiverName,
              recipientAccount: selectedAccount?.accountNumber || "",
              fundedByAdmin: true,
              status: "completed",
              date: serverTimestamp(),
              createdAt: serverTimestamp(),
            })

            // Update account balance
            await updateDoc(doc(db, "accounts", selectedAccountId), {
              balance: increment(netAmount),
            })

            // Notify the user about the funding
            try {
              await addDoc(collection(db, "notifications"), {
                userId: selectedUser.id,
                title: "Balance Updated",
                message: `You received ${formatCurrency(netAmount)} from ${senderName}${
                  fundingFee && feeResult.feeAmount > 0 ? ` after a ${formatFeeAmount(fundingFee)} fee` : ""
                }.`,
                type: "funding",
                date: new Date(),
                read: false,
              })
            } catch (notifError) {
              console.error("Error sending funding notification:", notifError)
            }

            setActionMessage({
              type: "success",
              text: `Successfully funded ${receiverName} with ${formatCurrency(netAmount)}.`,
            })

      // Reset form
      clearSelection()
      setShowNewFunding(false)

      // Refresh data
      await refreshFundingData()
    } catch (error) {
      console.error("Error processing funding:", error)
      setFundError("Failed to process funding. Please try again.")
    } finally {
      setFundProcessing(false)
    }
  }

  async function refreshFundingData() {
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

      const fundingList: FundingRecord[] = []
      transactionsSnap.forEach((doc: any) => {
        const data = doc.data()
        const type = data?.type || ""
        if (type !== "deposit" && type !== "withdrawal") return
        const user = usersMap.get(data?.userId || "") || { name: getUserDisplayName(data), email: "" }
        fundingList.push({
          id: doc.id,
          userId: data?.userId || "",
          userEmail: user.email,
          userName: user.name,
          accountId: data?.accountId || "",
          accountNumber: data?.accountNumber || data?.accountId?.slice(-6) || "—",
          type: type as "deposit" | "withdrawal",
          amount: data?.amount || 0,
          description: data?.description || "",
                    senderName: data?.senderName || "",
                    status: data?.status || "completed",
                    createdAt: normalizeDate(data?.createdAt || data?.date),
                  })
                })

      const totalAmount = fundingList.reduce((sum, f) => sum + (f.type === "deposit" ? f.amount : 0), 0)
      setStats({
        totalFunded: fundingList.length,
        totalAmount,
        pendingCount: fundingList.filter((f) => f.status === "pending").length,
        failedCount: fundingList.filter((f) => f.status === "failed").length,
      })

      fundingList.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
      setAllFunding(fundingList)
    } catch (error) {
      console.error("Error refreshing funding:", error)
    }
  }

  function openDetail(record: FundingRecord) {
    setSelectedRecord(record)
    setDetailOpen(true)
  }

  function getTypeBadge(type: string) {
    if (type === "deposit") {
      return (
        <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
          <Plus className="mr-1 h-3 w-3" /> Deposit
        </Badge>
      )
    }
    return (
      <Badge className="bg-red-500/20 text-red-300 border-red-500/40">
        <ArrowLeftRight className="mr-1 h-3 w-3" /> Withdrawal
      </Badge>
    )
  }

  function getStatusBadge(status: string) {
    if (status === "completed")
      return (
        <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
          <Check className="mr-1 h-3 w-3" /> Completed
        </Badge>
      )
    if (status === "pending")
      return (
        <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40">
          <Wallet className="mr-1 h-3 w-3" /> Pending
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
          <h1 className="text-2xl font-bold text-slate-100 md:text-3xl">Funding</h1>
          <p className="mt-1 text-sm text-slate-400">
            Fund user accounts and view funding history across the platform.
          </p>
        </div>
        <Button
          onClick={() => {
            setShowNewFunding(true)
            clearSelection()
          }}
          className="bg-emerald-700 hover:bg-emerald-600 text-white"
        >
          <Plus className="h-4 w-4 mr-1" /> New Funding
        </Button>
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
              <ArrowLeftRight className="h-4 w-4 text-amber-400" /> Total Transactions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.totalFunded}</div>
            <p className="text-xs text-slate-500 mt-1">deposits & withdrawals</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <PiggyBank className="h-4 w-4 text-emerald-400" /> Total Deposited
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-emerald-400">
              {formatCurrency(stats.totalAmount)}
            </div>
            <p className="text-xs text-slate-500 mt-1">all deposits</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Wallet className="h-4 w-4 text-amber-400" /> Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.pendingCount}</div>
            <p className="text-xs text-slate-500 mt-1">pending transactions</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-400" /> Failed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.failedCount}</div>
            <p className="text-xs text-slate-500 mt-1">failed transactions</p>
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
              placeholder="Search by user name, email, account, or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-900/80 border-slate-700/70 pl-9 text-slate-200 placeholder:text-slate-500"
            />
          </div>
        </CardContent>
      </Card>

      {/* Count */}
      <p className="text-sm text-slate-400">
        Showing {filteredFunding.length} transaction{filteredFunding.length !== 1 ? "s" : ""}
        {filteredFunding.length !== allFunding.length && ` (filtered from ${allFunding.length})`}
      </p>

      {/* Mobile Card List */}
      <div className="md:hidden flex flex-col gap-3">
        {paginatedFunding.map((record) => (
          <Card
            key={record.id}
            className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50 cursor-pointer"
          >
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-100">{record.userName}</span>
                    {getTypeBadge(record.type)}
                  </div>
                  <p className="text-xs text-slate-500">{record.userEmail}</p>
                  <p className="text-lg font-bold mt-1">
                    {record.type === "deposit" ? "+" : "-"}
                    {formatCurrency(record.amount)}
                  </p>
                  <div className="flex items-center gap-2 flex-wrap mt-1">
                    {getStatusBadge(record.status)}
                    <span className="text-xs text-slate-500">
                      {record.createdAt ? formatDate(record.createdAt) : "—"}
                    </span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => openDetail(record)}
                  className="text-sky-400 hover:text-sky-300"
                >
                  <Eye className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {paginatedFunding.length === 0 && (
          <div className="py-8 text-center text-sm text-slate-500">No funding transactions found.</div>
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <Table className="w-full border-slate-700/50">
          <TableHeader>
            <TableRow className="border-slate-700/50">
              <TableHead className="text-slate-400 text-xs">User</TableHead>
              <TableHead className="text-slate-400 text-xs">Type</TableHead>
              <TableHead className="text-slate-400 text-xs text-right">Amount</TableHead>
              <TableHead className="text-slate-400 text-xs">Account</TableHead>
              <TableHead className="text-slate-400 text-xs">Description</TableHead>
              <TableHead className="text-slate-400 text-xs">Status</TableHead>
              <TableHead className="text-slate-400 text-xs">Date</TableHead>
              <TableHead className="text-slate-400 text-xs text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedFunding.map((record) => (
              <TableRow key={record.id} className="border-slate-700/50 hover:bg-slate-800/40">
                <TableCell className="text-sm font-medium text-slate-200">{record.userName}</TableCell>
                <TableCell>{getTypeBadge(record.type)}</TableCell>
                <TableCell
                  className={`text-right text-sm font-mono ${
                    record.type === "deposit" ? "text-emerald-400" : "text-red-400"
                  }`}
                >
                  {record.type === "deposit" ? "+" : "-"}
                  {formatCurrency(record.amount)}
                </TableCell>
                <TableCell className="text-xs text-slate-400 font-mono">{record.accountNumber}</TableCell>
                <TableCell className="max-w-[160px] truncate text-xs text-slate-400">
                  {record.description || "—"}
                </TableCell>
                <TableCell>{getStatusBadge(record.status)}</TableCell>
                <TableCell className="text-xs text-slate-400">
                  {record.createdAt ? formatDate(record.createdAt) : "—"}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openDetail(record)}
                    title="View details"
                    className="text-slate-400 hover:text-amber-300"
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {paginatedFunding.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-sm text-slate-500">
                  No funding transactions found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {filteredFunding.length > ITEMS_PER_PAGE && (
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
            <Banknote className="h-5 w-5 text-amber-400" /> Transaction Details
          </span>
        }
        description={
          <span className="text-slate-400">{selectedRecord?.id || "Transaction record"}</span>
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
          {selectedRecord && (
            <div className="space-y-4">
              {/* User Info */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  User Info
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Name</p>
                    <p className="mt-0.5 text-slate-300">{selectedRecord.userName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Email</p>
                    <p className="mt-0.5 text-slate-300">{selectedRecord.userEmail}</p>
                  </div>
                </div>
              </div>

              {/* Transaction Info */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Transaction Details
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Type</p>
                    <p className="mt-0.5">{getTypeBadge(selectedRecord.type)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Amount</p>
                    <p
                      className={`mt-0.5 text-lg font-bold ${
                        selectedRecord.type === "deposit" ? "text-emerald-400" : "text-red-400"
                      }`}
                    >
                      {selectedRecord.type === "deposit" ? "+" : "-"}
                      {formatCurrency(selectedRecord.amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Account</p>
                    <p className="mt-0.5 text-slate-300 font-mono">{selectedRecord.accountNumber}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Status</p>
                    <p className="mt-0.5">{getStatusBadge(selectedRecord.status)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Date</p>
                    <p className="mt-0.5 text-slate-300">
                      {selectedRecord.createdAt ? formatDate(selectedRecord.createdAt) : "—"}
                    </p>
                  </div>
                </div>

                {selectedRecord.senderName && (
                  <div className="mt-3 border-t border-slate-700/50 pt-3">
                                    <p className="text-xs text-slate-500">Sender</p>
                                    <p className="mt-0.5 text-sm font-medium text-emerald-300">{selectedRecord.senderName}</p>
                  </div>
                )}
                                {selectedRecord.description && (
                                  <div className="mt-3 border-t border-slate-700/50 pt-3">
                                    <p className="text-xs text-slate-500">Description</p>
                                    <p className="mt-0.5 text-sm text-slate-300">{selectedRecord.description}</p>
                                  </div>
                                )}
              </div>
            </div>
          )}

      </AppModal>

      {/* New Funding Dialog */}
      <AppModal
        open={showNewFunding}
        onOpenChange={setShowNewFunding}
        size="md"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2 text-lg font-semibold">
            <PiggyBank className="h-5 w-5 text-emerald-400" /> Fund User Account
          </span>
        }
        description={<span className="text-slate-400">Select a user and account to deposit funds.</span>}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setShowNewFunding(false)
                clearSelection()
              }}
              className="text-slate-400 hover:text-slate-200"
            >
              Cancel
            </Button>
            {selectedUser && selectedAccountId && (
              <Button
                onClick={executeFunding}
                disabled={fundProcessing}
                className="bg-emerald-700 hover:bg-emerald-600 text-white"
              >
                {fundProcessing ? (
                  <span className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Processing...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <PiggyBank className="h-4 w-4" /> Execute Funding
                  </span>
                )}
              </Button>
            )}
          </>
        }
      >

          <div className="space-y-4">
            {/* Step 1: Select User */}
            <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                Step 1: Select User
              </h3>
              <div className="relative">
                <UsersIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <Input
                  type="text"
                  placeholder="Search users by name or email..."
                  value={userSearch}
                  onChange={(e) => searchUsers(e.target.value)}
                  className="bg-slate-900/80 border-slate-700/70 pl-9 text-slate-200 placeholder:text-slate-500"
                />
              </div>

              {searchResults.length > 0 && !selectedUser && (
                <div className="mt-2 flex max-h-40 flex-col gap-1 overflow-y-auto">
                  {searchResults.map((user) => (
                    <Button
                      key={user.id}
                      variant="ghost"
                      size="sm"
                      onClick={() => selectUserForFunding(user)}
                      className="border border-slate-700/50 px-3 py-1 text-xs text-slate-300 hover:bg-slate-700/50"
                    >
                      <span className="font-medium">{user.name}</span>
                      <span className="text-slate-500 ml-2">{user.email}</span>
                    </Button>
                  ))}
                </div>
              )}

              {selectedUser && (
                <div className="mt-2 rounded-lg border border-emerald-700/30 bg-emerald-900/20 p-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-medium text-slate-200">{selectedUser.name}</span>
                      <span className="text-xs text-slate-400 ml-2">{selectedUser.email}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearSelection}
                      className="text-xs text-red-400 hover:text-red-300"
                    >
                      Change
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Select Account */}
            {selectedUser && userAccounts.length > 0 && (
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Step 2: Select Account
                </h3>
                <div className="flex flex-col gap-2">
                  {userAccounts.map((account) => (
                    <label
                      key={account.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm ${
                        selectedAccountId === account.id
                          ? "border-emerald-500/40 bg-emerald-900/20 text-slate-200"
                          : "border-slate-700/50 text-slate-400 hover:bg-slate-800/40"
                      }`}
                    >
                      <input
                        type="radio"
                        name="account"
                        value={account.id}
                        checked={selectedAccountId === account.id}
                        onChange={() => setSelectedAccountId(account.id)}
                        className="accent-emerald-500"
                      />
                      <div className="flex-1">
                        <span className="font-medium capitalize">{account.type}</span>
                        <span className="ml-2 font-mono text-xs">{account.accountNumber}</span>
                      </div>
                      <span className="font-mono text-xs text-slate-300">
                        Balance: {formatCurrency(account.balance)}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {selectedUser && userAccounts.length === 0 && (
              <div className="rounded-lg border border-red-700/30 bg-red-900/20 p-4">
                <p className="text-sm text-red-300">
                  This user has no accounts. Please ask them to create one first.
                </p>
              </div>
            )}

            {/* Step 3: Amount + Description */}
            {selectedUser && selectedAccountId && (
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Step 3: Funding Details
                </h3>

                {fundError && (
                  <div className="mb-3 rounded-lg border border-red-700/30 bg-red-900/20 p-2 text-sm text-red-300">
                    <AlertCircle className="h-3 w-3 mr-1 inline" /> {fundError}
                  </div>
                )}

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Amount</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                    <Input
                      type="number"
                      value={fundAmount}
                      onChange={(e) => setFundAmount(e.target.value)}
                      placeholder="0.00"
                      min="0"
                      step="0.01"
                      className="bg-slate-900/80 border-slate-700/70 pl-7 text-slate-200 placeholder:text-slate-500"
                    />
                  </div>
                </div>
                <div className="mt-3">
                  <label className="block text-xs text-slate-400 mb-1">
                    Sender Name <span className="text-slate-500">(optional)</span>
                  </label>
                  <Input
                    type="text"
                    value={fundSenderName}
                    onChange={(e) => setFundSenderName(e.target.value)}
                    placeholder="e.g., John Doe, CapitalBridge Bank, etc."
                    className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
                  />
                </div>
                <div className="mt-3">
                  <label className="block text-xs text-slate-400 mb-1">
                    Description <span className="text-slate-500">(optional)</span>
                  </label>
                  <Input
                    type="text"
                    value={fundDescription}
                    onChange={(e) => setFundDescription(e.target.value)}
                    placeholder="e.g., Initial deposit, promo bonus, etc."
                    className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
                  />
                </div>
              </div>
            )}
          </div>
      </AppModal>
    </div>
  )
}
