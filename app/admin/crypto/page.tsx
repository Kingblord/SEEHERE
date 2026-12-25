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
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  PieChart,
  Receipt,
  Search,
  Snowflake,
  TrendingUp,
  Wallet,
} from "lucide-react"
import { safeGetDocs } from "@/lib/safe-doc"
import { formatCurrency, formatDate, normalizeDate } from "@/lib/admin-helpers"
import { getUserDisplayName, getFallbackDisplayName } from "@/lib/user-utils"
import { useSupportedTokens } from "@/lib/crypto/crypto-tokens"

const ITEMS_PER_PAGE = 10

interface CryptoWalletRecord {
  id: string
  userId: string
  userEmail: string
  userName: string
  createdAt: Date | null
  btc?: { balance: number; address: string }
  eth?: { balance: number; address: string }
  usdt?: { balance: number; address: string }
  dhn?: { balance: number; address: string }
  bnb?: { balance: number; address: string }
  status: string
}

interface CryptoTransactionRecord {
  id: string
  userId: string
  userEmail: string
  userName: string
  type: string
  token: string
  amount: number
  toAddress?: string
  date: Date | null
  status: string
  description: string
  feeAmount?: number
  feeToken?: string
  amountInUsd?: number
  feeInUsd?: number
}

interface AppUser {
  id: string
  name: string
  email: string
}

const TOKEN_NAMES: Record<string, string> = {
  btc: "Bitcoin",
  eth: "Ethereum",
  usdt: "Tether",
  dhn: "DHN Token",
  bnb: "Binance Coin",
}

const TOKEN_DISPLAY_ORDER = ["btc", "eth", "usdt", "dhn", "bnb"] as const

