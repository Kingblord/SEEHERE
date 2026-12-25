"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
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
import { getUserDisplayName, buildUserMap, getFallbackDisplayName } from "@/lib/user-utils"
import { generateIBAN, formatIBAN, generateBIC, generateSortCode } from "@/lib/account-utils"
import {
  CreditCard,
  TrendingUp,
  DollarSign,
  PieChart,
  Search,
  Eye,
  Users,
} from "lucide-react"

const ITEMS_PER_PAGE = 10

interface AccountRecord {
  id: string
  userId: string
  accountType: string
  balance: number
  createdAt: Date | null
  userEmail?: string
  userName?: string
  accountNumber: string
  iban?: string
  formattedIban?: string
  bic?: string
  sortCode?: string
  currency?: string
}

export default function AdminAccountsPage() {
  const [allAccounts, setAllAccounts] = useState<AccountRecord[]>([])
  const [displayedAccounts, setDisplayedAccounts] = useState<AccountRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState<"all" | "checking" | "savings">("all")
  const [currentPage, setCurrentPage] = useState(1)

  // Stats
  const [totalAccounts, setTotalAccounts] = useState(0)
  const [totalBalance, setTotalBalance] = useState(0)
  const [avgBalance, setAvgBalance] = useState(0)
  const [checkingCount, setCheckingCount] = useState(0)
  const [savingsCount, setSavingsCount] = useState(0)

  // Detail dialog
  const [selectedAccount, setSelectedAccount] = useState<AccountRecord | null>(null)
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

        const accountsSnapshot = await safeGetDocs("accounts")
        const accounts: AccountRecord[] = []
        let balanceSum = 0
        let checkCount = 0
        let saveCount = 0

        accountsSnapshot.forEach((doc) => {
          const data = doc.data()
          const acctType = data?.accountType || "checking"
          const bal = data?.balance || 0
          balanceSum += bal
          if (acctType === "checking") checkCount++
          else if (acctType === "savings") saveCount++
          const userInfo = userMap[data?.userId || ""]
          const accountNumber = data?.accountNumber || doc.id.slice(-6)
          const iban = data?.iban || (accountNumber ? generateIBAN(accountNumber) : "")

          accounts.push({
            id: doc.id,
            userId: data?.userId || "",
            accountType: acctType,
            balance: bal,
            createdAt: normalizeDate(data?.createdAt),
            userEmail: userInfo?.email || "unknown",
            userName:
              userInfo?.name ||
              getFallbackDisplayName({ userId: data?.userId, email: data?.email }),
            accountNumber,
            iban,
            formattedIban: iban ? formatIBAN(iban) : "",
            bic: data?.bic || generateBIC(),
            sortCode: data?.sortCode || generateSortCode(),
            currency: data?.currency || "EUR",
          })
        })

        // Sort newest first
        accounts.sort((a, b) => {
          const aTime = a.createdAt?.getTime() ?? 0
          const bTime = b.createdAt?.getTime() ?? 0
          return bTime - aTime
        })

        setAllAccounts(accounts)
        setTotalAccounts(accounts.length)
        setTotalBalance(balanceSum)
        setAvgBalance(accounts.length > 0 ? balanceSum / accounts.length : 0)
        setCheckingCount(checkCount)
        setSavingsCount(saveCount)
        setCurrentPage(1)
      } catch (error) {
        console.error("Error fetching accounts:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  // Apply search and filter
  useEffect(() => {
    let filtered = [...allAccounts]

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (a) =>
                a.accountNumber.includes(q) ||
                          (a.userEmail ?? "").toLowerCase().includes(q) ||
                (a.userName && a.userName.toLowerCase().includes(q)) ||
          a.accountType.toLowerCase().includes(q),
      )
    }

    if (typeFilter !== "all") {
      filtered = filtered.filter((a) => a.accountType === typeFilter)
    }

    setDisplayedAccounts(filtered)
    setCurrentPage(1)
  }, [searchQuery, typeFilter, allAccounts])

  const totalPages = Math.max(1, Math.ceil(displayedAccounts.length / ITEMS_PER_PAGE))
  const paginatedAccounts = displayedAccounts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  )

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-amber-500 border-t-transparent"></div>
          <p className="text-white font-medium">Loading accounts...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-in-scale">
      {/* Page Header */}
      <div className="animate-slide-in-up">
        <h1 className="text-3xl font-bold tracking-tight text-white md:text-4xl">Accounts</h1>
        <p className="text-slate-400 text-base md:text-lg">
          Monitor and manage all bank accounts across the system
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 animate-slide-in-up">
        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Total Accounts</CardTitle>
            <div className="p-2 bg-gradient-to-r from-green-500/20 to-emerald-500/20 rounded-lg">
              <CreditCard className="h-5 w-5 text-green-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-white mb-1">{totalAccounts}</div>
            <p className="text-xs text-slate-400 flex items-center">
              <TrendingUp className="h-3 w-3 mr-1 text-green-400" />
              {checkingCount} checking &middot; {savingsCount} savings
            </p>
          </CardContent>
        </Card>

        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Total Balance</CardTitle>
            <div className="p-2 bg-gradient-to-r from-amber-500/20 to-yellow-500/20 rounded-lg">
              <DollarSign className="h-5 w-5 text-amber-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-white mb-1">
              {formatCurrency(totalBalance)}
            </div>
            <p className="text-xs text-slate-400 flex items-center">
              <TrendingUp className="h-3 w-3 mr-1 text-green-400" />
              Across all accounts
            </p>
          </CardContent>
        </Card>

        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Average Balance</CardTitle>
            <div className="p-2 bg-gradient-to-r from-purple-500/20 to-pink-500/20 rounded-lg">
              <PieChart className="h-5 w-5 text-purple-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-white mb-1">
              {formatCurrency(avgBalance)}
            </div>
            <p className="text-xs text-slate-400 flex items-center">
              <PieChart className="h-3 w-3 mr-1 text-purple-400" />
              Per account average
            </p>
          </CardContent>
        </Card>

        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Type Split</CardTitle>
            <div className="p-2 bg-gradient-to-r from-sky-500/20 to-indigo-500/20 rounded-lg">
              <CreditCard className="h-5 w-5 text-sky-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2 mb-1">
              <span className="text-lg font-bold text-white">{checkingCount}</span>
              <span className="text-xs text-slate-400">checking</span>
              <span className="text-slate-600">|</span>
              <span className="text-lg font-bold text-white">{savingsCount}</span>
              <span className="text-xs text-slate-400">savings</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-700 overflow-hidden">
              {totalAccounts > 0 && (
                <div
                  className="h-full bg-gradient-to-r from-green-500 to-emerald-500 rounded-full"
                  style={{ width: `${(checkingCount / totalAccounts) * 100}%` }}
                />
              )}
            </div>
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
                  placeholder="Search by account #, user name, or type..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-800/60 border-slate-600 pl-9 text-white placeholder:text-slate-500"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { value: "all", label: "All" },
                  { value: "checking", label: "Checking" },
                  { value: "savings", label: "Savings" },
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
                    onClick={() => setTypeFilter(tab.value as "all" | "checking" | "savings")}
                  >
                    {tab.label}
                  </Button>
                ))}
              </div>

              <span className="hidden sm:inline text-xs text-slate-500 shrink-0">
                {displayedAccounts.length} account{displayedAccounts.length !== 1 ? "s" : ""}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-3 animate-slide-in-up">
        {paginatedAccounts.length === 0 ? (
          <div className="text-center py-10">
            <CreditCard className="mx-auto h-16 w-16 text-slate-600 opacity-50" />
            <p className="mt-4 text-slate-400 font-medium">No accounts found</p>
            <p className="text-sm text-slate-500">
              {searchQuery ? "Try a different search term" : "Accounts will appear once users register"}
            </p>
          </div>
        ) : (
          paginatedAccounts.map((acct) => (
            <div
              key={acct.id}
              onClick={() => {
                setSelectedAccount(acct)
                setDetailDialogOpen(true)
              }}
              className="rounded-lg bg-slate-800/40 border border-slate-700/50 p-4 transition-all hover:bg-slate-800/60 hover:border-amber-500/30 cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-white text-sm capitalize">
                  {acct.accountType}
                </span>
                <span className="text-sm font-bold text-amber-400">{formatCurrency(acct.balance)}</span>
              </div>
              <div className="text-xs text-slate-500 truncate mb-1">
                              {(acct.userName || acct.userEmail) && (
                                              <>{getUserDisplayName(acct)}</>
                              )}
              </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] text-slate-600 font-mono">Acct #: {acct.accountNumber}</span>
                              <span className="text-[10px] text-amber-500/70">Tap to view &rarr;</span>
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
                  <TableHead className="text-slate-400 text-xs font-semibold">Account #</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold">User</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold">Type</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold">Balance</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold">Created</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedAccounts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-10 text-slate-500">
                      No accounts found
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedAccounts.map((acct) => (
                    <TableRow key={acct.id} className="border-slate-700/30 hover:bg-slate-800/40">
                      <TableCell className="text-[11px] text-slate-400 font-mono">
                                          {acct.accountNumber}
                      </TableCell>
                                        <TableCell className="text-sm text-white">{getUserDisplayName(acct)}</TableCell>
                      <TableCell>
                        {acct.accountType === "checking" ? (
                          <Badge variant="default" className="text-[11px]">Checking</Badge>
                        ) : (
                          <Badge variant="warning" className="text-[11px]">Savings</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm font-mono text-amber-400 font-semibold">
                        {formatCurrency(acct.balance)}
                      </TableCell>
                      <TableCell className="text-xs text-slate-400 whitespace-nowrap">
                        {acct.createdAt ? formatDate(acct.createdAt) : "N/A"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-slate-400 hover:text-white hover:bg-slate-800"
                          onClick={() => {
                            setSelectedAccount(acct)
                            setDetailDialogOpen(true)
                          }}
                        >
                          <Eye className="h-4 w-4" />
                          <span className="sr-only">View account details</span>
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

      {/* Account Detail Dialog */}
      {detailDialogOpen && selectedAccount && (
        <AppModal
          open={detailDialogOpen}
          onOpenChange={(open) => { if (!open) { setDetailDialogOpen(false); setSelectedAccount(null) }}}
          size="md"
          className="bg-slate-900 border-slate-700 text-white"
          title={
            <span className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-green-400" />
              Account Details
            </span>
          }
          description={`${selectedAccount.accountType === "checking" ? "Checking" : "Savings"} account overview`}
        >
            <div className="space-y-4">
              <div className="rounded-lg bg-slate-800/50 p-4 space-y-2">
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Account Info</h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Account ID</p>
                    <p className="text-slate-400 text-xs font-mono break-all">{selectedAccount.id}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Type</p>
                    <p className="capitalize text-white">{selectedAccount.accountType}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Balance</p>
                    <p className="text-amber-400 font-bold text-lg">{formatCurrency(selectedAccount.balance)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Created</p>
                    <p className="text-white">{selectedAccount.createdAt ? formatDate(selectedAccount.createdAt) : "N/A"}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-[10px] text-slate-500 uppercase">Owned By</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Users className="h-4 w-4 text-blue-400" />
                      <span className="text-white">{getUserDisplayName(selectedAccount)}</span>
                    </div>
                                          <p className="text-[10px] text-slate-500 mt-0.5">Email: {selectedAccount.userEmail}</p>
                  </div>
                </div>
              </div>

                                <div className="rounded-lg bg-slate-800/50 p-4 space-y-2">
                                  <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Bank Details</h4>
                                  <div className="grid grid-cols-2 gap-3 text-sm">
                                    <div className="col-span-2">
                                      <p className="text-[10px] text-slate-500 uppercase">Account Number</p>
                                      <p className="text-white font-mono break-all">{selectedAccount.accountNumber}</p>
                                    </div>
                                    <div className="col-span-2">
                                      <p className="text-[10px] text-slate-500 uppercase">IBAN</p>
                                      <p className="text-white font-mono break-all">{selectedAccount.formattedIban || selectedAccount.iban || "—"}</p>
                                    </div>
                                    <div>
                                      <p className="text-[10px] text-slate-500 uppercase">BIC / SWIFT</p>
                                      <p className="text-white font-mono">{selectedAccount.bic || "—"}</p>
                                    </div>
                                    <div>
                                      <p className="text-[10px] text-slate-500 uppercase">Sort Code</p>
                                      <p className="text-white font-mono">{selectedAccount.sortCode || "—"}</p>
                                    </div>
                                    <div>
                                      <p className="text-[10px] text-slate-500 uppercase">Currency</p>
                                      <p className="text-white">{selectedAccount.currency || "EUR"}</p>
                                    </div>
                                    <div>
                                      <p className="text-[10px] text-slate-500 uppercase">User ID</p>
                                      <p className="text-slate-400 text-xs font-mono break-all">{selectedAccount.userId || "—"}</p>
                                    </div>
                                  </div>
                                </div>
                              </div>
        </AppModal>
      )}
    </div>
  )
}
