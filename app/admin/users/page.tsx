"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AppModal, AppConfirm, AppSelect } from "@/components/ui/app-shell"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"
import { safeGetDoc, safeGetDocs } from "@/lib/safe-doc"
import { doc } from "firebase/firestore"
import { auth, db } from "@/lib/firebase"
import { formatCurrency, formatDate } from "@/lib/admin-helpers"
import { getUserDisplayName } from "@/lib/user-utils"
import { readPin, hasPin } from "@/lib/pin"
import { KYC_LABELS, getKycStatus } from "@/lib/access-control"
import {
  Users,
  Search,
  TrendingUp,
  UserPlus,
  ShieldCheck,
  ShieldX,
  UserCheck,
  Filter,
  Eye,
  MoreHorizontal,
  PiggyBank,
  KeyRound,
  Lock,
  Mail,
  Copy,
  Check,
  Ban,
  Snowflake,
  Trash2,
  UserCog,
  AlertTriangle,
} from "lucide-react"

const ITEMS_PER_PAGE = 10

interface UserData {
  id: string
  email: string
  createdAt: Date | null
  emailNotifications?: boolean
  isAdmin?: boolean
  phone?: string
  displayName?: string
  name: string
  isDisabled?: boolean
  isFrozen?: boolean
  isBlocked?: boolean
  kycStatus?: string
  tier?: string
  isKycSkipped?: boolean
}

interface AccountData {
  id: string
  userId: string
  accountType: string
  balance: number
  accountNumber?: string
  createdAt: Date | null
}

