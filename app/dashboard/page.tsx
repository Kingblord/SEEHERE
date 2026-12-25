"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { AccountCard } from "@/components/account-card"
import { RecentTransactions } from "@/components/recent-transactions"
import { NotificationPermissionPrompt } from "@/components/notification-permission-prompt"
import { db } from "@/lib/firebase"
import { safeGetDoc } from "@/lib/safe-doc"
import { collection, query, where, getDocs, doc } from "firebase/firestore"
import { QuickTransfer } from "@/components/quick-transfer"
import {
  TrendingUp,
  DollarSign,
  CreditCard,
  ArrowUpRight,
  ArrowDownLeft,
  PiggyBank,
  LayoutDashboard,
  FileText,
  ArrowLeftRight,
} from "lucide-react"

// Import our auth utility
import { getCurrentUser } from "@/lib/auth-utils"
import { convertCurrency, fetchExchangeRates } from "@/lib/currency-converter"
import { formatCompactCurrency, DEFAULT_CURRENCY } from "@/lib/user-preferences"

interface Account {
  id: string
  accountType: string
  accountNumber: string
  balance: number
  currency: string
  isActive?: boolean
}

interface DashboardStats {
  totalBalance: number
  monthlyIncome: number
  monthlyExpenses: number
  accountsCount: number
  transactionsCount: number
}

interface CategorySlice {
  name: string
  amount: number
}

const CATEGORY_PALETTE = [
  "from-purple-500 to-pink-500",
  "from-orange-500 to-red-500",
  "from-blue-500 to-cyan-500",
  "from-emerald-500 to-teal-500",
  "from-amber-400 to-yellow-500",
]

