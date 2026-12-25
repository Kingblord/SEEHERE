"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Users, CreditCard, FileText, TrendingUp, DollarSign, PieChart, Activity } from "lucide-react"
import { safeGetDocs } from "@/lib/safe-doc"
import { formatCurrency } from "@/lib/admin-helpers"
import { Chart } from "@/components/ui/charts"

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalAccounts: 0,
    totalTransactions: 0,
    totalBalance: 0,
  })
  const [recentUsers, setRecentUsers] = useState<any[]>([])
  const [recentTransactions, setRecentTransactions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [accountTypeData, setAccountTypeData] = useState<any>(null)
  const [transactionVolumeData, setTransactionVolumeData] = useState<any>(null)

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Fetch total users via safeGetDocs
        const usersSnapshot = await safeGetDocs("users")
        const totalUsers = usersSnapshot.size

        // Parse recent users from safeGetDocs result
        const allUsers = usersSnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
          createdAt: doc.data()?.createdAt || null,
        }))
        // Sort by createdAt desc and take top 5
        allUsers.sort((a, b) => {
          const aTime = a.createdAt instanceof Date ? a.createdAt.getTime() : 0
          const bTime = b.createdAt instanceof Date ? b.createdAt.getTime() : 0
          return bTime - aTime
        })
        setRecentUsers(allUsers.slice(0, 5))

        // Fetch accounts via safeGetDocs
        const accountsSnapshot = await safeGetDocs("accounts")
        const totalAccounts = accountsSnapshot.size
        let totalBalance = 0
        accountsSnapshot.forEach((doc) => {
          totalBalance += doc.data()?.balance || 0
        })

        // Fetch transactions via safeGetDocs
        const transactionsSnapshot = await safeGetDocs("transactions")
        const totalTransactions = transactionsSnapshot.size

        // Parse recent transactions
        const allTransactions = transactionsSnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
          date: doc.data()?.date || null,
        }))
        allTransactions.sort((a, b) => {
          const aTime = a.date instanceof Date ? a.date.getTime() : 0
          const bTime = b.date instanceof Date ? b.date.getTime() : 0
          return bTime - aTime
        })
        setRecentTransactions(allTransactions.slice(0, 5))

        setStats({
          totalUsers,
          totalAccounts,
          totalTransactions,
          totalBalance,
        })

        // Fetch account type distribution for chart
        const accountTypes: Record<string, number> = {}
        accountsSnapshot.forEach((doc) => {
          const type = doc.data()?.accountType || "checking"
          accountTypes[type] = (accountTypes[type] || 0) + 1
        })
        setAccountTypeData({
          labels: Object.keys(accountTypes).map((t) => t.charAt(0).toUpperCase() + t.slice(1)),
          datasets: [
            {
              label: "Accounts",
              data: Object.values(accountTypes),
            },
          ],
        })

        // Fetch transaction volume data
        const transactionTypes: Record<string, number> = { deposit: 0, withdrawal: 0, transfer: 0, payment: 0 }
        transactionsSnapshot.forEach((doc) => {
          const type = doc.data()?.type || "transfer"
          const amount = doc.data()?.amount || 0
          transactionTypes[type] = (transactionTypes[type] || 0) + amount
        })
        setTransactionVolumeData({
          labels: Object.keys(transactionTypes).map((t) => t.charAt(0).toUpperCase() + t.slice(1)),
          datasets: [
            {
              label: "Volume (€)",
              data: Object.values(transactionTypes),
              backgroundColor: [
                "rgba(34, 197, 94, 0.7)",
                "rgba(239, 68, 68, 0.7)",
                "rgba(59, 130, 246, 0.7)",
                "rgba(245, 158, 11, 0.7)",
              ],
            },
          ],
        })

        setLoading(false)
      } catch (error) {
        console.error("Error fetching dashboard data:", error)
        setLoading(false)
      }
    }

    fetchDashboardData()
  }, [])

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-amber-500 border-t-transparent"></div>
          <p className="text-white font-medium">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8 animate-fade-in-scale">
      <div className="animate-slide-in-up">
        <h1 className="text-4xl font-bold tracking-tight text-white mb-2">Admin Dashboard</h1>
        <p className="text-slate-400 text-lg">Overview of CapitalBridge Bank system and operations</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 animate-slide-in-up">
        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50 hover:shadow-xl hover:shadow-amber-500/10 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Total Users</CardTitle>
            <div className="p-2 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 rounded-lg">
              <Users className="h-5 w-5 text-blue-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white mb-1">{stats.totalUsers}</div>
            <p className="text-xs text-slate-400 flex items-center">
              <TrendingUp className="h-3 w-3 mr-1 text-green-400" />
              Registered users
            </p>
          </CardContent>
        </Card>

        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50 hover:shadow-xl hover:shadow-amber-500/10 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Total Accounts</CardTitle>
            <div className="p-2 bg-gradient-to-r from-green-500/20 to-emerald-500/20 rounded-lg">
              <CreditCard className="h-5 w-5 text-green-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white mb-1">{stats.totalAccounts}</div>
            <p className="text-xs text-slate-400 flex items-center">
              <TrendingUp className="h-3 w-3 mr-1 text-green-400" />
              Active bank accounts
            </p>
          </CardContent>
        </Card>

        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50 hover:shadow-xl hover:shadow-amber-500/10 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Total Transactions</CardTitle>
            <div className="p-2 bg-gradient-to-r from-purple-500/20 to-pink-500/20 rounded-lg">
              <FileText className="h-5 w-5 text-purple-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white mb-1">{stats.totalTransactions}</div>
            <p className="text-xs text-slate-400 flex items-center">
              <TrendingUp className="h-3 w-3 mr-1 text-green-400" />
              Processed transactions
            </p>
          </CardContent>
        </Card>

        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50 hover:shadow-xl hover:shadow-amber-500/10 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Total Balance</CardTitle>
            <div className="p-2 bg-gradient-to-r from-amber-500/20 to-yellow-500/20 rounded-lg">
              <DollarSign className="h-5 w-5 text-amber-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white mb-1">{formatCurrency(stats.totalBalance)}</div>
            <p className="text-xs text-slate-400 flex items-center">
              <TrendingUp className="h-3 w-3 mr-1 text-green-400" />
              Across all accounts
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid gap-6 md:grid-cols-2 animate-slide-in-up">
        {accountTypeData && (
          <Chart
            title="Account Type Distribution"
            description="Breakdown of bank accounts by type"
            type="doughnut"
            data={accountTypeData}
            height={280}
            className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50"
          />
        )}
        {transactionVolumeData && (
          <Chart
            title="Transaction Volume by Type"
            description="Total transaction value grouped by type"
            type="bar"
            data={transactionVolumeData}
            height={280}
            className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50"
          />
        )}
      </div>

      <Tabs defaultValue="overview" className="space-y-6 animate-slide-in-right">
        <TabsList className="bg-slate-800/50 border border-slate-700/50">
          <TabsTrigger
            value="overview"
            className="data-[state=active]:bg-amber-500/20 data-[state=active]:text-amber-400"
          >
            Overview
          </TabsTrigger>
          <TabsTrigger value="users" className="data-[state=active]:bg-amber-500/20 data-[state=active]:text-amber-400">
            Recent Users
          </TabsTrigger>
          <TabsTrigger
            value="transactions"
            className="data-[state=active]:bg-amber-500/20 data-[state=active]:text-amber-400"
          >
            Recent Transactions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
            <Card className="lg:col-span-4 enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
              <CardHeader>
                <CardTitle className="text-white flex items-center">
                  <Users className="mr-2 h-5 w-5 text-blue-400" />
                  Recent Users
                </CardTitle>
                <CardDescription className="text-slate-400">New users who recently joined CapitalBridge Bank</CardDescription>
              </CardHeader>
              <CardContent>
                {recentUsers.length === 0 ? (
                  <div className="text-center py-8">
                    <Users className="mx-auto h-16 w-16 text-slate-600 opacity-50" />
                    <p className="mt-4 text-slate-400 font-medium">No users found</p>
                    <p className="text-sm text-slate-500">Users will appear here once they register</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {recentUsers.map((user) => (
                      <div
                        key={user.id}
                        className="flex items-center gap-4 p-3 rounded-lg bg-slate-800/30 hover:bg-slate-800/50 transition-colors"
                      >
                        <div className="rounded-full bg-gradient-to-r from-blue-500/20 to-cyan-500/20 p-3 text-blue-400">
                          <Users className="h-4 w-4" />
                        </div>
                        <div className="flex-1 space-y-1">
                          <p className="text-sm font-medium leading-none text-white">
                            {user.firstName} {user.lastName}
                          </p>
                          <p className="text-xs text-slate-400">{user.email}</p>
                        </div>
                        <div className="text-xs text-slate-500">
                          {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "N/A"}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-3 enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
              <CardHeader>
                <CardTitle className="text-white flex items-center">
                  <FileText className="mr-2 h-5 w-5 text-purple-400" />
                  Recent Transactions
                </CardTitle>
                <CardDescription className="text-slate-400">Latest financial activities</CardDescription>
              </CardHeader>
              <CardContent>
                {recentTransactions.length === 0 ? (
                  <div className="text-center py-8">
                    <FileText className="mx-auto h-16 w-16 text-slate-600 opacity-50" />
                    <p className="mt-4 text-slate-400 font-medium">No transactions found</p>
                    <p className="text-sm text-slate-500">Transactions will appear here once users start banking</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {recentTransactions.map((transaction) => (
                      <div
                        key={transaction.id}
                        className="flex items-center gap-4 p-3 rounded-lg bg-slate-800/30 hover:bg-slate-800/50 transition-colors"
                      >
                        <div
                          className={`rounded-full p-2 ${
                            transaction.type === "deposit"
                              ? "bg-green-500/20 text-green-400"
                              : "bg-red-500/20 text-red-400"
                          }`}
                        >
                          <FileText className="h-4 w-4" />
                        </div>
                        <div className="flex-1 space-y-1">
                          <p className="text-sm font-medium leading-none text-white">{transaction.description}</p>
                          <p className="text-xs text-slate-400">
                            {transaction.date ? new Date(transaction.date).toLocaleDateString() : "N/A"}
                          </p>
                        </div>
                        <div
                          className={`text-sm font-medium ${
                            transaction.type === "deposit" ? "text-green-400" : "text-white"
                          }`}
                        >
                          {transaction.type === "deposit" ? "+" : "-"}
                          {formatCurrency(transaction.amount, transaction.currency)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="users" className="space-y-6">
          <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
            <CardHeader>
              <CardTitle className="text-white">Recent Users</CardTitle>
              <CardDescription className="text-slate-400">New users who recently joined CapitalBridge Bank</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="enhanced-table">
                <div className="relative w-full overflow-auto">
                  <table className="w-full caption-bottom text-sm">
                    <thead className="table-header">
                      <tr className="border-b border-slate-700">
                        <th className="h-12 px-4 text-left align-middle font-medium text-slate-300">Name</th>
                        <th className="h-12 px-4 text-left align-middle font-medium text-slate-300">Email</th>
                        <th className="h-12 px-4 text-left align-middle font-medium text-slate-300">Joined</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentUsers.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="p-8 text-center text-slate-400">
                            <Users className="mx-auto h-12 w-12 text-slate-600 opacity-50 mb-2" />
                            No users found
                          </td>
                        </tr>
                      ) : (
                        recentUsers.map((user) => (
                          <tr key={user.id} className="table-row hover:bg-slate-800/30">
                            <td className="p-4 align-middle text-white">
                              {user.firstName} {user.lastName}
                            </td>
                            <td className="p-4 align-middle text-slate-300">{user.email}</td>
                            <td className="p-4 align-middle text-slate-400">
                              {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "N/A"}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions" className="space-y-6">
          <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
            <CardHeader>
              <CardTitle className="text-white">Recent Transactions</CardTitle>
              <CardDescription className="text-slate-400">Latest financial activities</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="enhanced-table">
                <div className="relative w-full overflow-auto">
                  <table className="w-full caption-bottom text-sm">
                    <thead className="table-header">
                      <tr className="border-b border-slate-700">
                        <th className="h-12 px-4 text-left align-middle font-medium text-slate-300">Type</th>
                        <th className="h-12 px-4 text-left align-middle font-medium text-slate-300">Description</th>
                        <th className="h-12 px-4 text-left align-middle font-medium text-slate-300">Date</th>
                        <th className="h-12 px-4 text-right align-middle font-medium text-slate-300">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentTransactions.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-8 text-center text-slate-400">
                            <FileText className="mx-auto h-12 w-12 text-slate-600 opacity-50 mb-2" />
                            No transactions found
                          </td>
                        </tr>
                      ) : (
                        recentTransactions.map((transaction) => (
                          <tr key={transaction.id} className="table-row hover:bg-slate-800/30">
                            <td className="p-4 align-middle">
                              <span className="capitalize text-white">{transaction.type}</span>
                            </td>
                            <td className="p-4 align-middle text-slate-300">{transaction.description}</td>
                            <td className="p-4 align-middle text-slate-400">
                              {transaction.date ? new Date(transaction.date).toLocaleDateString() : "N/A"}
                            </td>
                            <td
                              className={`p-4 align-middle text-right font-medium ${
                                transaction.type === "deposit" ? "text-green-400" : "text-white"
                              }`}
                            >
                              {transaction.type === "deposit" ? "+" : "-"}
                              {formatCurrency(transaction.amount, transaction.currency)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