export default function AdminUsersPage() {
  const [allUsers, setAllUsers] = useState<UserData[]>([])
  const [displayedUsers, setDisplayedUsers] = useState<UserData[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [filterStatus, setFilterStatus] = useState<"all" | "admin" | "recent">("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [totalUsersStat, setTotalUsersStat] = useState(0)
  const [newThisMonth, setNewThisMonth] = useState(0)
  const [adminCount, setAdminCount] = useState(0)
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null)
  const [userAccounts, setUserAccounts] = useState<AccountData[]>([])
  const [userAccountsLoading, setUserAccountsLoading] = useState(false)
  const [detailDialogOpen, setDetailDialogOpen] = useState(false)
  const [actionInProgress, setActionInProgress] = useState(false)
  const [userRecord, setUserRecord] = useState<Record<string, any> | null>(null)
  const [credentialsLoading, setCredentialsLoading] = useState(false)
  const [pinRevealed, setPinRevealed] = useState(false)
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const [resetStatus, setResetStatus] = useState<"idle" | "sending" | "sent" | "error">("idle")
  const [confirmAction, setConfirmAction] = useState<{
    type: "block" | "unblock" | "freeze" | "unfreeze" | "delete"
    user: UserData
  } | null>(null)
  const [kycOverrideValue, setKycOverrideValue] = useState<string>("")

  useEffect(() => {
    const fetchData = async () => {
      try {
        const usersSnapshot = await safeGetDocs("users")
        const accountsSnapshot = await safeGetDocs("accounts")

        // Parse accounts
        const accountsMap: Record<string, AccountData[]> = {}
        let adminUsers = 0
        accountsSnapshot.forEach((doc) => {
          const data = doc.data()
          const acct: AccountData = {
            id: doc.id,
            userId: data?.userId || "",
            accountType: data?.accountType || "checking",
            balance: data?.balance || 0,
            createdAt: data?.createdAt || null,
          }
          const uid = acct.userId
          if (!accountsMap[uid]) accountsMap[uid] = []
          accountsMap[uid].push(acct)
          if (acct.accountType === "savings" || acct.accountType === "checking") {
            // count all accounts
          }
        })

        // Parse users
        const now = new Date()
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
        let newCount = 0

        const users: UserData[] = usersSnapshot.docs.map((doc) => {
          const data = doc.data()
          const createdAt = data?.createdAt || null
          const createdAtDate =
            createdAt instanceof Date
              ? createdAt
              : createdAt?.toDate
                  ? createdAt.toDate()
                  : null
          if (createdAtDate && createdAtDate >= monthStart) newCount++
          if (data?.isAdmin === true) adminUsers++
          return {
            id: doc.id,
            email: data?.email || "unknown@unknown.com",
            createdAt: createdAtDate,
            emailNotifications: data?.emailNotifications ?? true,
            isAdmin: data?.isAdmin === true,
            phone: data?.phone || undefined,
            displayName: data?.displayName || undefined,
            name: getUserDisplayName(data),
                    isDisabled: data?.isDisabled === true,
                    isFrozen: data?.isFrozen === true,
                    isBlocked: data?.isBlocked === true,
                    kycStatus: data?.kycStatus || data?.kyc?.status || "",
                    tier: data?.tier || "standard",
                    isKycSkipped: data?.isKycSkipped === true,
                  }
                })

        users.sort((a, b) => {
          const aTime = a.createdAt?.getTime() ?? 0
          const bTime = b.createdAt?.getTime() ?? 0
          return bTime - aTime
        })

        setAllUsers(users)
        setTotalUsersStat(users.length)
        setNewThisMonth(newCount)
        setAdminCount(adminUsers)
        setCurrentPage(1)
      } catch (error) {
        console.error("Error fetching users:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  // Apply search and filter
  useEffect(() => {
    let filtered = [...allUsers]

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (u) =>
          u.email.toLowerCase().includes(q) ||
          (u.displayName && u.displayName.toLowerCase().includes(q)) ||
          u.id.toLowerCase().includes(q),
      )
    }

    // Filter
    if (filterStatus === "admin") {
      filtered = filtered.filter((u) => u.isAdmin)
    } else if (filterStatus === "recent") {
      const monthStart = new Date()
      monthStart.setDate(1)
      monthStart.setHours(0, 0, 0, 0)
      filtered = filtered.filter((u) => u.createdAt && u.createdAt >= monthStart)
    }

    setDisplayedUsers(filtered)
    setCurrentPage(1)
  }, [searchQuery, filterStatus, allUsers])

  const totalPages = Math.max(1, Math.ceil(displayedUsers.length / ITEMS_PER_PAGE))
  const paginatedUsers = displayedUsers.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  )

  const openUserDetail = async (user: UserData) => {
    setSelectedUser(user)
    setDetailDialogOpen(true)
    setUserAccountsLoading(true)
    setCredentialsLoading(true)
    setUserRecord(null)
    setPinRevealed(false)
    setResetStatus("idle")

    try {
      const snapshot = await safeGetDoc(doc(db, "users", user.id), "users")
      setUserRecord(snapshot.exists() ? (snapshot.data() as Record<string, any>) : null)
    } catch (error) {
      console.error("Error fetching user record:", error)
      setUserRecord(null)
    } finally {
      setCredentialsLoading(false)
    }

    try {
      const accountsSnapshot = await safeGetDocs("accounts")
      const accounts: AccountData[] = []
      accountsSnapshot.forEach((doc) => {
        const data = doc.data()
        if (data?.userId === user.id) {
          accounts.push({
            id: doc.id,
            userId: user.id,
            accountType: data?.accountType || "checking",
            balance: data?.balance || 0,
                      accountNumber: data?.accountNumber || doc.id.slice(-6),
                      createdAt: data?.createdAt || null,
                    })
        }
      })
      setUserAccounts(accounts)
    } catch (error) {
      console.error("Error fetching user accounts:", error)
      setUserAccounts([])
    } finally {
      setUserAccountsLoading(false)
    }
  }

  const toggleAdminStatus = async (user: UserData) => {
    setActionInProgress(true)
    try {
      const { doc, getDoc, setDoc } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")
      const userRef = doc(db, "users", user.id)
      const userDoc = await getDoc(userRef)
      if (userDoc.exists()) {
        const currentAdmin = userDoc.data()?.isAdmin === true
        await setDoc(userRef, { isAdmin: !currentAdmin }, { merge: true })
        // Refresh local state
        setAllUsers((prev) =>
          prev.map((u) => (u.id === user.id ? { ...u, isAdmin: !currentAdmin } : u)),
        )
        if (selectedUser?.id === user.id) {
          setSelectedUser({ ...selectedUser, isAdmin: !currentAdmin })
        }
      }
    } catch (error) {
      console.error("Error toggling admin status:", error)
    } finally {
      setActionInProgress(false)
    }
  }

    const handleBlockUser = async (user: UserData, block: boolean) => {
      setActionInProgress(true)
      try {
        const { doc, setDoc } = await import("firebase/firestore")
        const { db } = await import("@/lib/firebase")
        await setDoc(doc(db, "users", user.id), { isBlocked: block, isDisabled: block }, { merge: true })
        setAllUsers((prev) =>
          prev.map((u) => (u.id === user.id ? { ...u, isBlocked: block, isDisabled: block } : u)),
        )
        if (selectedUser?.id === user.id) {
          setSelectedUser({ ...selectedUser, isBlocked: block, isDisabled: block })
        }
      } catch (error) {
        console.error("Error toggling block status:", error)
      } finally {
        setActionInProgress(false)
        setConfirmAction(null)
      }
    }

    const handleFreezeUser = async (user: UserData, freeze: boolean) => {
      setActionInProgress(true)
      try {
        const { doc, setDoc } = await import("firebase/firestore")
        const { db } = await import("@/lib/firebase")
        await setDoc(doc(db, "users", user.id), { isFrozen: freeze }, { merge: true })
        setAllUsers((prev) =>
          prev.map((u) => (u.id === user.id ? { ...u, isFrozen: freeze } : u)),
        )
        if (selectedUser?.id === user.id) {
          setSelectedUser({ ...selectedUser, isFrozen: freeze })
        }
      } catch (error) {
        console.error("Error toggling freeze status:", error)
      } finally {
        setActionInProgress(false)
        setConfirmAction(null)
      }
    }

    const handleDeleteUser = async (user: UserData) => {
      setActionInProgress(true)
      try {
        const { doc, deleteDoc } = await import("firebase/firestore")
        const { db } = await import("@/lib/firebase")
        await deleteDoc(doc(db, "users", user.id))
        setAllUsers((prev) => prev.filter((u) => u.id !== user.id))
        if (selectedUser?.id === user.id) {
          closeUserDetail()
        }
      } catch (error) {
        console.error("Error deleting user:", error)
      } finally {
        setActionInProgress(false)
        setConfirmAction(null)
      }
    }

    const handleKycOverride = async (user: UserData, newStatus: string) => {
      if (!newStatus) return
      setActionInProgress(true)
      try {
        const { doc, setDoc } = await import("firebase/firestore")
        const { db } = await import("@/lib/firebase")
        await setDoc(doc(db, "users", user.id), { kycStatus: newStatus, kyc: { status: newStatus } }, { merge: true })
        setAllUsers((prev) =>
          prev.map((u) => (u.id === user.id ? { ...u, kycStatus: newStatus } : u)),
        )
        if (selectedUser?.id === user.id) {
          setSelectedUser({ ...selectedUser, kycStatus: newStatus })
          setUserRecord((prev) => (prev ? { ...prev, kycStatus: newStatus, kyc: { ...(prev.kyc || {}), status: newStatus } } : prev))
        }
        setKycOverrideValue("")
      } catch (error) {
        console.error("Error overriding KYC status:", error)
      } finally {
        setActionInProgress(false)
      }
    }

  const handleCopy = async (value: string, field: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedField(field)
      setTimeout(() => setCopiedField(null), 1600)
    } catch (error) {
      console.error("Clipboard unavailable:", error)
    }
  }

  const handleSendPasswordReset = async () => {
    if (!selectedUser?.email) return
    setResetStatus("sending")
    try {
      const { sendPasswordResetEmail } = await import("firebase/auth")
      await sendPasswordResetEmail(auth, selectedUser.email)
      setResetStatus("sent")
    } catch (error) {
      console.error("Error sending password reset:", error)
      setResetStatus("error")
    }
  }

  const closeUserDetail = () => {
    setDetailDialogOpen(false)
    setSelectedUser(null)
    setUserAccounts([])
    setUserRecord(null)
    setPinRevealed(false)
    setResetStatus("idle")
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-amber-500 border-t-transparent"></div>
          <p className="text-white font-medium">Loading users...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-in-scale">
      {/* Page Header */}
      <div className="animate-slide-in-up">
        <h1 className="text-3xl font-bold tracking-tight text-white md:text-4xl">Users</h1>
        <p className="text-slate-400 text-base md:text-lg">
          Manage all registered bank users, view details, and control access
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 animate-slide-in-up">
        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Total Users</CardTitle>
            <div className="p-2 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 rounded-lg">
              <Users className="h-5 w-5 text-blue-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-white mb-1">{totalUsersStat}</div>
            <p className="text-xs text-slate-400 flex items-center">
              <TrendingUp className="h-3 w-3 mr-1 text-green-400" />
              Registered users
            </p>
          </CardContent>
        </Card>

        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">New This Month</CardTitle>
            <div className="p-2 bg-gradient-to-r from-green-500/20 to-emerald-500/20 rounded-lg">
              <UserPlus className="h-5 w-5 text-green-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-white mb-1">{newThisMonth}</div>
            <p className="text-xs text-slate-400 flex items-center">
              <TrendingUp className="h-3 w-3 mr-1 text-green-400" />
              Since {new Date().toLocaleString("en-US", { month: "long" })}
            </p>
          </CardContent>
        </Card>

        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Admins</CardTitle>
            <div className="p-2 bg-gradient-to-r from-amber-500/20 to-yellow-500/20 rounded-lg">
              <ShieldCheck className="h-5 w-5 text-amber-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-white mb-1">{adminCount}</div>
            <p className="text-xs text-slate-400 flex items-center">
              <ShieldCheck className="h-3 w-3 mr-1 text-amber-400" />
              Admin accounts
            </p>
          </CardContent>
        </Card>

        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Active Users</CardTitle>
            <div className="p-2 bg-gradient-to-r from-sky-500/20 to-indigo-500/20 rounded-lg">
              <UserCheck className="h-5 w-5 text-sky-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-white mb-1">
              {totalUsersStat - adminCount}
            </div>
            <p className="text-xs text-slate-400 flex items-center">
              <UserCheck className="h-3 w-3 mr-1 text-sky-400" />
              Standard accounts
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filter Bar */}
      <div className="animate-slide-in-up">
        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardContent>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              {/* Search */}
              <div className="relative w-full sm:w-auto sm:min-w-[240px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search by email, name, or ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-800/60 border-slate-600 pl-9 text-white placeholder:text-slate-500"
                />
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap gap-2">
                {[
                  { value: "all", label: "All" },
                  { value: "admin", label: "Admins" },
                  { value: "recent", label: "Recent" },
                ].map((tab) => (
                  <Button
                    key={tab.value}
                    variant={filterStatus === tab.value ? "default" : "ghost"}
                    size="sm"
                    className={
                      filterStatus === tab.value
                        ? "bg-amber-500 text-black"
                        : "text-slate-400 hover:text-white hover:bg-slate-800"
                    }
                    onClick={() => setFilterStatus(tab.value as "all" | "admin" | "recent")}
                  >
                    {tab.label}
                  </Button>
                ))}
              </div>

              <span className="hidden sm:inline text-xs text-slate-500 shrink-0">
                {displayedUsers.length} user{displayedUsers.length !== 1 ? "s" : ""}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Users List - Mobile Card View */}
      <div className="md:hidden space-y-3 animate-slide-in-up">
        {paginatedUsers.length === 0 ? (
          <div className="text-center py-10">
            <Users className="mx-auto h-16 w-16 text-slate-600 opacity-50" />
            <p className="mt-4 text-slate-400 font-medium">No users found</p>
            <p className="text-sm text-slate-500">
              {searchQuery
                ? "Try a different search term"
                : "Users will appear here once they register"}
            </p>
          </div>
        ) : (
          paginatedUsers.map((user) => (
            <div
              key={user.id}
              onClick={() => openUserDetail(user)}
              className="rounded-lg bg-slate-800/40 border border-slate-700/50 p-4 transition-all hover:bg-slate-800/60 hover:border-amber-500/30 cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-white text-sm truncate max-w-[180px]">
                                  {user.name}
                </span>
                <div className="flex gap-1.5">
                  {user.isAdmin ? (
                    <Badge variant="warning" className="text-[10px] px-1.5 py-0.5">
                      Admin
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5">
                      User
                    </Badge>
                  )}
                </div>
              </div>
              <div className="text-xs text-slate-500 truncate mb-1">{user.email}</div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-600">
                  Joined {user.createdAt ? formatDate(user.createdAt) : "N/A"}
                </span>
                              <div className="flex items-center gap-2">
                                <Link
                                  href={`/admin/funding?user=${user.id}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 rounded-md bg-emerald-700/30 border border-emerald-700/40 px-2 py-1 text-[10px] font-medium text-emerald-300 hover:bg-emerald-700/50"
                                >
                                  <PiggyBank className="h-3 w-3" />
                                  Fund
                                </Link>
                                <span className="text-[10px] text-amber-500/70">Tap to view &rarr;</span>
                              </div>
                            </div>
            </div>
          ))
        )}
      </div>

      {/* Users List - Desktop Table View */}
      <div className="hidden md:block animate-slide-in-up">
        <Card className="enhanced-card bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-slate-700/50">
                  <TableHead className="text-slate-400 text-xs font-semibold">User ID</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold">Email</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold">Name</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold">Role</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold">Joined</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold">Notifications</TableHead>
                  <TableHead className="text-slate-400 text-xs font-semibold text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-10 text-slate-500">
                      No users found
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedUsers.map((user) => (
                    <TableRow key={user.id} className="border-slate-700/30 hover:bg-slate-800/40">
                      <TableCell className="text-[11px] text-slate-400 font-mono">
                        {user.id.slice(0, 8)}...
                      </TableCell>
                      <TableCell className="text-sm text-white">{user.email}</TableCell>
                      <TableCell className="text-sm text-slate-300">
                        {user.name || <span className="text-slate-500 italic">—</span>}
                      </TableCell>
                      <TableCell>
                        {user.isAdmin ? (
                          <Badge variant="warning" className="text-[11px]">
                            Admin
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[11px]">
                            User
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-slate-400 whitespace-nowrap">
                        {user.createdAt ? formatDate(user.createdAt) : "N/A"}
                      </TableCell>
                      <TableCell>
                        {user.emailNotifications !== false ? (
                          <Badge variant="default" className="text-[11px]">
                            Enabled
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[11px] text-slate-500">
                            Disabled
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                                              <div className="flex items-center justify-end gap-1.5">
                                                <Link
                                                  href={`/admin/funding?user=${user.id}`}
                                                  className="inline-flex items-center gap-1 rounded-md bg-emerald-700/30 border border-emerald-700/40 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-700/50"
                                                >
                                                  <PiggyBank className="h-3.5 w-3.5" />
                                                  Fund
                                                </Link>
                                                                      {user.isBlocked ? (
                                                                        <Button
                                                                          variant="ghost"
                                                                          size="icon"
                                                                          className="h-7 w-7 text-green-400 hover:text-green-300 hover:bg-slate-800"
                                                                          onClick={() => handleBlockUser(user, false)}
                                                                          title="Unblock user"
                                                                        >
                                                                          <ShieldCheck className="h-3.5 w-3.5" />
                                                                        </Button>
                                                                      ) : (
                                                                        <Button
                                                                          variant="ghost"
                                                                          size="icon"
                                                                          className="h-7 w-7 text-red-400 hover:text-red-300 hover:bg-slate-800"
                                                                          onClick={() => setConfirmAction({ type: "block", user })}
                                                                          title="Block user"
                                                                        >
                                                                          <Ban className="h-3.5 w-3.5" />
                                                                        </Button>
                                                                      )}
                                                                      {user.isFrozen ? (
                                                                        <Button
                                                                          variant="ghost"
                                                                          size="icon"
                                                                          className="h-7 w-7 text-amber-400 hover:text-amber-300 hover:bg-slate-800"
                                                                          onClick={() => handleFreezeUser(user, false)}
                                                                          title="Unfreeze user"
                                                                        >
                                                                          <Snowflake className="h-3.5 w-3.5" />
                                                                        </Button>
                                                                      ) : (
                                                                        <Button
                                                                          variant="ghost"
                                                                          size="icon"
                                                                          className="h-7 w-7 text-blue-400 hover:text-blue-300 hover:bg-slate-800"
                                                                          onClick={() => setConfirmAction({ type: "freeze", user })}
                                                                          title="Freeze user"
                                                                        >
                                                                          <Snowflake className="h-3.5 w-3.5" />
                                                                        </Button>
                                                                      )}
                                                                      <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="h-8 w-8 text-slate-400 hover:text-white hover:bg-slate-800"
                                                                        onClick={() => openUserDetail(user)}
                                                                      >
                                                                        <Eye className="h-4 w-4" />
                                                                        <span className="sr-only">View user details</span>
                                                                      </Button>
                                                                    </div>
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

          <span className="text-xs text-slate-400">
            Page {currentPage} of {totalPages}
          </span>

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

      {/* User Detail Dialog */}
      {detailDialogOpen && selectedUser && (
        <AppModal
          open={detailDialogOpen}
          onOpenChange={(open) => { if (!open) closeUserDetail() }}
          size="md"
          className="bg-slate-900 border-slate-700 text-white"
          title={<span className="flex items-center gap-2 text-lg font-semibold"><Users className="h-5 w-5 text-blue-400" />User Details</span>}
          description={<span className="text-slate-400 text-sm">Detailed information and account management</span>}
        >

            <div className="space-y-4">
              {/* User Info */}
              <div className="rounded-lg bg-slate-800/50 p-4 space-y-2">
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Account Info</h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Email</p>
                    <p className="text-white font-medium break-all">{selectedUser.email}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Name</p>
                    <p className="text-white font-medium">{selectedUser.name}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">User ID</p>
                    <p className="text-slate-400 text-xs font-mono break-all">{selectedUser.id}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Joined</p>
                    <p className="text-white">{selectedUser.createdAt ? formatDate(selectedUser.createdAt) : "N/A"}</p>
                  </div>
                  {selectedUser.phone && (
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">Phone</p>
                      <p className="text-white">{selectedUser.phone}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Role</p>
                    <p>
                      {selectedUser.isAdmin ? (
                        <Badge variant="warning">Admin</Badge>
                      ) : (
                        <Badge variant="secondary">User</Badge>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Notifications</p>
                    <p className="text-white">{selectedUser.emailNotifications !== false ? "Enabled" : "Disabled"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">KYC Status</p>
                    <p className="text-white">
                      {credentialsLoading ? (
                        <span className="text-slate-400 text-xs">Loading...</span>
                      ) : (
                        <Badge
                          variant={
                            getKycStatus(userRecord) === "approved"
                              ? "default"
                              : getKycStatus(userRecord) === "pending"
                                ? "warning"
                                : getKycStatus(userRecord) === "rejected"
                                  ? "destructive"
                                  : "secondary"
                          }
                        >
                          {KYC_LABELS[getKycStatus(userRecord)]}
                        </Badge>
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* Credentials */}
              <div className="rounded-lg bg-slate-800/50 p-4">
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Credentials
                </h4>
                {credentialsLoading ? (
                  <div className="flex items-center gap-2 py-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-amber-500 border-t-transparent"></div>
                    <span className="text-xs text-slate-400">Loading credentials...</span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Transaction PIN */}
                    <div className="rounded-lg bg-slate-800/40 border border-slate-700/40 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <KeyRound className="h-4 w-4 text-amber-400" />
                          <div>
                            <p className="text-[10px] text-slate-500 uppercase">Transaction PIN</p>
                            <p className="text-white font-mono text-sm tracking-widest">
                              {hasPin(userRecord)
                                ? pinRevealed
                                  ? readPin(userRecord)
                                  : "••••••"
                                : "Not set"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          {hasPin(userRecord) && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-slate-400 hover:text-white hover:bg-slate-700 h-8 px-2"
                                onClick={() => setPinRevealed((prev) => !prev)}
                              >
                                {pinRevealed ? (
                                  <Lock className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-slate-400 hover:text-white hover:bg-slate-700 h-8 px-2"
                                onClick={() => handleCopy(readPin(userRecord), "pin")}
                              >
                                {copiedField === "pin" ? (
                                  <Check className="h-4 w-4 text-emerald-400" />
                                ) : (
                                  <Copy className="h-4 w-4" />
                                )}
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                      {!hasPin(userRecord) && (
                        <p className="mt-1 text-[10px] text-slate-500">
                          User has not created a transaction PIN yet.
                        </p>
                      )}
                    </div>

                    {/* Login password */}
                    <div className="rounded-lg bg-slate-800/40 border border-slate-700/40 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Lock className="h-4 w-4 text-slate-400" />
                          <div>
                            <p className="text-[10px] text-slate-500 uppercase">Login Password</p>
                            <p className="text-slate-300 text-xs">
                              Managed by Firebase Auth &middot; not retrievable
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-slate-600 text-amber-400 hover:bg-slate-800 h-8 shrink-0"
                          disabled={resetStatus === "sending" || resetStatus === "sent"}
                          onClick={handleSendPasswordReset}
                        >
                          {resetStatus === "sending" ? (
                            <span className="flex items-center gap-1">
                              <div className="h-3 w-3 animate-spin rounded-full border-2 border-amber-500 border-t-transparent"></div>
                              Sending...
                            </span>
                          ) : resetStatus === "sent" ? (
                            <span className="flex items-center gap-1">
                              <Check className="h-3.5 w-3.5" />
                              Sent
                            </span>
                          ) : (
                            <span className="flex items-center gap-1">
                              <Mail className="h-3.5 w-3.5" />
                              Reset link
                            </span>
                          )}
                        </Button>
                      </div>
                      {resetStatus === "sent" && (
                        <p className="mt-1 text-[10px] text-emerald-400">
                          Password reset email sent to {selectedUser.email}
                        </p>
                      )}
                      {resetStatus === "error" && (
                        <p className="mt-1 text-[10px] text-red-400">
                          Could not send reset email. Verify the address is a real Firebase Auth user.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Accounts */}
              <div className="rounded-lg bg-slate-800/50 p-4">
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Bank Accounts ({userAccounts.length})
                </h4>
                {userAccountsLoading ? (
                  <div className="flex items-center gap-2 py-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-amber-500 border-t-transparent"></div>
                    <span className="text-xs text-slate-400">Loading accounts...</span>
                  </div>
                ) : userAccounts.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">No accounts found for this user</p>
                ) : (
                  <div className="space-y-2">
                    {userAccounts.map((acct) => (
                      <div
                        key={acct.id}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-slate-800/30 border border-slate-700/40"
                      >
                        <div>
                          <p className="text-sm text-white font-medium capitalize">{acct.accountType}</p>
                          <p className="text-[10px] text-slate-500 font-mono">
                            {acct.accountNumber || acct.id.slice(-6)} &middot; {acct.createdAt ? formatDate(acct.createdAt) : "N/A"}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-amber-400">{formatCurrency(acct.balance)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="rounded-lg bg-slate-800/50 p-4">
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Actions</h4>
                <div className="flex flex-wrap gap-2 mt-1">
                                <Link
                                  href={`/admin/funding?user=${selectedUser.id}`}
                                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors"
                                >
                                  <PiggyBank className="h-4 w-4" />
                                  Fund User
                                </Link>

                                {/* Block / Unblock */}
                                {selectedUser.isBlocked ? (
                                  <button
                                    onClick={() => handleBlockUser(selectedUser, false)}
                                    disabled={actionInProgress}
                                    className="inline-flex items-center gap-1.5 rounded-md bg-green-700 px-3 py-2 text-xs font-semibold text-green-200 hover:bg-green-600 transition-colors disabled:opacity-40"
                                  >
                                    <ShieldCheck className="h-4 w-4" />
                                    Unblock
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => setConfirmAction({ type: "block", user: selectedUser })}
                                    disabled={actionInProgress}
                                    className="inline-flex items-center gap-1.5 rounded-md bg-red-700 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-600 transition-colors disabled:opacity-40"
                                  >
                                    <Ban className="h-4 w-4" />
                                    Block
                                  </button>
                                )}

                                {/* Freeze / Unfreeze */}
                                {selectedUser.isFrozen ? (
                                  <button
                                    onClick={() => handleFreezeUser(selectedUser, false)}
                                    disabled={actionInProgress}
                                    className="inline-flex items-center gap-1.5 rounded-md bg-amber-700 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-600 transition-colors disabled:opacity-40"
                                  >
                                    <Snowflake className="h-4 w-4" />
                                    Unfreeze
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => setConfirmAction({ type: "freeze", user: selectedUser })}
                                    disabled={actionInProgress}
                                    className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-2 text-xs font-semibold text-blue-200 hover:bg-blue-600 transition-colors disabled:opacity-40"
                                  >
                                    <Snowflake className="h-4 w-4" />
                                    Freeze
                                  </button>
                                )}

                                {/* Delete */}
                                <button
                                  onClick={() => setConfirmAction({ type: "delete", user: selectedUser })}
                                  disabled={actionInProgress}
                                  className="inline-flex items-center gap-1.5 rounded-md bg-red-900 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-800 transition-colors disabled:opacity-40"
                                >
                                  <Trash2 className="h-4 w-4" />
                                  Delete
                                </button>

                                {/* KYC Override */}
                                <div className="flex items-center gap-2 ml-auto">
                                  <AppSelect
                                    value={kycOverrideValue}
                                    onValueChange={(v) => setKycOverrideValue(v)}
                                                                      options={[
                                                                        { value: "approved", label: "approved" },
                                                                        { value: "pending", label: "pending" },
                                                                        { value: "rejected", label: "rejected" },
                                                                        { value: "skipped", label: "skipped" },
                                                                        { value: "not_submitted", label: "not_submitted" },
                                                                      ]}
                                    placeholder={selectedUser.kycStatus || "KYC…"}
                                    className="min-w-[120px] text-xs"
                                  />
                                  <button
                                    onClick={() => handleKycOverride(selectedUser, kycOverrideValue)}
                                    disabled={!kycOverrideValue || actionInProgress}
                                    className="inline-flex items-center gap-1.5 rounded-md bg-amber-700 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-600 transition-colors disabled:opacity-40"
                                  >
                                    <UserCog className="h-4 w-4" />
                                    Set KYC
                                  </button>
                                </div>

                                {/* Toggle Admin */}
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className={`border-slate-600 ${selectedUser.isAdmin ? "text-red-400" : "text-amber-400"} hover:bg-slate-800`}
                                  disabled={actionInProgress}
                                  onClick={() => toggleAdminStatus(selectedUser)}
                                >
                                  {actionInProgress ? (
                                    <span className="flex items-center gap-1">
                                      <div className="h-3 w-3 animate-spin rounded-full border-2 border-amber-500 border-t-transparent"></div>
                                      Processing...
                                    </span>
                                  ) : selectedUser.isAdmin ? (
                                    <span className="flex items-center gap-1">
                                      <ShieldX className="h-4 w-4" />
                                      Remove Admin
                                    </span>
                                  ) : (
                                    <span className="flex items-center gap-1">
                                      <ShieldCheck className="h-4 w-4" />
                                      Make Admin
                                    </span>
                                  )}
                                </Button>
                              </div>
                            </div>
            </div>
        </AppModal>
      )}

                                  {/* Confirm action dialog */}
                                  <AppConfirm
                                    open={!!confirmAction}
                                    onOpenChange={(o) => { if (!o) setConfirmAction(null) }}
                                    title={
                                      confirmAction?.type === "block"
                                        ? "Block User"
                                        : confirmAction?.type === "freeze"
                                          ? "Freeze Account"
                                          : "Delete Account"
                                    }
                                    description={
                                      confirmAction?.type === "block"
                                        ? `Are you sure you want to block ${confirmAction?.user?.email || confirmAction?.user?.id}? They will not be able to log in.`
                                        : confirmAction?.type === "freeze"
                                          ? `Are you sure you want to freeze ${confirmAction?.user?.email || confirmAction?.user?.id}'s account? Banking features will be disabled.`
                                          : `Are you sure you want to permanently delete ${confirmAction?.user?.email || confirmAction?.user?.id}'s account? This cannot be undone.`
                                    }
                                    confirmLabel={
                                      confirmAction?.type === "block"
                                        ? "Block"
                                        : confirmAction?.type === "freeze"
                                          ? "Freeze"
                                          : "Delete"
                                    }
                                                                        destructive={confirmAction?.type === "delete"}
                                    loading={actionInProgress}
                                    onConfirm={() => {
                                      if (!confirmAction) return
                                      if (confirmAction.type === "block") handleBlockUser(confirmAction.user, true)
                                      else if (confirmAction.type === "freeze") handleFreezeUser(confirmAction.user, true)
                                      else if (confirmAction.type === "delete") handleDeleteUser(confirmAction.user)
                                    }}
                                  />
                                </div>
                              )
                            }