export default function DashboardPage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [userName, setUserName] = useState("")
  const [preferredCurrency, setPreferredCurrency] = useState(DEFAULT_CURRENCY)
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<DashboardStats>({
    totalBalance: 0,
    monthlyIncome: 0,
    monthlyExpenses: 0,
    accountsCount: 0,
    transactionsCount: 0,
  })
  const [categorySeries, setCategorySeries] = useState<CategorySlice[]>([])

  // Replace the useEffect that fetches user data with this updated version
  useEffect(() => {
    const fetchUserData = async () => {
      const user = getCurrentUser()

      if (!user) {
        setLoading(false)
        return
      }

      try {
        const userDocRef = doc(db, "users", user.uid)
        const userSnapshot = await safeGetDoc(userDocRef, "users")
        let displayCurrency: string = DEFAULT_CURRENCY
        if (userSnapshot.exists()) {
          const userData = userSnapshot.data()!
          const fullName = `${userData.firstName || ""} ${userData.lastName || ""}`.trim()
          setUserName(fullName || user.displayName || user.email || "")
          displayCurrency = userData.settings?.currency || DEFAULT_CURRENCY
        } else {
          setUserName(user.displayName || user.email || "")
        }
        setPreferredCurrency(displayCurrency)
        const rates = await fetchExchangeRates()

        // Fetch accounts
        const accountsQuery = query(collection(db, "accounts"), where("userId", "==", user.uid))
        const accountsSnapshot = await getDocs(accountsQuery)
        const accountsList: Account[] = []
        let totalBalance = 0

        accountsSnapshot.forEach((doc) => {
          const raw = doc.data()
          const accountData: Account = {
            id: doc.id,
            accountType: raw.accountType || "checking",
            accountNumber: raw.accountNumber || "",
            balance: Number(raw.balance) || 0,
            // Fall back to the display currency so a missing field can't trigger bogus FX
            currency: raw.currency || displayCurrency,
            isActive: raw.isActive !== false,
          }
          accountsList.push(accountData)
          totalBalance += convertCurrency(accountData.balance, accountData.currency, displayCurrency, rates)
        })

        // Fetch transactions for monthly stats
        const transactionsQuery = query(collection(db, "transactions"), where("userId", "==", user.uid))
        const transactionsSnapshot = await getDocs(transactionsQuery)

        let monthlyIncome = 0
        let monthlyExpenses = 0
        let transactionsCount = 0
        const categoryTotals = new Map<string, number>()
        const currentMonth = new Date().getMonth()
        const currentYear = new Date().getFullYear()

        transactionsSnapshot.forEach((doc) => {
          const transaction = doc.data()
          const transactionDate: Date | null =
            typeof transaction.date?.toDate === "function"
              ? transaction.date.toDate()
              : typeof transaction.createdAt?.toDate === "function"
                ? transaction.createdAt.toDate()
                : null

          if (
            transactionDate &&
            transactionDate.getMonth() === currentMonth &&
            transactionDate.getFullYear() === currentYear
          ) {
            transactionsCount += 1
            const amount = Number(transaction.amount) || 0
            const currency = transaction.currency || displayCurrency
            const converted = convertCurrency(amount, currency, displayCurrency, rates)
            if (transaction.type === "deposit") {
              monthlyIncome += converted
            } else if (transaction.type === "withdrawal" || transaction.type === "transfer") {
              monthlyExpenses += converted
              const categoryName =
                (typeof transaction.category === "string" && transaction.category.trim()) || "Other"
              categoryTotals.set(categoryName, (categoryTotals.get(categoryName) || 0) + converted)
            }
          }
        })

        const topCategories = Array.from(categoryTotals.entries())
          .map(([name, amount]) => ({ name, amount }))
          .sort((a, b) => b.amount - a.amount)
          .slice(0, 5)

        setAccounts(accountsList)
        setCategorySeries(topCategories)
        setStats({
          totalBalance,
          accountsCount: accountsList.length,
          monthlyIncome,
          monthlyExpenses,
          transactionsCount,
        })
      } catch (error) {
        console.error("Error fetching data:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchUserData()
  }, [])

  const formatCurrency = (amount: number) => {
    return formatCompactCurrency(amount, preferredCurrency)
  }

  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return "Good morning"
    if (hour < 17) return "Good afternoon"
    return "Good evening"
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-amber-500 border-t-transparent"></div>
          <p className="text-slate-600 dark:text-slate-400 font-medium">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8 animate-slide-in-up">
      {/* Welcome Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-8 text-white shadow-2xl">
        <div className="absolute inset-0 bg-gradient-to-r from-amber-500/10 to-yellow-500/10"></div>
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-amber-400/20 to-yellow-500/20 rounded-full -translate-y-32 translate-x-32 blur-3xl"></div>
        <div className="relative">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-4xl font-black tracking-tight mb-2">
                {getGreeting()}, {userName.split(" ")[0] || "User"}! 👋
              </h1>
              <p className="text-slate-300 text-lg font-medium">Welcome back to your CapitalBridge Bank dashboard</p>
            </div>
            <div className="text-right">
              <p className="text-slate-400 text-sm font-medium">Today</p>
              <p className="text-2xl font-bold text-amber-400">
                {new Date().toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-8">
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-500/20 rounded-lg">
                  <DollarSign className="h-5 w-5 text-emerald-400" />
                </div>
                <div>
                  <p className="text-slate-300 text-sm font-medium">Total Balance</p>
                  <p className="text-2xl font-bold text-white">{formatCurrency(stats.totalBalance)}</p>
                </div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-500/20 rounded-lg">
                  <ArrowDownLeft className="h-5 w-5 text-blue-400" />
                </div>
                <div>
                  <p className="text-slate-300 text-sm font-medium">Monthly Income</p>
                  <p className="text-2xl font-bold text-white">{formatCurrency(stats.monthlyIncome)}</p>
                </div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-500/20 rounded-lg">
                  <ArrowUpRight className="h-5 w-5 text-red-400" />
                </div>
                <div>
                  <p className="text-slate-300 text-sm font-medium">Monthly Expenses</p>
                  <p className="text-2xl font-bold text-white">{formatCurrency(stats.monthlyExpenses)}</p>
                </div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-500/20 rounded-lg">
                  <CreditCard className="h-5 w-5 text-amber-400" />
                </div>
                <div>
                  <p className="text-slate-300 text-sm font-medium">Active Accounts</p>
                  <p className="text-2xl font-bold text-white">{stats.accountsCount}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <NotificationPermissionPrompt />

      <Tabs defaultValue="overview" className="space-y-8">
        <TabsList className="glass-card p-1 h-12">
          <TabsTrigger
            value="overview"
            className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-400 data-[state=active]:to-yellow-500 data-[state=active]:text-black font-semibold rounded-lg px-6"
          >
            <LayoutDashboard className="h-4 w-4 mr-2" />
            Overview
          </TabsTrigger>
          <TabsTrigger
            value="analytics"
            className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-400 data-[state=active]:to-yellow-500 data-[state=active]:text-black font-semibold rounded-lg px-6"
          >
            <TrendingUp className="h-4 w-4 mr-2" />
            Analytics
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-8">
          {/* Accounts Grid */}
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Your Accounts</h2>
                <p className="text-slate-600 dark:text-slate-400">Manage your banking accounts</p>
              </div>
              <Badge
                variant="secondary"
                className="bg-gradient-to-r from-amber-100 to-yellow-100 dark:from-amber-900/30 dark:to-yellow-900/30 text-amber-700 dark:text-amber-400 font-semibold"
              >
                {accounts.length} Active
              </Badge>
            </div>
            {accounts.length > 0 ? (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {accounts.map((account, index) => (
                  <div key={account.id} style={{ animationDelay: `${index * 100}ms` }} className="animate-slide-in-up">
                    <AccountCard account={account} />
                  </div>
                ))}
              </div>
            ) : (
              <Card className="enhanced-card">
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <CreditCard className="h-16 w-16 text-slate-400 mb-4" />
                  <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-300 mb-2">No Accounts Found</h3>
                  <p className="text-slate-500 dark:text-slate-400 text-center">
                    You don't have any bank accounts yet. Contact support to set up your first account.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Main Content Grid */}
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-7">
            <Card className="enhanced-card lg:col-span-4 animate-slide-in-right">
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl font-bold text-slate-800 dark:text-white">
                      Recent Transactions
                    </CardTitle>
                    <CardDescription className="text-slate-600 dark:text-slate-400">
                      Your latest account activity
                    </CardDescription>
                  </div>
                  <div className="p-2 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg">
                    <FileText className="h-5 w-5 text-white" />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <RecentTransactions />
              </CardContent>
            </Card>

            <Card className="enhanced-card lg:col-span-3 animate-slide-in-right" style={{ animationDelay: "200ms" }}>
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl font-bold text-slate-800 dark:text-white">Quick Transfer</CardTitle>
                    <CardDescription className="text-slate-600 dark:text-slate-400">
                      Send money instantly
                    </CardDescription>
                  </div>
                  <div className="p-2 bg-gradient-to-br from-emerald-500 to-green-500 rounded-lg">
                    <ArrowLeftRight className="h-5 w-5 text-white" />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <QuickTransfer accounts={accounts} />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-8">
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-7">
            <Card className="enhanced-card lg:col-span-4 animate-fade-in-scale">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl font-bold text-slate-800 dark:text-white">
                      Cash Flow This Month
                    </CardTitle>
                    <CardDescription className="text-slate-600 dark:text-slate-400">
                      Money in versus money out
                    </CardDescription>
                  </div>
                  <div className="p-2 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg">
                    <TrendingUp className="h-5 w-5 text-white" />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {stats.monthlyIncome + stats.monthlyExpenses > 0 ? (
                  (() => {
                    const peak = Math.max(stats.monthlyIncome, stats.monthlyExpenses, 1)
                    const net = stats.monthlyIncome - stats.monthlyExpenses
                    return (
                      <>
                        <div className="space-y-4">
                          <div>
                            <div className="mb-1.5 flex items-center justify-between text-sm">
                              <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                                <ArrowDownLeft className="h-4 w-4 text-emerald-500" />
                                Money in
                              </span>
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                {formatCurrency(stats.monthlyIncome)}
                              </span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-700"
                                style={{ width: `${Math.min((stats.monthlyIncome / peak) * 100, 100)}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="mb-1.5 flex items-center justify-between text-sm">
                              <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                                <ArrowUpRight className="h-4 w-4 text-orange-500" />
                                Money out
                              </span>
                              <span className="font-semibold text-orange-600 dark:text-orange-400">
                                {formatCurrency(stats.monthlyExpenses)}
                              </span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-orange-500 to-red-500 transition-all duration-700"
                                style={{ width: `${Math.min((stats.monthlyExpenses / peak) * 100, 100)}%` }}
                              />
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                          <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Net flow</span>
                          <span
                            className={`text-lg font-bold ${
                              net >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-red-600 dark:text-red-400"
                            }`}
                          >
                            {net >= 0 ? "+" : "-"}
                            {formatCurrency(Math.abs(net))}
                          </span>
                        </div>
                      </>
                    )
                  })()
                ) : (
                  <div className="flex h-[240px] flex-col items-center justify-center gap-3 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-100 to-pink-100 dark:from-purple-900/30 dark:to-pink-900/30">
                      <TrendingUp className="h-8 w-8 text-purple-600 dark:text-purple-400" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-600 dark:text-slate-400">No activity this month</p>
                      <p className="text-sm text-slate-500 dark:text-slate-500">
                        Your cash flow appears once transactions are recorded
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="enhanced-card lg:col-span-3 animate-fade-in-scale" style={{ animationDelay: "200ms" }}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl font-bold text-slate-800 dark:text-white">
                      Spending Categories
                    </CardTitle>
                    <CardDescription className="text-slate-600 dark:text-slate-400">
                      Where your money goes
                    </CardDescription>
                  </div>
                  <div className="p-2 bg-gradient-to-br from-orange-500 to-red-500 rounded-lg">
                    <PiggyBank className="h-5 w-5 text-white" />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {categorySeries.length > 0 ? (
                  <div className="space-y-4">
                    {categorySeries.map((slice, index) => {
                      const share = stats.monthlyExpenses > 0 ? (slice.amount / stats.monthlyExpenses) * 100 : 0
                      return (
                        <div key={slice.name}>
                          <div className="mb-1.5 flex items-center justify-between text-sm">
                            <span className="font-medium capitalize text-slate-600 dark:text-slate-300">
                              {slice.name}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              {formatCurrency(slice.amount)}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${
                                CATEGORY_PALETTE[index % CATEGORY_PALETTE.length]
                              } transition-all duration-700`}
                              style={{ width: `${Math.min(share, 100)}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="flex h-[240px] flex-col items-center justify-center gap-3 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-100 to-red-100 dark:from-orange-900/30 dark:to-red-900/30">
                      <PiggyBank className="h-8 w-8 text-orange-600 dark:text-orange-400" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-600 dark:text-slate-400">No spending yet</p>
                      <p className="text-sm text-slate-500 dark:text-slate-500">
                        Categories are grouped from your outgoing transactions
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