export default function AdminCryptoPage() {
  const [allWallets, setAllWallets] = useState<CryptoWalletRecord[]>([])
  const [allTransactions, setAllTransactions] = useState<CryptoTransactionRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [tokenFilter, setTokenFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)

  const [selectedWallet, setSelectedWallet] = useState<CryptoWalletRecord | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [freezeOpen, setFreezeOpen] = useState(false)
    const [addressEditOpen, setAddressEditOpen] = useState(false)
    const [addressForm, setAddressForm] = useState<Record<string, string>>({})
    const [actionInProgress, setActionInProgress] = useState(false)
    const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const [stats, setStats] = useState({
    totalWallets: 0,
    activeWallets: 0,
    totalTransactions: 0,
    pendingTransactions: 0,
  })

    // Derive display token list from the supported-tokens store, falling back to defaults
    const { tokens: supportedTokenList } = useSupportedTokens()

    const tokenList = useMemo(() => {
      const enabled = supportedTokenList.filter((t) => t.enabled)
      if (enabled.length) return enabled.map((t) => t.symbol.toLowerCase())
      return [...TOKEN_DISPLAY_ORDER]
    }, [supportedTokenList])

    const tokenNames = useMemo(() => {
      const map: Record<string, string> = { ...TOKEN_NAMES }
      supportedTokenList.forEach((t) => {
        map[t.symbol.toLowerCase()] = t.name
      })
      return map
    }, [supportedTokenList])

  useEffect(() => {
    let active = true

    async function fetchData() {
      setLoading(true)
      try {
        const [usersSnap, walletsSnap, txSnap] = await Promise.all([
          safeGetDocs("users"),
          safeGetDocs("cryptoWallets"),
          safeGetDocs("cryptoTransactions"),
        ])

        const usersMap = new Map<string, AppUser>()
        usersSnap.forEach((doc: any) => {
          const data = doc.data()
          usersMap.set(doc.id, { id: doc.id, name: getUserDisplayName(data), email: data?.email || "" })
        })

        const walletMap = new Map<string, any>()
        walletsSnap.forEach((doc: any) => {
          walletMap.set(doc.id, { id: doc.id, ...doc.data() })
        })

        const wallets: CryptoWalletRecord[] = []
        walletMap.forEach((record) => {
          const data = record
          const user = usersMap.get(data.userId) || { name: getFallbackDisplayName({ userId: data.userId, email: data.userEmail }), email: "" }

          wallets.push({
            id: record.id,
            userId: data.userId || "",
            userEmail: user.email,
            userName: user.name,
            createdAt: normalizeDate(data.createdAt),
            btc: data.btc ? { balance: Number(data.btc.balance) || 0, address: data.btc.address || "" } : { balance: 0, address: "" },
            eth: data.eth ? { balance: Number(data.eth.balance) || 0, address: data.eth.address || "" } : { balance: 0, address: "" },
            usdt: data.usdt ? { balance: Number(data.usdt.balance) || 0, address: data.usdt.address || "" } : { balance: 0, address: "" },
            dhn: data.dhn ? { balance: Number(data.dhn.balance) || 0, address: data.dhn.address || "" } : { balance: 0, address: "" },
            bnb: data.bnb ? { balance: Number(data.bnb.balance) || 0, address: data.bnb.address || "" } : { balance: 0, address: "" },
            status: data.status || "active",
          })
        })

        const txMap = new Map<string, any>()
        txSnap.forEach((doc: any) => {
          txMap.set(doc.id, { id: doc.id, ...doc.data() })
        })

        const transactions: CryptoTransactionRecord[] = []
        txMap.forEach((record) => {
          const data = record
          const user = usersMap.get(data.userId) || { name: getFallbackDisplayName({ userId: data.userId, email: data.userEmail }), email: "" }

          transactions.push({
            id: record.id,
            userId: data.userId || "",
            userEmail: user.email,
            userName: user.name,
            type: data.type || "",
            token: data.token || "",
            amount: Number(data.amount) || 0,
            toAddress: data.toAddress,
            date: normalizeDate(data.date),
            status: data.status || "pending",
            description: data.description || "",
            feeAmount: data.feeAmount !== undefined ? Number(data.feeAmount) : undefined,
            feeToken: data.feeToken,
            amountInUsd: data.amountInUsd !== undefined ? Number(data.amountInUsd) : undefined,
            feeInUsd: data.feeInUsd !== undefined ? Number(data.feeInUsd) : undefined,
          })
        })

        if (!active) return

        const activeWallets = wallets.filter((w) => w.status === "active")
        const pendingTxs = transactions.filter((t) => t.status === "pending")

        setStats({
          totalWallets: wallets.length,
          activeWallets: activeWallets.length,
          totalTransactions: transactions.length,
          pendingTransactions: pendingTxs.length,
        })

        wallets.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
        setAllWallets(wallets)
        setAllTransactions(transactions)
      } catch (error) {
        console.error("Error fetching crypto data:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
    return () => { active = false }
  }, [])

  function getStatusBadge(status: string) {
    const colors: Record<string, string> = {
      active: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
      frozen: "bg-sky-500/20 text-sky-300 border-sky-500/40",
      completed: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
      pending: "bg-amber-500/20 text-amber-300 border-amber-500/40",
      failed: "bg-red-500/20 text-red-300 border-red-500/40",
    }
    return colors[status] || "bg-slate-500/20 text-slate-300 border-slate-500/40"
  }

  function getTokenBalance(wallet: CryptoWalletRecord, symbol: string): number {
      const value = (wallet as unknown as Record<string, unknown>)[symbol]
      if (value && typeof value === "object" && "balance" in value) {
        return (value as { balance: number }).balance
      }
      return 0
    }

    function getTokenAddress(wallet: CryptoWalletRecord, symbol: string): string {
      const value = (wallet as unknown as Record<string, unknown>)[symbol]
      if (value && typeof value === "object" && "address" in value) {
        return (value as { address: string }).address
      }
      return ""
    }

  function formatTokenAmount(amount: number, decimals = 6) {
    if (amount === 0) return "0"
    if (amount < 0.000001) return "< 0.000001"
    return amount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: decimals })
  }

  function maskAddress(addr?: string) {
    if (!addr || addr.length < 10) return "—"
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`
  }

  const filtered = useMemo(() => {
    let result = allWallets

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter((w) =>
        w.userName.toLowerCase().includes(q) ||
        w.userEmail.toLowerCase().includes(q) ||
        w.id.toLowerCase().includes(q) ||
        w.userId.toLowerCase().includes(q)
      )
    }

    if (statusFilter !== "all") {
      result = result.filter((w) => w.status === statusFilter)
    }

    if (tokenFilter !== "all") {
      const symbol = tokenFilter.toLowerCase()
      result = result.filter((w) => getTokenBalance(w, symbol) > 0)
    }

    return result
  }, [allWallets, searchQuery, statusFilter, tokenFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paged = filtered.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE)

  function handleViewDetails(wallet: CryptoWalletRecord) {
    setSelectedWallet(wallet)
    setDetailOpen(true)
  }

  function handleFreezeClick() {
    if (!selectedWallet) return
    setFreezeOpen(true)
  }

  async function confirmFreeze() {
    if (!selectedWallet || actionInProgress) return
    setActionInProgress(true)
    setActionMessage(null)
    try {
      const { updateDoc, doc } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")
      const wallet = selectedWallet

      const newStatus = wallet.status === "frozen" ? "active" : "frozen"
      const label = newStatus === "frozen" ? "frozen" : "unfrozen"

      await updateDoc(doc(db, "cryptoWallets", wallet.id), {
        status: newStatus,
        updatedAt: new Date(),
      })

      setSelectedWallet({ ...wallet, status: newStatus })
      setActionMessage({ type: "success", text: `Wallet ${label} successfully.` })
      setFreezeOpen(false)
      await refreshData()
    } catch (error) {
      console.error("Error updating wallet:", error)
      setActionMessage({ type: "error", text: "Failed to update wallet. Please try again." })
    } finally {
      setActionInProgress(false)
    }
  }

  function handleEditAddresses() {
      if (!selectedWallet) return
      const form: Record<string, string> = {}
      for (const sym of tokenList) {
        form[sym] = getTokenAddress(selectedWallet, sym)
      }
      setAddressForm(form)
      setAddressEditOpen(true)
    }

  async function confirmAddressUpdate() {
    if (!selectedWallet || actionInProgress) return
    setActionInProgress(true)
    setActionMessage(null)
    try {
      const { updateDoc, doc } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")
      const wallet = selectedWallet

      const updatedTokens: Record<string, { balance: number; address: string }> = {}
            for (const sym of tokenList) {
              const currentBalance = getTokenBalance(wallet, sym)
              updatedTokens[sym] = {
                balance: currentBalance,
                address: addressForm[sym]?.trim() || "",
              }
            }

            await updateDoc(doc(db, "cryptoWallets", wallet.id), {
              ...updatedTokens,
              updatedAt: new Date(),
            })

            const updatedWallet = {
              ...wallet,
              ...updatedTokens,
            }

      setSelectedWallet(updatedWallet)
      setAllWallets((prev) => prev.map((w) => (w.id === wallet.id ? updatedWallet : w)))
      setActionMessage({ type: "success", text: "Wallet addresses updated successfully." })
      setAddressEditOpen(false)
    } catch (error) {
      console.error("Error updating addresses:", error)
      setActionMessage({ type: "error", text: "Failed to update addresses. Please try again." })
    } finally {
      setActionInProgress(false)
    }
  }

  async function refreshData() {
    try {
      const walletsSnap = await safeGetDocs("cryptoWallets")
      const walletMap = new Map<string, any>()
      walletsSnap.forEach((doc: any) => {
        walletMap.set(doc.id, { id: doc.id, ...doc.data() })
      })

      const updated = allWallets.map((w) => {
        const fresh = walletMap.get(w.id)
        if (!fresh) return w
        return {
          ...w,
          status: fresh.status || w.status,
        }
      })
      setAllWallets(updated)

      const active = updated.filter((w) => w.status === "active")
      setStats((prev) => ({
        ...prev,
        activeWallets: active.length,
      }))
    } catch (error) {
      console.error("Error refreshing wallets:", error)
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
        <h1 className="text-2xl font-bold text-slate-100 md:text-3xl">Crypto</h1>
        <p className="mt-1 text-sm text-slate-400">
          Monitor and manage cryptocurrency wallets and transactions across the platform.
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
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Wallet className="h-4 w-4 text-amber-400" /> Total Wallets
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.totalWallets}</div>
            <p className="text-xs text-slate-500 mt-1">created wallets</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-400" /> Active Wallets
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.activeWallets}</div>
            <p className="text-xs text-slate-500 mt-1">{stats.totalWallets - stats.activeWallets} frozen</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Receipt className="h-4 w-4 text-amber-400" /> Total Transactions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.totalTransactions}</div>
            <p className="text-xs text-slate-500 mt-1">all time</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-400" /> Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.pendingTransactions}</div>
            <p className="text-xs text-slate-500 mt-1">pending transactions</p>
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
              placeholder="Search by user name, email, or wallet ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-900/80 border-slate-700/70 pl-9 text-slate-200 placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[
                          { value: "all", label: "All Tokens" },
                          ...tokenList.map((sym) => ({ value: sym, label: sym.toUpperCase() })),
                        ].map((tab) => (
              <Button
                key={tab.value}
                variant="ghost"
                size="sm"
                onClick={() => {
                  setTokenFilter(tab.value)
                  setCurrentPage(1)
                }}
                className={`rounded-full border px-3 py-1 text-xs ${
                  tokenFilter === tab.value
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
              { value: "active", label: "Active" },
              { value: "frozen", label: "Frozen" },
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
        Showing {filtered.length} wallet{filtered.length !== 1 ? "s" : ""}
        {filtered.length !== allWallets.length && ` (filtered from ${allWallets.length})`}
      </p>

      {/* Mobile Wallet List */}
      <div className="md:hidden flex flex-col gap-3">
        {paged.map((wallet) => (
          <Card
            key={wallet.id}
            className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50 cursor-pointer"
          >
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-100">{wallet.userName}</span>
                    <Badge className={getStatusBadge(wallet.status)}>{wallet.status}</Badge>
                  </div>
                  <p className="text-xs text-slate-500">{wallet.userEmail}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {tokenList.map((sym) => {
                      const bal = getTokenBalance(wallet, sym)
                      return bal > 0 ? (
                        <Badge key={sym} className="bg-slate-700/50 text-slate-300 border-slate-600/30 text-xs">
                          {sym.toUpperCase()}: {formatTokenAmount(bal, 4)}
                        </Badge>
                      ) : null
                    })}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Created {wallet.createdAt ? formatDate(wallet.createdAt) : "—"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleViewDetails(wallet)}
                  className="text-sky-400 hover:text-sky-300"
                >
                  <Eye className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {paged.length === 0 && (
          <div className="py-8 text-center text-sm text-slate-500">No wallets found matching your criteria.</div>
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <Table className="w-full border-slate-700/50">
          <TableHeader>
            <TableRow className="border-slate-700/50">
              <TableHead className="text-slate-400 text-xs">User</TableHead>
              <TableHead className="text-slate-400 text-xs">Email</TableHead>
              {tokenList.map((sym) => (
                <TableHead key={sym} className="text-slate-400 text-xs">{sym.toUpperCase()}</TableHead>
              ))}
              <TableHead className="text-slate-400 text-xs">Status</TableHead>
              <TableHead className="text-slate-400 text-xs">Created</TableHead>
              <TableHead className="text-slate-400 text-xs text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((wallet) => (
              <TableRow key={wallet.id} className="border-slate-700/50 group">
                <TableCell className="text-sm font-medium text-slate-200">{wallet.userName}</TableCell>
                <TableCell className="text-xs text-slate-400">{wallet.userEmail}</TableCell>
                {tokenList.map((sym) => {
                  const bal = getTokenBalance(wallet, sym)
                  return (
                    <TableCell key={sym} className="text-xs text-slate-300">
                      {bal > 0 ? formatTokenAmount(bal, 4) : "—"}
                    </TableCell>
                  )
                })}
                <TableCell>
                  <Badge className={getStatusBadge(wallet.status)}>{wallet.status}</Badge>
                </TableCell>
                <TableCell className="text-xs text-slate-400">
                  {wallet.createdAt ? formatDate(wallet.createdAt) : "—"}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleViewDetails(wallet)}
                    className="text-sky-400 hover:text-sky-300"
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {paged.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="py-8 text-center text-sm text-slate-500">
                  No wallets found matching your criteria.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {filtered.length > ITEMS_PER_PAGE && (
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
            <Wallet className="h-5 w-5 text-amber-400" /> Crypto Wallet Details
          </span>
        }
      >
          {selectedWallet && (
            <div className="space-y-4">
              {/* User Info */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="text-sm font-semibold text-amber-400 mb-2">User Info</h3>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Name</span>
                    <span className="text-slate-200">{selectedWallet.userName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Email</span>
                    <span className="text-slate-200">{selectedWallet.userEmail}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">User ID</span>
                    <span className="text-slate-200 text-xs font-mono">{selectedWallet.userId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Status</span>
                    <Badge className={getStatusBadge(selectedWallet.status)}>{selectedWallet.status}</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Created</span>
                    <span className="text-slate-200">{selectedWallet.createdAt ? formatDate(selectedWallet.createdAt) : "—"}</span>
                  </div>
                </div>
              </div>

              {/* Token Balances */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="text-sm font-semibold text-amber-400 mb-2">Token Balances</h3>
                <div className="space-y-2">
                  {tokenList.map((sym) => {
                    const bal = getTokenBalance(selectedWallet, sym)
                    const addr = getTokenAddress(selectedWallet, sym)
                    return (
                      <div key={sym} className="flex items-center justify-between rounded-lg bg-slate-900/60 p-3">
                        <div>
                          <span className="text-sm font-semibold text-slate-200">{sym.toUpperCase()}</span>
                          <span className="text-xs text-slate-500 ml-2">{tokenNames[sym]}</span>
                          {addr ? (
                            <div className="text-xs text-slate-500 mt-1 font-mono">
                              Address: {maskAddress(addr)}
                            </div>
                          ) : null}
                        </div>
                        <div className="text-right">
                          <div className={`text-sm font-semibold ${bal > 0 ? "text-emerald-400" : "text-slate-500"}`}>
                            {formatTokenAmount(bal)}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Recent Transactions */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="text-sm font-semibold text-amber-400 mb-2">Recent Transactions</h3>
                {(() => {
                  const userTxs = allTransactions
                    .filter((t) => t.userId === selectedWallet.userId)
                    .sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0))
                    .slice(0, 5)

                  if (userTxs.length === 0) {
                    return <p className="text-xs text-slate-500">No recent transactions.</p>
                  }

                  return (
                    <div className="space-y-1.5 text-sm">
                      {userTxs.map((tx) => (
                        <div key={tx.id} className="flex items-center justify-between rounded bg-slate-900/50 p-2">
                          <div>
                            <span className="text-xs font-semibold text-slate-300">
                              {tx.type.charAt(0).toUpperCase() + tx.type.slice(1)}
                            </span>
                            <span className="text-xs text-slate-500 ml-1">{tx.token}</span>
                            <p className="text-xs text-slate-500">{tx.description}</p>
                          </div>
                          <div className="text-right">
                            <div className={`text-xs font-semibold ${
                              tx.type === "send" ? "text-red-400" : "text-emerald-400"
                            }`}>
                              {tx.type === "send" ? "-" : "+"}{formatTokenAmount(tx.amount)}
                            </div>
                            <Badge className={getStatusBadge(tx.status)}>{tx.status}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                })()}
              </div>

              {/* Actions */}
                            <div className="flex flex-wrap justify-end gap-3">
                              <Button
                                variant="outline"
                                onClick={handleEditAddresses}
                                className="border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-slate-100"
                              >
                                <Wallet className="mr-2 h-4 w-4" /> Edit Addresses
                              </Button>
                              {selectedWallet.status === "active" && (
                                <Button
                                  onClick={handleFreezeClick}
                                  className="bg-sky-600 hover:bg-sky-500 text-white"
                                >
                                  <Snowflake className="mr-2 h-4 w-4" /> Freeze Wallet
                                </Button>
                              )}
                              {selectedWallet.status === "frozen" && (
                                <Button
                                  onClick={handleFreezeClick}
                                  className="bg-emerald-600 hover:bg-emerald-500 text-white"
                                >
                                  <Check className="mr-2 h-4 w-4" /> Unfreeze Wallet
                                </Button>
                              )}
                            </div>
            </div>
          )}
        footer={
          <Button
            variant="ghost"
            onClick={() => setDetailOpen(false)}
            className="text-slate-400 hover:text-slate-200"
          >
            Close
          </Button>
        }
      </AppModal>

      {/* Freeze / Unfreeze Confirmation Dialog */}
      <AppModal
        open={freezeOpen}
        onOpenChange={setFreezeOpen}
        size="sm"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2 text-lg font-semibold">
              {selectedWallet?.status === "frozen" ? (
                <>
                  <Check className="h-5 w-5 text-emerald-400" /> Unfreeze Wallet
                </>
              ) : (
                <>
                  <Snowflake className="h-5 w-5 text-sky-400" /> Freeze Wallet
                </>
              )}
          </span>
        }
        description={
          <span className="text-slate-400">
            {selectedWallet?.status === "frozen"
              ? "Unfreeze this wallet to allow the user to send and receive crypto again."
              : "Freeze this wallet to prevent all crypto transactions. This can be reversed."}
          </span>
        }
      >
          <div className="space-y-2 text-sm text-slate-300">
            <p>
              {selectedWallet?.status === "frozen"
                ? `Are you sure you want to unfreeze the wallet for ${selectedWallet?.userName}?`
                : `Are you sure you want to freeze the wallet for ${selectedWallet?.userName}?`}
            </p>
          </div>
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
              className={selectedWallet?.status === "frozen" ? "bg-emerald-600 hover:bg-emerald-500 text-white" : "bg-sky-600 hover:bg-sky-500 text-white"}
            >
              {actionInProgress ? (
                <>
                  <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-transparent" />
                  Processing...
                </>
              ) : (
                <>
                  {selectedWallet?.status === "frozen" ? (
                    <Check className="mr-2 h-4 w-4" />
                  ) : (
                    <Snowflake className="mr-2 h-4 w-4" />
                  )}
                  {selectedWallet?.status === "frozen" ? "Confirm Unfreeze" : "Confirm Freeze"}
                </>
              )}
            </Button>
          </>
        }
      </AppModal>

              {/* Edit Token Addresses Dialog */}
              <AppModal
                open={addressEditOpen}
                onOpenChange={setAddressEditOpen}
                size="sm"
                title={
                  <span className="flex items-center gap-2 text-lg font-semibold">
                    <Wallet className="h-5 w-5 text-sky-500" />
                    Edit Receiving Addresses
                  </span>
                }
                description="Update the receiving wallet addresses for each token. Changes are saved immediately to Firestore."
                footer={
                  <>
                    <Button
                      variant="ghost"
                      onClick={() => setAddressEditOpen(false)}
                      className="text-slate-400 hover:text-slate-200"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={confirmAddressUpdate}
                      disabled={actionInProgress}
                      className="bg-sky-600 hover:bg-sky-500 text-white"
                    >
                      {actionInProgress ? (
                        <>
                          <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-transparent" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Check className="mr-2 h-4 w-4" />
                          Save Addresses
                        </>
                      )}
                    </Button>
                  </>
                }
              >
                <div className="space-y-4">
                  {tokenList.map((sym) => {
                                      const label = tokenNames[sym] || sym.toUpperCase()
                    return (
                      <div key={sym} className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          {label}
                          <span className="text-xs text-slate-400 uppercase ml-1">({sym})</span>
                        </label>
                        <input
                          type="text"
                          value={addressForm[sym] || ""}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, [sym]: e.target.value }))}
                          placeholder={`Enter ${label} receiving address`}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-300"
                        />
                      </div>
                    )
                  })}
                </div>
              </AppModal>
            </div>
  )
}
