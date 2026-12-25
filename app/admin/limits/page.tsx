"use client"

import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AppModal, AppSelect, AppConfirm } from "@/components/ui/app-shell"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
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
  Crown,
  Eye,
  Gauge,
  Plus,
  Search,
  ShieldCheck,
  Sliders,
  XCircle,
} from "lucide-react"
import { safeGetDocs } from "@/lib/safe-doc"
import { formatCurrency, formatDate, normalizeDate } from "@/lib/admin-helpers"
import { getUserDisplayName } from "@/lib/user-utils"
import {
  DEFAULT_TIER_ORDER,
  formatLimit,
  getUserTierLimits,
  loadAccountTiers,
  removeUserLimitOverrides,
  setUserLimitOverrides,
  setUserTier,
  type AccountTierMap,
  type UserLimitOverrides,
} from "@/lib/account-tiers"

const ITEMS_PER_PAGE = 10

interface LimitRequest {
  id: string
  userId: string
  userName: string
  userEmail: string
  currentTier: string
  requestedTier: string
  requestedTierName: string
  reason: string
  status: "pending" | "approved" | "rejected"
  rejectedReason?: string
  requestedAt: string | null
  createdAt: Date | null
}

interface AppUser {
  id: string
  name: string
  email: string
}

interface TierOption {
  label: string
  value: string
}

