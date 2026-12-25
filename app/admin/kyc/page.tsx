"use client"

import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AppModal } from "@/components/ui/app-shell"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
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
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileCheck,
  Landmark,
  PieChart,
  Search,
  Shield,
  ShieldCheck,
  TrendingUp,
  User,
  XCircle,
} from "lucide-react"
import { safeGetDocs } from "@/lib/safe-doc"
import { formatDate, normalizeDate } from "@/lib/admin-helpers"
import { getUserDisplayName } from "@/lib/user-utils"

const ITEMS_PER_PAGE = 10

interface KYCUserRecord {
  id: string
  email: string
  name: string
  phoneNumber: string
  dateOfBirth: string
  gender: string
  maritalStatus: string
  employmentStatus: string
  occupation: string
  address: string
  city: string
  state: string
  zipCode: string
  country: string
  idType: string
  idNumber: string
  idFrontUrl: string
  idBackUrl: string
  selfieUrl: string
  addressProofUrl: string
  kycStatus: string
  kycSubmittedAt: Date | null
  onboardingCompletedAt: Date | null
  verifiedAt: Date | null
  rejectedAt: Date | null
  rejectedReason: string
}

function getIdTypeLabel(type: string) {
  const labels: Record<string, string> = {
    "drivers-license": "Driver's License",
    passport: "Passport",
    "id-card": "ID Card",
  }
  return labels[type] || type
}