export default function AdminLimitsPage() {
  const [allRequests, setAllRequests] = useState<LimitRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [actionInProgress, setActionInProgress] = useState(false)
  const [tiers, setTiers] = useState<AccountTierMap>({})
  const [tierOptions, setTierOptions] = useState<TierOption[]>([])

  // Detail modal
  const [selectedRequest, setSelectedRequest] = useState<LimitRequest | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  // Approve / Reject confirmation
  const [approveOpen, setApproveOpen] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState("")

  // User selector (like funding page)
  const [showUserSelector, setShowUserSelector] = useState(false)
  const [allUsers, setAllUsers] = useState<AppUser[]>([])
  const [userSearch, setUserSearch] = useState("")
  const [searchResults, setSearchResults] = useState<AppUser[]>([])
  const [selectedUser, setSelectedUser] = useState<AppUser | null>(null)
  const [selectedUserTier, setSelectedUserTier] = useState<string>("standard")
  const [selectedUserLimitsName, setSelectedUserLimitsName] = useState("Standard")
  const [hasOverrides, setHasOverrides] = useState(false)

  // Manual tier change
  const [selectedNewTier, setSelectedNewTier] = useState("")
  const [changeTierOpen, setChangeTierOpen] = useState(false)

  // Per-user overrides
  const [overrideMax, setOverrideMax] = useState("")
  const [overrideDaily, setOverrideDaily] = useState("")
  const [overrideMonthly, setOverrideMonthly] = useState("")

  const [stats, setStats] = useState({
    pendingCount: 0,
    totalRequests: 0,
    customTierUsers: 0,
  })

  useEffect(() => {
    let active = true
    async function fetchData() {
      setLoading(true)
      try {
        const [requestsSnap, usersSnap, loadedTiers] = await Promise.all([
          safeGetDocs("limitRequests"),
          safeGetDocs("users"),
          loadAccountTiers(),
        ])

        if (!active) return

        setTiers(loadedTiers)
        const options: TierOption[] = []
        for (const id of DEFAULT_TIER_ORDER) {
          if (loadedTiers[id]) {
            options.push({ label: loadedTiers[id].name, value: id })
          }
        }
        setTierOptions(options)

        const usersMap = new Map<string, AppUser>()
        const userList: AppUser[] = []
        usersSnap.forEach((doc: any) => {
          const data = doc.data()
          const user: AppUser = {
            id: doc.id,
            name: getUserDisplayName(data),
            email: data?.email || "",
          }
          usersMap.set(doc.id, user)
          userList.push(user)
        })
        setAllUsers(userList)

        const requests: LimitRequest[] = []
        requestsSnap.forEach((doc: any) => {
          const data = doc.data()
          const user = usersMap.get(data?.userId || "")
          requests.push({
            id: doc.id,
            userId: data?.userId || "",
            userName: user?.name || data?.userName || getUserDisplayName(data) || "Unknown",
            userEmail: user?.email || data?.userEmail || "",
            currentTier: data?.currentTier || "standard",
            requestedTier: data?.requestedTier || "",
            requestedTierName: data?.requestedTierName || data?.requestedTier || "",
            reason: data?.reason || "",
            status: data?.status || "pending",
            requestedAt: data?.requestedAt || null,
            createdAt: normalizeDate(data?.createdAt || data?.date),
          })
        })

        setStats({
          pendingCount: requests.filter((r) => r.status === "pending").length,
          totalRequests: requests.length,
          customTierUsers: 0,
        })

        requests.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
        setAllRequests(requests)
      } catch (error) {
        console.error("Error fetching limit requests:", error)
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchData()
    return () => { active = false }
  }, [])

  const filteredRequests = useMemo(() => {
    let result = allRequests
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (r) =>
          r.userName.toLowerCase().includes(q) ||
          r.userEmail.toLowerCase().includes(q) ||
          r.reason.toLowerCase().includes(q) ||
          r.requestedTierName.toLowerCase().includes(q) ||
          r.status.toLowerCase().includes(q)
      )
    }
    return result
  }, [allRequests, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / ITEMS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedRequests = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE
    return filteredRequests.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredRequests, safePage])

  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery])

  function getStatusBadge(status: string) {
    if (status === "pending")
      return (
        <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40">
          <AlertCircle className="mr-1 h-3 w-3" /> Pending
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
    return <Badge variant="secondary">{status}</Badge>
  }

  function openDetail(request: LimitRequest) {
    setSelectedRequest(request)
    setActionMessage(null)
    setDetailOpen(true)
  }

  function handleApproveClick() {
    if (!selectedRequest) return
    setApproveOpen(true)
  }

  function handleRejectClick() {
    if (!selectedRequest) return
    setRejectReason("")
    setRejectOpen(true)
  }

  async function confirmApprove() {
    if (!selectedRequest || actionInProgress) return
    setActionInProgress(true)
    setActionMessage(null)
    try {
      const { updateDoc, doc } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")
      const { loadActionFees, getActionFee, chargeFeeFromBalance, formatFeeAmount } = await import("@/lib/action-fees")

      const record = selectedRequest

      // Charge account upgrade fee
      const fee = getActionFee(await loadActionFees(), "accountUpgrade")
      let feeNote = ""
      if (fee) {
        const charged = await chargeFeeFromBalance({
          userId: record.userId,
          fee,
          description: "Account tier upgrade fee",
        })
        if (charged.error) {
          setActionMessage({ type: "error", text: charged.error })
          setActionInProgress(false)
          return
        }
        feeNote = ` A ${formatFeeAmount(fee)} fee was charged.`
      }

      // Apply the tier upgrade
      await setUserTier(record.userId, record.requestedTier)

      // Mark request as approved
      await updateDoc(doc(db, "limitRequests", record.id), {
        status: "approved",
        approvedAt: new Date().toISOString(),
        updatedAt: new Date(),
      })

      // User notification
      const { setDoc } = await import("firebase/firestore")
      const now = Date.now()
      await setDoc(doc(db, "notifications", `limit-${record.userId}-${now}`), {
        userId: record.userId,
        title: "Transfer limit increased",
        message: `Your transfer limit has been upgraded to ${record.requestedTierName}.${feeNote}`,
        type: "limit",
        date: new Date().toISOString(),
        read: false,
      }, { merge: true })

      // Admin notification
      await setDoc(doc(db, "notifications", `admin-limit-${record.userId}-${now}`), {
        userId: record.userId,
        userName: record.userName,
        userEmail: record.userEmail,
        title: "Limit request approved",
        message: `Transfer limit upgrade to ${record.requestedTierName} was approved.${feeNote}`,
        type: "limit",
        date: new Date().toISOString(),
        read: false,
        isAdminNotification: true,
      }, { merge: true })

      setSelectedRequest({ ...record, status: "approved" })
      setActionMessage({ type: "success", text: `Limit request approved successfully.${feeNote}` })
      setApproveOpen(false)
      await refreshData()
    } catch (error) {
      console.error("Error approving limit request:", error)
      setActionMessage({ type: "error", text: "Failed to approve limit request. Please try again." })
    } finally {
      setActionInProgress(false)
    }
  }

  async function confirmReject() {
    if (!selectedRequest || actionInProgress) return
    if (!rejectReason.trim()) {
      setActionMessage({ type: "error", text: "Please provide a reason for rejection." })
      return
    }
    setActionInProgress(true)
    setActionMessage(null)
    try {
      const { updateDoc, doc, setDoc } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")

      const record = selectedRequest

      // Mark request as rejected
      await updateDoc(doc(db, "limitRequests", record.id), {
        status: "rejected",
        rejectedReason: rejectReason.trim(),
        rejectedAt: new Date().toISOString(),
        updatedAt: new Date(),
      })

      // User notification
      const now = Date.now()
      await setDoc(doc(db, "notifications", `limit-${record.userId}-${now}`), {
        userId: record.userId,
        title: "Limit request declined",
        message: `Your transfer limit upgrade request to ${record.requestedTierName} was declined. Reason: ${rejectReason.trim()}`,
        type: "limit",
        date: new Date().toISOString(),
        read: false,
      }, { merge: true })

      // Admin notification
      await setDoc(doc(db, "notifications", `admin-limit-${record.userId}-${now}`), {
        userId: record.userId,
        userName: record.userName,
        userEmail: record.userEmail,
        title: "Limit request declined",
        message: `Transfer limit upgrade to ${record.requestedTierName} was declined.`,
        type: "limit",
        date: new Date().toISOString(),
        read: false,
        isAdminNotification: true,
      }, { merge: true })

      setSelectedRequest({ ...record, status: "rejected", rejectedReason: rejectReason.trim() })
      setActionMessage({ type: "success", text: "Limit request rejected." })
      setRejectOpen(false)
      await refreshData()
    } catch (error) {
      console.error("Error rejecting limit request:", error)
      setActionMessage({ type: "error", text: "Failed to reject limit request. Please try again." })
    } finally {
      setActionInProgress(false)
    }
  }

  async function refreshData() {
    try {
      const requestsSnap = await safeGetDocs("limitRequests")
      const freshRequests: LimitRequest[] = []
      requestsSnap.forEach((doc: any) => {
        const data = doc.data()
        const user = allUsers.find((u) => u.id === data?.userId)
        freshRequests.push({
          id: doc.id,
          userId: data?.userId || "",
          userName: user?.name || data?.userName || "Unknown",
          userEmail: user?.email || data?.userEmail || "",
          currentTier: data?.currentTier || "standard",
          requestedTier: data?.requestedTier || "",
          requestedTierName: data?.requestedTierName || data?.requestedTier || "",
          reason: data?.reason || "",
          status: data?.status || "pending",
          requestedAt: data?.requestedAt || null,
          createdAt: normalizeDate(data?.createdAt || data?.date),
        })
      })
      setStats((prev) => ({
        ...prev,
        pendingCount: freshRequests.filter((r) => r.status === "pending").length,
        totalRequests: freshRequests.length,
      }))
      freshRequests.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
      setAllRequests(freshRequests)
    } catch (error) {
      console.error("Error refreshing data:", error)
    }
  }

  // --- User selector (funding-page pattern) ---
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

  async function selectUserForLimits(user: AppUser) {
    setSelectedUser(user)
    setSearchResults([])
    setUserSearch(user.name)
    setActionMessage(null)

    try {
      const limits = await getUserTierLimits(user.id)
      const tierName = limits.tier?.name || "Standard"
      setSelectedUserTier(limits.tierId)
      setSelectedUserLimitsName(tierName)

      const hasOverridesData = limits.overrides && (
        (limits.overrides.maxTransferLimit ?? 0) > 0 ||
        (limits.overrides.dailyTransferLimit ?? 0) > 0 ||
        (limits.overrides.monthlyTransferLimit ?? 0) > 0
      )
      setHasOverrides(!!hasOverridesData)
      setOverrideMax(limits.overrides?.maxTransferLimit?.toString() || "")
      setOverrideDaily(limits.overrides?.dailyTransferLimit?.toString() || "")
      setOverrideMonthly(limits.overrides?.monthlyTransferLimit?.toString() || "")
      setSelectedNewTier(limits.tierId)
    } catch (error) {
      console.error("Error fetching user tier:", error)
    }
  }

  function clearUserSelection() {
    setSelectedUser(null)
    setUserSearch("")
    setSearchResults([])
    setSelectedUserTier("standard")
    setSelectedUserLimitsName("Standard")
    setHasOverrides(false)
    setOverrideMax("")
    setOverrideDaily("")
    setOverrideMonthly("")
    setSelectedNewTier("")
  }

  // Manual tier change
  async function handleChangeTier() {
    if (!selectedUser || !selectedNewTier || actionInProgress) return
    if (selectedNewTier === selectedUserTier) {
      setActionMessage({ type: "error", text: "User is already on this tier." })
      return
    }
    setActionInProgress(true)
    setActionMessage(null)
    try {
      const { loadActionFees, getActionFee, chargeFeeFromBalance, formatFeeAmount } = await import("@/lib/action-fees")

      const fee = getActionFee(await loadActionFees(), "accountUpgrade")
      let feeNote = ""
      if (fee) {
        const charged = await chargeFeeFromBalance({
          userId: selectedUser.id,
          fee,
          description: "Account tier upgrade fee",
        })
        if (charged.error) {
          setActionMessage({ type: "error", text: charged.error })
          setActionInProgress(false)
          return
        }
        feeNote = ` A ${formatFeeAmount(fee)} fee was charged.`
      }

      const newTierName = tiers[selectedNewTier]?.name || selectedNewTier
      await setUserTier(selectedUser.id, selectedNewTier)
      setSelectedUserTier(selectedNewTier)
      setSelectedUserLimitsName(newTierName)
      setChangeTierOpen(false)
      setActionMessage({ type: "success", text: `User tier changed to ${newTierName}.${feeNote}` })

      // User notification
      const { setDoc, doc } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")
      const now = Date.now()
      await setDoc(doc(db, "notifications", `tier-${selectedUser.id}-${now}`), {
        userId: selectedUser.id,
        title: "Account tier updated",
        message: `Your account tier has been changed to ${newTierName} by admin.${feeNote}`,
        type: "limit",
        date: new Date().toISOString(),
        read: false,
      }, { merge: true })

      await setDoc(doc(db, "notifications", `admin-tier-${selectedUser.id}-${now}`), {
        userId: selectedUser.id,
        userName: selectedUser.name,
        userEmail: selectedUser.email,
        title: "Tier changed manually",
        message: `Account tier changed to ${newTierName}.${feeNote}`,
        type: "limit",
        date: new Date().toISOString(),
        read: false,
        isAdminNotification: true,
      }, { merge: true })
    } catch (error) {
      console.error("Error changing tier:", error)
      setActionMessage({ type: "error", text: "Failed to change tier. Please try again." })
    } finally {
      setActionInProgress(false)
    }
  }

  // Overrides save
  async function handleSaveOverrides() {
    if (!selectedUser || actionInProgress) return
    setActionInProgress(true)
    setActionMessage(null)
    try {
      const overrides: UserLimitOverrides = {}
      if (overrideMax.trim()) overrides.maxTransferLimit = Number(overrideMax)
      if (overrideDaily.trim()) overrides.dailyTransferLimit = Number(overrideDaily)
      if (overrideMonthly.trim()) overrides.monthlyTransferLimit = Number(overrideMonthly)

      const hasValues = Object.keys(overrides).length > 0
      if (hasValues) {
        await setUserLimitOverrides(selectedUser.id, overrides)
      } else {
        await removeUserLimitOverrides(selectedUser.id)
      }
      setHasOverrides(hasValues)
      setActionMessage({ type: "success", text: hasValues ? "Limit overrides saved." : "Limit overrides removed." })

      // Refresh to show updated limits
      const limits = await getUserTierLimits(selectedUser.id)
      const tierName = limits.tier?.name || "Standard"
      setSelectedUserTier(limits.tierId)
      setSelectedUserLimitsName(tierName)
    } catch (error) {
      console.error("Error saving overrides:", error)
      setActionMessage({ type: "error", text: "Failed to save overrides." })
    } finally {
      setActionInProgress(false)
    }
  }

  const currentTierDisplay = hasOverrides
    ? `${selectedUserLimitsName} (customised)`
    : selectedUserLimitsName

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-100 flex items-center gap-2">
            <Gauge className="h-7 w-7 text-emerald-400" />
            Transfer Limits
          </h1>
          <p className="text-slate-400 mt-1">Manage account tiers, limits, and upgrade requests</p>
        </div>
        <Button
          onClick={() => setShowUserSelector(true)}
          className="bg-emerald-600 hover:bg-emerald-500 text-white"
        >
          <Plus className="mr-2 h-4 w-4" />
          Modify User Limits
        </Button>
      </div>

      {actionMessage && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-lg text-sm ${
            actionMessage.type === "success"
              ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
              : "bg-red-500/10 text-red-300 border border-red-500/20"
          }`}
        >
          {actionMessage.type === "success" ? (
            <Check className="h-4 w-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
          )}
          {actionMessage.text}
        </div>
      )}

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="bg-slate-800/60 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-400" />
              Pending Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-300">{stats.pendingCount}</div>
          </CardContent>
        </Card>
        <Card className="bg-slate-800/60 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Total Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-100">{stats.totalRequests}</div>
          </CardContent>
        </Card>
        <Card className="bg-slate-800/60 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Crown className="h-4 w-4 text-purple-400" />
              Active Tiers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-300">{Object.keys(tiers).length}</div>
          </CardContent>
        </Card>
      </div>

      {/* Pending limit requests */}
      <Card className="bg-slate-800/60 border-slate-700/50">
        <CardHeader>
          <CardTitle className="text-slate-100 flex items-center gap-2">
            <Gauge className="h-5 w-5 text-emerald-400" />
            Limit Upgrade Requests
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search by name, email, tier, or status..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-slate-900/50 border-slate-700 text-slate-200 placeholder:text-slate-500"
              />
            </div>
          </div>

          {loading ? (
            <div className="text-center py-8 text-slate-400">Loading requests...</div>
          ) : filteredRequests.length === 0 ? (
            <div className="text-center py-8 text-slate-400">
              {searchQuery ? "No requests match your search." : "No limit upgrade requests yet."}
            </div>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="md:hidden space-y-3">
                {paginatedRequests.map((request) => (
                  <div
                    key={request.id}
                    className="bg-slate-900/50 rounded-lg p-4 border border-slate-700/50 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-200">{request.userName}</span>
                      {getStatusBadge(request.status)}
                    </div>
                    <div className="text-xs text-slate-400">
                      {request.currentTier && tiers[request.currentTier] ? tiers[request.currentTier].name : request.currentTier}
                      {" → "}
                      {request.requestedTierName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {request.createdAt?.toLocaleDateString() || "—"}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openDetail(request)}
                      className="w-full text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                    >
                      <Eye className="mr-2 h-3 w-3" />
                      View Details
                    </Button>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="border-slate-700/50">
                      <TableHead className="text-slate-400">User</TableHead>
                      <TableHead className="text-slate-400">Current → Requested</TableHead>
                      <TableHead className="text-slate-400">Reason</TableHead>
                      <TableHead className="text-slate-400">Date</TableHead>
                      <TableHead className="text-slate-400">Status</TableHead>
                      <TableHead className="text-slate-400 text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedRequests.map((request) => (
                      <TableRow key={request.id} className="border-slate-700/50 hover:bg-slate-700/30">
                        <TableCell>
                          <div className="text-sm font-medium text-slate-200">{request.userName}</div>
                          <div className="text-xs text-slate-500">{request.userEmail}</div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm text-slate-300">
                            {request.currentTier && tiers[request.currentTier]
                              ? tiers[request.currentTier].name
                              : request.currentTier || "Standard"}
                          </div>
                          <div className="text-xs text-emerald-400">→ {request.requestedTierName}</div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm text-slate-300 max-w-[200px] truncate">
                            {request.reason || "—"}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-slate-400">
                          {request.createdAt?.toLocaleDateString() || "—"}
                        </TableCell>
                        <TableCell>{getStatusBadge(request.status)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openDetail(request)}
                            className="text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                          >
                            <Eye className="mr-1 h-3 w-3" />
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-4 border-t border-slate-700/50 mt-4">
                  <div className="text-sm text-slate-400">
                    Page {safePage} of {totalPages}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={safePage <= 1}
                      className="text-slate-400 hover:text-slate-200"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={safePage >= totalPages}
                      className="text-slate-400 hover:text-slate-200"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Detail modal for limit request */}
      <AppModal
        open={detailOpen}
        onOpenChange={setDetailOpen}
        title="Limit Upgrade Request"
        description="Review and take action on this request"
        size="lg"
      >
        {selectedRequest && (
          <div className="space-y-4">
            {/* User info */}
            <div className="grid grid-cols-2 gap-4 p-4 bg-slate-900/50 rounded-lg">
              <div>
                <Label className="text-xs text-slate-500">User</Label>
                <div className="text-sm font-medium text-slate-200">{selectedRequest.userName}</div>
              </div>
              <div>
                <Label className="text-xs text-slate-500">Email</Label>
                <div className="text-sm text-slate-300">{selectedRequest.userEmail}</div>
              </div>
              <div>
                <Label className="text-xs text-slate-500">Current Tier</Label>
                <div className="text-sm text-slate-200">
                  {selectedRequest.currentTier && tiers[selectedRequest.currentTier]
                    ? tiers[selectedRequest.currentTier].name
                    : selectedRequest.currentTier || "Standard"}
                </div>
              </div>
              <div>
                <Label className="text-xs text-slate-500">Requested Tier</Label>
                <div className="text-sm text-emerald-400 font-medium">{selectedRequest.requestedTierName}</div>
              </div>
              <div>
                <Label className="text-xs text-slate-500">Status</Label>
                <div>{getStatusBadge(selectedRequest.status)}</div>
              </div>
              <div>
                <Label className="text-xs text-slate-500">Requested</Label>
                <div className="text-sm text-slate-300">
                  {selectedRequest.createdAt?.toLocaleString() || "—"}
                </div>
              </div>
            </div>

            {/* Reason */}
            <div>
              <Label className="text-xs text-slate-500">Reason</Label>
              <div className="mt-1 p-3 bg-slate-900/50 rounded-lg text-sm text-slate-300 whitespace-pre-wrap">
                {selectedRequest.reason || "No reason provided."}
              </div>
            </div>

            {/* Current tier limits */}
            <div>
              <Label className="text-xs text-slate-500">Current Tier Limits</Label>
              <div className="mt-1 grid grid-cols-3 gap-3">
                {selectedRequest.currentTier && tiers[selectedRequest.currentTier] ? (
                  <>
                    <div className="p-2 bg-slate-900/50 rounded text-center">
                      <div className="text-xs text-slate-500">Per Transaction</div>
                      <div className="text-sm font-medium text-slate-200">
                        {formatLimit(tiers[selectedRequest.currentTier].maxTransferLimit)}
                      </div>
                    </div>
                    <div className="p-2 bg-slate-900/50 rounded text-center">
                      <div className="text-xs text-slate-500">Daily</div>
                      <div className="text-sm font-medium text-slate-200">
                        {formatLimit(tiers[selectedRequest.currentTier].dailyTransferLimit)}
                      </div>
                    </div>
                    <div className="p-2 bg-slate-900/50 rounded text-center">
                      <div className="text-xs text-slate-500">Monthly</div>
                      <div className="text-sm font-medium text-slate-200">
                        {formatLimit(tiers[selectedRequest.currentTier].monthlyTransferLimit)}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-sm text-slate-500 col-span-3">Tier data not available</div>
                )}
              </div>
            </div>

            {/* Action buttons */}
            {selectedRequest.status === "pending" && (
              <div className="flex gap-3 pt-2">
                <Button
                  onClick={handleApproveClick}
                  disabled={actionInProgress}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  <Check className="mr-2 h-4 w-4" />
                  Approve
                </Button>
                <Button
                  onClick={handleRejectClick}
                  disabled={actionInProgress}
                  variant="ghost"
                  className="flex-1 text-red-400 hover:text-red-300 hover:bg-red-500/10 border border-red-500/30"
                >
                  <XCircle className="mr-2 h-4 w-4" />
                  Reject
                </Button>
              </div>
            )}
          </div>
        )}
      </AppModal>

      {/* Approve confirmation */}
      <AppModal
        open={approveOpen}
        onOpenChange={setApproveOpen}
        title="Confirm Approval"
        description="This will upgrade the user's tier and apply any configured fee."
      >
        <p className="text-sm text-slate-300">
          Are you sure you want to approve this limit upgrade request?
        </p>
        <div className="flex gap-3 mt-4">
          <Button
            onClick={() => setApproveOpen(false)}
            variant="ghost"
            className="flex-1 text-slate-400"
          >
            Cancel
          </Button>
          <Button
            onClick={confirmApprove}
            disabled={actionInProgress}
            className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            {actionInProgress ? "Processing..." : "Confirm Approve"}
          </Button>
        </div>
      </AppModal>

      {/* Reject confirmation */}
      <AppModal
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        title="Reject Request"
        description="Provide a reason for rejection"
      >
        <div className="space-y-4">
          <Label className="text-xs text-slate-500">Rejection Reason</Label>
          <Textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Enter the reason for rejection..."
            className="bg-slate-900/50 border-slate-700 text-slate-200 placeholder:text-slate-500 min-h-[100px]"
          />
          <div className="flex gap-3">
            <Button
              onClick={() => setRejectOpen(false)}
              variant="ghost"
              className="flex-1 text-slate-400"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmReject}
              disabled={actionInProgress || !rejectReason.trim()}
              variant="ghost"
              className="flex-1 text-red-400 hover:text-red-300 hover:bg-red-500/10 border border-red-500/30"
            >
              {actionInProgress ? "Processing..." : "Confirm Reject"}
            </Button>
          </div>
        </div>
      </AppModal>

      {/* User selector modal (funding-page pattern) */}
      <AppModal
        open={showUserSelector}
        onOpenChange={(open) => {
          if (!open) clearUserSelection()
          setShowUserSelector(open)
        }}
        title="Modify User Limits"
        description="Search for a user to view and modify their tier and limits"
        size="lg"
      >
        <div className="space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by name or email..."
              value={userSearch}
              onChange={(e) => searchUsers(e.target.value)}
              className="pl-10 bg-slate-900/50 border-slate-700 text-slate-200 placeholder:text-slate-500"
            />
          </div>

          {/* Search results */}
          {searchResults.length > 0 && !selectedUser && (
            <div className="space-y-1 max-h-[200px] overflow-y-auto">
              {searchResults.map((user) => (
                <button
                  key={user.id}
                  onClick={() => selectUserForLimits(user)}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-700/50 transition-colors"
                >
                  <div className="text-sm font-medium text-slate-200">{user.name}</div>
                  <div className="text-xs text-slate-500">{user.email}</div>
                </button>
              ))}
            </div>
          )}

          {/* Selected user */}
          {selectedUser && (
            <div className="space-y-4">
              {/* User info */}
              <div className="flex items-center justify-between p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
                <div>
                  <div className="text-sm font-medium text-emerald-300">{selectedUser.name}</div>
                  <div className="text-xs text-emerald-400/70">{selectedUser.email}</div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearUserSelection}
                  className="text-slate-400 hover:text-slate-200"
                >
                  Change
                </Button>
              </div>

              {/* Current tier info */}
              <Card className="bg-slate-900/50 border-slate-700/50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <Crown className="h-4 w-4 text-amber-400" />
                    Current Tier: {currentTierDisplay}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-2 bg-slate-800/50 rounded text-center">
                      <div className="text-xs text-slate-500">Per Transaction</div>
                      <div className="text-sm font-medium text-slate-200">
                        {selectedUserTier && tiers[selectedUserTier]
                          ? formatLimit(tiers[selectedUserTier].maxTransferLimit)
                          : "—"}
                      </div>
                    </div>
                    <div className="p-2 bg-slate-800/50 rounded text-center">
                      <div className="text-xs text-slate-500">Daily</div>
                      <div className="text-sm font-medium text-slate-200">
                        {selectedUserTier && tiers[selectedUserTier]
                          ? formatLimit(tiers[selectedUserTier].dailyTransferLimit)
                          : "—"}
                      </div>
                    </div>
                    <div className="p-2 bg-slate-800/50 rounded text-center">
                      <div className="text-xs text-slate-500">Monthly</div>
                      <div className="text-sm font-medium text-slate-200">
                        {selectedUserTier && tiers[selectedUserTier]
                          ? formatLimit(tiers[selectedUserTier].monthlyTransferLimit)
                          : "—"}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Tier change */}
              <Card className="bg-slate-900/50 border-slate-700/50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <Gauge className="h-4 w-4 text-emerald-400" />
                    Change Tier
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-end gap-3">
                    <div className="flex-1">
                      <Label className="text-xs text-slate-500 mb-1 block">New Tier</Label>
                      <AppSelect
                        value={selectedNewTier}
                        onValueChange={setSelectedNewTier}
                        options={tierOptions}
                        placeholder="Select tier..."
                        triggerClassName="bg-slate-800 border-slate-700 text-slate-200"
                      />
                    </div>
                    <Button
                      onClick={() => setChangeTierOpen(true)}
                      disabled={!selectedNewTier || selectedNewTier === selectedUserTier || actionInProgress}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white"
                    >
                      Apply Change
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Per-user overrides */}
              <Card className="bg-slate-900/50 border-slate-700/50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <Sliders className="h-4 w-4 text-purple-400" />
                    Per-User Limit Overrides
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-slate-500 mb-3">
                    Set custom limits that override the tier defaults. Leave empty to use tier defaults.
                  </p>
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <div>
                      <Label className="text-xs text-slate-500 mb-1 block">Max per Transaction ($)</Label>
                      <Input
                        type="number"
                        value={overrideMax}
                        onChange={(e) => setOverrideMax(e.target.value)}
                        placeholder="Tier default"
                        className="bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-500"
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-slate-500 mb-1 block">Daily Limit ($)</Label>
                      <Input
                        type="number"
                        value={overrideDaily}
                        onChange={(e) => setOverrideDaily(e.target.value)}
                        placeholder="Tier default"
                        className="bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-500"
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-slate-500 mb-1 block">Monthly Limit ($)</Label>
                      <Input
                        type="number"
                        value={overrideMonthly}
                        onChange={(e) => setOverrideMonthly(e.target.value)}
                        placeholder="Tier default"
                        className="bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-500"
                      />
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <Button
                      onClick={handleSaveOverrides}
                      disabled={actionInProgress}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white"
                    >
                      {actionInProgress ? "Saving..." : hasOverrides ? "Update Overrides" : "Set Overrides"}
                    </Button>
                    {hasOverrides && (
                      <Button
                        onClick={async () => {
                          if (!selectedUser) return
                          setActionInProgress(true)
                          try {
                            await removeUserLimitOverrides(selectedUser.id)
                            setOverrideMax("")
                            setOverrideDaily("")
                            setOverrideMonthly("")
                            setHasOverrides(false)
                            setActionMessage({ type: "success", text: "Overrides removed." })
                            // Refresh limits
                            const limits = await getUserTierLimits(selectedUser.id)
                            setSelectedUserTier(limits.tierId)
                            setSelectedUserLimitsName(limits.tier?.name || "Standard")
                          } catch (error) {
                            console.error("Error removing overrides:", error)
                            setActionMessage({ type: "error", text: "Failed to remove overrides." })
                          } finally {
                            setActionInProgress(false)
                          }
                        }}
                        disabled={actionInProgress}
                        variant="ghost"
                        className="text-red-400 hover:text-red-300 hover:bg-red-500/10 border border-red-500/30"
                      >
                        Remove Overrides
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {!selectedUser && searchResults.length === 0 && userSearch.trim() && (
            <div className="text-center py-4 text-slate-500 text-sm">
              No users found matching &quot;{userSearch}&quot;
            </div>
          )}

          {!selectedUser && !userSearch.trim() && (
            <div className="text-center py-4 text-slate-500 text-sm">
              Start typing a name or email to search for a user
            </div>
          )}
        </div>
      </AppModal>

      {/* Change tier confirmation */}
      <AppConfirm
        open={changeTierOpen}
        onOpenChange={setChangeTierOpen}
        onConfirm={handleChangeTier}
        title="Change Account Tier"
        description={`Change ${selectedUser?.name || "this user"}'s tier to ${selectedNewTier && tiers[selectedNewTier] ? tiers[selectedNewTier].name : selectedNewTier}? Any configured upgrade fee will be applied.`}
        confirmLabel={actionInProgress ? "Processing..." : "Confirm Change"}
      />
    </div>
  )
}