export default function AdminKycPage() {
  const [allRecords, setAllRecords] = useState<KYCUserRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [idTypeFilter, setIdTypeFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)

  const [selectedRecord, setSelectedRecord] = useState<KYCUserRecord | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [approveOpen, setApproveOpen] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState("")
  const [actionInProgress, setActionInProgress] = useState(false)
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const [stats, setStats] = useState({
    totalSubmissions: 0,
    pendingReview: 0,
    verifiedCount: 0,
    rejectedCount: 0,
  })

  useEffect(() => {
    let active = true

    async function fetchData() {
      setLoading(true)
      try {
        const usersSnap = await safeGetDocs("users")

        const users: KYCUserRecord[] = []
        usersSnap.forEach((doc: any) => {
          const data = doc.data()
          if (!data?.kycStatus) return

          users.push({
            id: doc.id,
            email: data.email || "",
            name: getUserDisplayName(data),
            phoneNumber: data.phoneNumber || "",
            dateOfBirth: data.dateOfBirth || "",
            gender: data.gender || "",
            maritalStatus: data.maritalStatus || "",
            employmentStatus: data.employmentStatus || "",
            occupation: data.occupation || "",
            address: data.address || "",
            city: data.city || "",
            state: data.state || "",
            zipCode: data.zipCode || "",
            country: data.country || "",
            idType: data.idType || "",
            idNumber: data.idNumber || "",
            idFrontUrl: data.idFrontUrl || "",
            idBackUrl: data.idBackUrl || "",
            selfieUrl: data.selfieUrl || "",
            addressProofUrl: data.addressProofUrl || "",
            kycStatus: data.kycStatus || "pending",
            kycSubmittedAt: normalizeDate(data.kycSubmittedAt),
            onboardingCompletedAt: normalizeDate(data.onboardingCompletedAt),
            verifiedAt: normalizeDate(data.verifiedAt),
            rejectedAt: normalizeDate(data.rejectedAt),
            rejectedReason: data.rejectedReason || "",
          })
        })

        if (!active) return

        const pending = users.filter((u) => u.kycStatus === "pending")
        const verified = users.filter((u) => u.kycStatus === "verified")
        const rejected = users.filter((u) => u.kycStatus === "rejected")

        setStats({
          totalSubmissions: users.length,
          pendingReview: pending.length,
          verifiedCount: verified.length,
          rejectedCount: rejected.length,
        })

        users.sort((a, b) => (b.kycSubmittedAt?.getTime() || 0) - (a.kycSubmittedAt?.getTime() || 0))
        setAllRecords(users)
      } catch (error) {
        console.error("Error fetching KYC data:", error)
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchData()
    return () => {
      active = false
    }
  }, [])

  const filteredRecords = useMemo(() => {
    let result = allRecords

    if (statusFilter !== "all") {
      result = result.filter((r) => r.kycStatus === statusFilter)
    }

    if (idTypeFilter !== "all") {
      result = result.filter((r) => r.idType === idTypeFilter)
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.idNumber.toLowerCase().includes(q) ||
          r.id.toLowerCase().includes(q)
      )
    }

    return result
  }, [allRecords, statusFilter, idTypeFilter, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / ITEMS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedRecords = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE
    return filteredRecords.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredRecords, safePage])

  useEffect(() => {
    setCurrentPage(1)
  }, [statusFilter, idTypeFilter, searchQuery])

  function getStatusBadge(status: string) {
    if (status === "pending")
      return (
        <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40">
          <Clock className="mr-1 h-3 w-3" /> Pending
        </Badge>
      )
    if (status === "verified")
      return (
        <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
          <Check className="mr-1 h-3 w-3" /> Verified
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

  function openDetail(record: KYCUserRecord) {
    setSelectedRecord(record)
    setActionMessage(null)
    setDetailOpen(true)
  }

  function handleApproveClick() {
    if (!selectedRecord) return
    setApproveOpen(true)
  }

  function handleRejectClick() {
    if (!selectedRecord) return
    setRejectReason("")
    setRejectOpen(true)
  }

  async function confirmApprove() {
    if (!selectedRecord || actionInProgress) return
    setActionInProgress(true)
    setActionMessage(null)
    try {
      const { updateDoc, doc } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")
      const { loadActionFees, getActionFee, chargeFeeFromBalance, formatFeeAmount } = await import("@/lib/action-fees")
      const record = selectedRecord

      const fee = getActionFee(await loadActionFees(), "kycApproval")
      let feeNote = ""
      if (fee) {
        const charged = await chargeFeeFromBalance({
          userId: record.id,
          fee,
          description: "KYC verification fee",
        })
        if (charged.error) {
          setActionMessage({ type: "error", text: charged.error })
          setActionInProgress(false)
          return
        }
        feeNote = ` A ${formatFeeAmount(fee)} fee was charged.`
      }

      await updateDoc(doc(db, "users", record.id), {
        kycStatus: "verified",
        verifiedAt: new Date(),
        updatedAt: new Date(),
      })

      setSelectedRecord({ ...record, kycStatus: "verified", verifiedAt: new Date() })
      setActionMessage({ type: "success", text: `KYC verification approved successfully.${feeNote}` })
      setApproveOpen(false)
      await refreshData()
    } catch (error) {
      console.error("Error approving KYC:", error)
      setActionMessage({ type: "error", text: "Failed to approve KYC. Please try again." })
    } finally {
      setActionInProgress(false)
    }
  }

  async function confirmReject() {
    if (!selectedRecord || actionInProgress) return
    if (!rejectReason.trim()) {
      setActionMessage({ type: "error", text: "Please provide a reason for rejection." })
      return
    }
    setActionInProgress(true)
    setActionMessage(null)
    try {
      const { updateDoc, doc } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")
      const record = selectedRecord

      await updateDoc(doc(db, "users", record.id), {
        kycStatus: "rejected",
        rejectedAt: new Date(),
        rejectedReason: rejectReason.trim(),
        updatedAt: new Date(),
      })

      setSelectedRecord({ ...record, kycStatus: "rejected", rejectedAt: new Date(), rejectedReason: rejectReason.trim() })
      setActionMessage({ type: "success", text: "KYC verification rejected." })
      setRejectOpen(false)
      await refreshData()
    } catch (error) {
      console.error("Error rejecting KYC:", error)
      setActionMessage({ type: "error", text: "Failed to reject KYC. Please try again." })
    } finally {
      setActionInProgress(false)
    }
  }

  async function refreshData() {
    try {
      const usersSnap = await safeGetDocs("users")
      const freshMap = new Map<string, any>()
      usersSnap.forEach((doc: any) => {
        const data = doc.data()
        if (data?.kycStatus) {
          freshMap.set(doc.id, data)
        }
      })

      const updated = allRecords.map((r) => {
        const fresh = freshMap.get(r.id)
        if (!fresh) return r
        return {
          ...r,
          kycStatus: fresh.kycStatus || r.kycStatus,
          verifiedAt: fresh.verifiedAt ? normalizeDate(fresh.verifiedAt) : r.verifiedAt,
          rejectedAt: fresh.rejectedAt ? normalizeDate(fresh.rejectedAt) : r.rejectedAt,
          rejectedReason: fresh.rejectedReason || r.rejectedReason,
        }
      })
      setAllRecords(updated)

      const pending = updated.filter((u) => u.kycStatus === "pending")
      const verified = updated.filter((u) => u.kycStatus === "verified")
      const rejected = updated.filter((u) => u.kycStatus === "rejected")
      setStats((prev) => ({
        ...prev,
        pendingReview: pending.length,
        verifiedCount: verified.length,
        rejectedCount: rejected.length,
      }))
    } catch (error) {
      console.error("Error refreshing KYC data:", error)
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
        <h1 className="text-2xl font-bold text-slate-100 md:text-3xl">KYC Verification</h1>
        <p className="mt-1 text-sm text-slate-400">
          Review and manage identity verification submissions from users across the platform.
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
              <ShieldCheck className="h-4 w-4 text-amber-400" /> Total Submissions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.totalSubmissions}</div>
            <p className="text-xs text-slate-500 mt-1">all KYC records</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-400" /> Pending Review
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.pendingReview}</div>
            <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className="bg-amber-500 transition-all"
                style={{
                  width: `${stats.totalSubmissions > 0 ? Math.round((stats.pendingReview / stats.totalSubmissions) * 100) : 0}%`,
                }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">awaiting review</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Verified
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.verifiedCount}</div>
            <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className="bg-emerald-500 transition-all"
                style={{
                  width: `${stats.totalSubmissions > 0 ? Math.round((stats.verifiedCount / stats.totalSubmissions) * 100) : 0}%`,
                }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">approved identities</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <XCircle className="h-4 w-4 text-red-400" /> Rejected
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.rejectedCount}</div>
            <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className="bg-red-500 transition-all"
                style={{
                  width: `${stats.totalSubmissions > 0 ? Math.round((stats.rejectedCount / stats.totalSubmissions) * 100) : 0}%`,
                }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">rejected submissions</p>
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
              placeholder="Search by name, email, ID number, or user ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-900/80 border-slate-700/70 pl-9 text-slate-200 placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { value: "all", label: "All Status" },
              { value: "pending", label: "Pending" },
              { value: "verified", label: "Verified" },
              { value: "rejected", label: "Rejected" },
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

          <div className="flex flex-wrap gap-2">
            {[
              { value: "all", label: "All ID Types" },
              { value: "drivers-license", label: "Driver's License" },
              { value: "passport", label: "Passport" },
              { value: "id-card", label: "ID Card" },
            ].map((tab) => (
              <Button
                key={tab.value}
                variant="ghost"
                size="sm"
                onClick={() => setIdTypeFilter(tab.value)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  idTypeFilter === tab.value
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
      <p className="text-sm text-slate-400">
        Showing {filteredRecords.length} record{filteredRecords.length !== 1 ? "s" : ""}
        {filteredRecords.length !== allRecords.length && ` (filtered from ${allRecords.length})`}
      </p>

      {/* Mobile list */}
      <div className="md:hidden flex flex-col gap-3">
        {paginatedRecords.map((record) => (
          <Card
            key={record.id}
            className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50 cursor-pointer"
            onClick={() => openDetail(record)}
          >
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-100">{record.name}</span>
                    {getStatusBadge(record.kycStatus)}
                  </div>
                  <p className="text-xs text-slate-500">{record.email}</p>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                    <Shield className="h-3 w-3 text-slate-500" />
                    <span>{getIdTypeLabel(record.idType)}</span>
                    <span className="text-slate-600">·</span>
                    <span>{record.idNumber}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Submitted {record.kycSubmittedAt ? formatDate(record.kycSubmittedAt) : "—"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => { e.stopPropagation(); openDetail(record) }}
                  className="text-sky-400 hover:text-sky-300"
                >
                  <Eye className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {paginatedRecords.length === 0 && (
          <div className="py-8 text-center text-sm text-slate-500">No KYC records found matching your criteria.</div>
        )}
      </div>

      {/* Desktop table */}
      <Card className="hidden md:block bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-slate-700/50 hover:bg-transparent">
                <TableHead className="text-slate-400">Name</TableHead>
                <TableHead className="text-slate-400">Email</TableHead>
                <TableHead className="text-slate-400">ID Type</TableHead>
                <TableHead className="text-slate-400">ID Number</TableHead>
                <TableHead className="text-slate-400">Status</TableHead>
                <TableHead className="text-slate-400">Submitted</TableHead>
                <TableHead className="text-slate-400 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedRecords.length === 0 ? (
                <TableRow className="border-slate-700/50 hover:bg-transparent">
                  <TableCell colSpan={7} className="py-8 text-center text-slate-500">
                    No KYC records found.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedRecords.map((record) => (
                  <TableRow key={record.id} className="border-slate-700/50 hover:bg-slate-800/40">
                    <TableCell>
                      <p className="text-sm font-medium text-slate-200">{record.name}</p>
                    </TableCell>
                    <TableCell className="text-xs text-slate-400">{record.email}</TableCell>
                    <TableCell className="text-xs text-slate-300">{getIdTypeLabel(record.idType)}</TableCell>
                    <TableCell className="text-xs text-slate-300 font-mono">{record.idNumber}</TableCell>
                    <TableCell>{getStatusBadge(record.kycStatus)}</TableCell>
                    <TableCell className="text-xs text-slate-400">
                      {record.kycSubmittedAt ? formatDate(record.kycSubmittedAt) : "—"}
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
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pagination */}
      {filteredRecords.length > 0 && (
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

      {/* Detail Dialog */}
      <AppModal
        open={detailOpen}
        onOpenChange={setDetailOpen}
        size="md"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-amber-400" /> KYC Verification Details
          </span>
        }
        description={<span className="text-slate-400">{selectedRecord?.name || "User record"}</span>}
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
        <div className="space-y-4">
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

          {selectedRecord && (
            <div className="space-y-4">
              {/* Identity Document */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Identity Document
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Document Type</p>
                    <p className="mt-0.5 flex items-center gap-1 text-slate-300">
                      <FileCheck className="h-3.5 w-3.5 text-amber-400" />
                      {getIdTypeLabel(selectedRecord.idType)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">ID Number</p>
                    <p className="mt-0.5 text-slate-300 font-mono">{selectedRecord.idNumber}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">KYC Status</p>
                    <div className="mt-0.5">{getStatusBadge(selectedRecord.kycStatus)}</div>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Submitted</p>
                    <p className="mt-0.5 text-slate-300">
                      {selectedRecord.kycSubmittedAt ? formatDate(selectedRecord.kycSubmittedAt) : "—"}
                    </p>
                  </div>
                  {selectedRecord.verifiedAt && (
                    <div>
                      <p className="text-xs text-slate-500">Verified At</p>
                      <p className="mt-0.5 text-emerald-400">{formatDate(selectedRecord.verifiedAt)}</p>
                    </div>
                  )}
                  {selectedRecord.rejectedAt && (
                    <div>
                      <p className="text-xs text-slate-500">Rejected At</p>
                      <p className="mt-0.5 text-red-400">{formatDate(selectedRecord.rejectedAt)}</p>
                    </div>
                  )}
                </div>
                {selectedRecord.rejectedReason && (
                  <div className="mt-3">
                    <p className="text-xs text-slate-500">Rejection Reason</p>
                    <p className="mt-0.5 rounded bg-red-500/10 p-2 text-sm text-red-300">
                      {selectedRecord.rejectedReason}
                    </p>
                  </div>
                )}

                <div className="mt-4 border-t border-slate-700/50 pt-3">
                  <p className="mb-2 text-xs text-slate-500">Uploaded Documents</p>
                  {(() => {
                    const docs = [
                      { label: "ID (front)", url: selectedRecord.idFrontUrl },
                      { label: "ID (back)", url: selectedRecord.idBackUrl },
                      { label: "Selfie", url: selectedRecord.selfieUrl },
                      { label: "Proof of address", url: selectedRecord.addressProofUrl },
                    ].filter((d) => !!d.url)

                    if (docs.length === 0) {
                      return (
                        <p className="rounded border border-dashed border-slate-700 bg-slate-900/40 p-3 text-center text-xs text-slate-500">
                          No documents uploaded yet
                        </p>
                      )
                    }

                    return (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {docs.map((doc) => (
                          <a
                            key={doc.label}
                            href={doc.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group overflow-hidden rounded-lg border border-slate-700/50 bg-slate-900"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={doc.url}
                              alt={doc.label}
                              className="aspect-[4/3] w-full object-cover transition group-hover:scale-105"
                            />
                            <p className="truncate px-2 py-1.5 text-[11px] text-slate-400">{doc.label}</p>
                          </a>
                        ))}
                      </div>
                    )
                  })()}
                </div>
              </div>

              {/* Personal Information */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Personal Information
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Full Name</p>
                    <p className="mt-0.5 text-slate-300">{selectedRecord.name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Email</p>
                    <p className="mt-0.5 text-slate-300">{selectedRecord.email}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Phone</p>
                    <p className="mt-0.5 text-slate-300">{selectedRecord.phoneNumber || "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Date of Birth</p>
                    <p className="mt-0.5 text-slate-300">{selectedRecord.dateOfBirth || "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Gender</p>
                    <p className="mt-0.5 capitalize text-slate-300">{selectedRecord.gender || "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Marital Status</p>
                    <p className="mt-0.5 capitalize text-slate-300">{selectedRecord.maritalStatus || "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Employment</p>
                    <p className="mt-0.5 capitalize text-slate-300">{selectedRecord.employmentStatus || "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Occupation</p>
                    <p className="mt-0.5 text-slate-300">{selectedRecord.occupation || "—"}</p>
                  </div>
                </div>
              </div>

              {/* Residential Address */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Residential Address
                </h3>
                <div className="grid grid-cols-1 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Address</p>
                    <p className="mt-0.5 text-slate-300">{selectedRecord.address || "—"}</p>
                  </div>
                  {selectedRecord.city || selectedRecord.state ? (
                    <div>
                      <p className="text-xs text-slate-500">City / State</p>
                      <p className="mt-0.5 text-slate-300">
                        {selectedRecord.city || "—"}
                        {selectedRecord.state ? `, ${selectedRecord.state}` : ""}
                      </p>
                    </div>
                  ) : null}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-slate-500">Zip Code</p>
                      <p className="mt-0.5 text-slate-300">{selectedRecord.zipCode || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Country</p>
                      <p className="mt-0.5 text-slate-300">{selectedRecord.country || "—"}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              {selectedRecord.kycStatus === "pending" && (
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
                    onClick={handleRejectClick}
                    disabled={actionInProgress}
                    variant="outline"
                    className="flex-1 border-red-500/40 text-red-300 hover:bg-red-500/10 hover:text-red-200"
                  >
                    <XCircle className="mr-2 h-4 w-4" />
                    Reject
                  </Button>
                </div>
              )}

              {selectedRecord.kycStatus === "rejected" && (
                <p className="text-sm text-slate-400">
                  This submission was rejected. The user may resubmit their KYC documents for review.
                </p>
              )}
            </div>
          )}
        </div>
      </AppModal>

      {/* Approve Confirmation Dialog */}
      <AppModal
        open={approveOpen}
        onOpenChange={setApproveOpen}
        size="sm"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2">
            <Check className="h-5 w-5 text-emerald-400" /> Approve KYC Verification
          </span>
        }
        description={
          <span className="text-slate-400">
            Confirm identity verification for this user. This action can be reversed.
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
                  <Check className="mr-2 h-4 w-4" />
                  Confirm Approval
                </>
              )}
            </Button>
          </>
        }
      >
        <div className="space-y-2 text-sm text-slate-300">
          <p>
            Are you sure you want to approve KYC verification for{" "}
            <span className="font-semibold text-slate-100">{selectedRecord?.name}</span>?
          </p>
          <p className="text-xs text-slate-500">
            The user will be notified and their KYC status will be set to Verified.
          </p>
        </div>
      </AppModal>

      {/* Reject Confirmation Dialog */}
      <AppModal
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        size="sm"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2">
            <XCircle className="h-5 w-5 text-red-400" /> Reject KYC Verification
          </span>
        }
        description={
          <span className="text-slate-400">
            Provide a reason for rejecting this verification. The user will see this message.
          </span>
        }
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setRejectOpen(false)}
              disabled={actionInProgress}
              className="text-slate-400 hover:text-slate-200"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmReject}
              disabled={actionInProgress}
              className="bg-red-600 hover:bg-red-500 text-white"
            >
              {actionInProgress ? (
                <>
                  <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-transparent" />
                  Processing...
                </>
              ) : (
                <>
                  <XCircle className="mr-2 h-4 w-4" />
                  Confirm Rejection
                </>
              )}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-slate-300">
          <p>
            Reject KYC verification for{" "}
            <span className="font-semibold text-slate-100">{selectedRecord?.name}</span>?
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Rejection Reason *</label>
            <Textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain why this submission is being rejected..."
              className="min-h-[100px] bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
            />
          </div>
        </div>
      </AppModal>
    </div>
  )
}