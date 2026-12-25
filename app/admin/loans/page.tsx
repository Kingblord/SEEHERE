"use client"

import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AppModal, AppSelect } from "@/components/ui/app-shell"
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
  Banknote,
  Briefcase,
  Building,
  Calendar,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  GraduationCap,
  Home,
  Landmark,
  Loader2,
  Plus,
  Search,
  TrendingUp,
  Users as UsersIcon,
  XCircle,
} from "lucide-react"
import { safeGetDocs } from "@/lib/safe-doc"
import { formatCurrency, formatDate, normalizeDate } from "@/lib/admin-helpers"
import { getUserDisplayName, getFallbackDisplayName } from "@/lib/user-utils"

const ITEMS_PER_PAGE = 10

interface LoanRecord {
  id: string
  userId: string
  userName: string
  userEmail: string
  loanType: string
  amount: number
  interestRate: number
  termMonths: number
  monthlyPayment: number
  remainingBalance: number
  status: LoanStatus
  appliedAt: Date | null
  approvedAt: Date | null
  nextPaymentDate: string
  purpose?: string
}

type LoanStatus = "pending" | "approved" | "active" | "completed" | "rejected" | "defaulted"

interface AppUser {
  id: string
  name: string
  email: string
}

const LOAN_TYPE_LABELS: Record<string, string> = {
  personal: "Personal Loan",
  home: "Home Mortgage",
  auto: "Auto Loan",
  student: "Student Loan",
  business: "Business Loan",
}

const LOAN_TYPE_ICONS: Record<string, any> = {
  personal: Briefcase,
  home: Home,
  auto: Car,
  student: GraduationCap,
  business: Briefcase,
}

export default function AdminLoansPage() {
  const [allLoans, setAllLoans] = useState<LoanRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [currentPage, setCurrentPage] = useState(1)

  // Detail dialog
  const [selectedLoan, setSelectedLoan] = useState<LoanRecord | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  // Action dialogs
  const [actionLoan, setActionLoan] = useState<LoanRecord | null>(null)
  const [showApproveDialog, setShowApproveDialog] = useState(false)
  const [showRejectDialog, setShowRejectDialog] = useState(false)
  const [showActivateDialog, setShowActivateDialog] = useState(false)
  const [showCompleteDialog, setShowCompleteDialog] = useState(false)
  const [showDefaultDialog, setShowDefaultDialog] = useState(false)
  const [actionProcessing, setActionProcessing] = useState(false)
  const [actionError, setActionError] = useState("")

  // Approve fields
  const [approveInterestRate, setApproveInterestRate] = useState("")
  const [approveTermMonths, setApproveTermMonths] = useState("")

  // Reject fields
  const [rejectReason, setRejectReason] = useState("")

  // Activate fields
  const [activateMonthlyPayment, setActivateMonthlyPayment] = useState("")

  // Complete / Default — confirm only

  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const [stats, setStats] = useState({
    total: 0,
    totalAmount: 0,
    pendingCount: 0,
    activeCount: 0,
    completedCount: 0,
  })

  useEffect(() => {
    let active = true
    async function fetchData() {
      setLoading(true)
      try {
        const [usersSnap, loansSnap] = await Promise.all([
          safeGetDocs("users"),
          safeGetDocs("loans"),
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

        const loanList: LoanRecord[] = []
        loansSnap.forEach((doc: any) => {
          const data = doc.data()
          const user = usersMap.get(data?.userId || "") || { name: getFallbackDisplayName({ userId: data?.userId, email: data?.userEmail }), email: "" }
          loanList.push({
            id: doc.id,
            userId: data?.userId || "",
            userName: user.name,
            userEmail: user.email,
            loanType: data?.loanType || "personal",
            amount: data?.amount || 0,
            interestRate: data?.interestRate || 0,
            termMonths: data?.termMonths || 0,
            monthlyPayment: data?.monthlyPayment || 0,
            remainingBalance: data?.remainingBalance || data?.amount || 0,
            status: data?.status || "pending",
            appliedAt: normalizeDate(data?.appliedAt || data?.createdAt),
            approvedAt: data?.approvedAt ? normalizeDate(data.approvedAt) : null,
            nextPaymentDate: data?.nextPaymentDate || "",
            purpose: data?.purpose || "",
          })
        })

        if (!active) return

        const totalAmount = loanList.reduce((sum, l) => sum + l.amount, 0)
        setStats({
          total: loanList.length,
          totalAmount,
          pendingCount: loanList.filter((l) => l.status === "pending").length,
          activeCount: loanList.filter((l) => l.status === "active").length,
          completedCount: loanList.filter((l) => l.status === "completed").length,
        })

        loanList.sort((a, b) => (b.appliedAt?.getTime() || 0) - (a.appliedAt?.getTime() || 0))
        setAllLoans(loanList)
      } catch (error) {
        console.error("Error fetching loans:", error)
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchData()
    return () => {
      active = false
    }
  }, [])

  const filteredLoans = useMemo(() => {
    let result = allLoans
    if (statusFilter !== "all") {
      result = result.filter((l) => l.status === statusFilter)
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (l) =>
          l.userName.toLowerCase().includes(q) ||
          l.userEmail.toLowerCase().includes(q) ||
          l.loanType.toLowerCase().includes(q) ||
          l.id.toLowerCase().includes(q) ||
          (l.purpose && l.purpose.toLowerCase().includes(q))
      )
    }
    return result
  }, [allLoans, searchQuery, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filteredLoans.length / ITEMS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedLoans = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE
    return filteredLoans.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredLoans, safePage])

  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, statusFilter])

  function openDetail(loan: LoanRecord) {
    setSelectedLoan(loan)
    setDetailOpen(true)
  }

  // Action helpers
  function openApprove(loan: LoanRecord) {
    setActionLoan(loan)
    setApproveInterestRate(loan.interestRate > 0 ? String(loan.interestRate) : "8.5")
    setApproveTermMonths(loan.termMonths > 0 ? String(loan.termMonths) : "12")
    setActionError("")
    setShowApproveDialog(true)
  }

  function openReject(loan: LoanRecord) {
    setActionLoan(loan)
    setRejectReason("")
    setActionError("")
    setShowRejectDialog(true)
  }

  function openActivate(loan: LoanRecord) {
    setActionLoan(loan)
    setActivateMonthlyPayment(loan.monthlyPayment > 0 ? String(loan.monthlyPayment) : String(Math.round(loan.amount / 12)))
    setActionError("")
    setShowActivateDialog(true)
  }

  function openComplete(loan: LoanRecord) {
    setActionLoan(loan)
    setActionError("")
    setShowCompleteDialog(true)
  }

  function openDefault(loan: LoanRecord) {
    setActionLoan(loan)
    setActionError("")
    setShowDefaultDialog(true)
  }

  function closeAllActions() {
    setShowApproveDialog(false)
    setShowRejectDialog(false)
    setShowActivateDialog(false)
    setShowCompleteDialog(false)
    setShowDefaultDialog(false)
    setActionLoan(null)
    setActionProcessing(false)
    setActionError("")
  }

  async function executeAction(action: string) {
    if (!actionLoan) return

    setActionProcessing(true)
    setActionError("")
    setActionMessage(null)

    try {
      const { updateDoc, doc, serverTimestamp } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")

      const updates: Record<string, any> = {}

      switch (action) {
        case "approve": {
          const rate = Number(approveInterestRate)
          const term = Number(approveTermMonths)
          if (rate <= 0 || term <= 0) {
            setActionError("Interest rate and term must be greater than 0.")
            setActionProcessing(false)
            return
          }
          const monthlyPayment = Math.round((actionLoan.amount * (rate / 100 / 12) * Math.pow(1 + rate / 100 / 12, term)) / (Math.pow(1 + rate / 100 / 12, term) - 1) * 100) / 100
          updates.status = "approved"
          updates.interestRate = rate
          updates.termMonths = term
          updates.monthlyPayment = monthlyPayment
          updates.approvedAt = serverTimestamp()
          break
        }
        case "reject": {
          if (!rejectReason.trim()) {
            setActionError("Please provide a reason for rejection.")
            setActionProcessing(false)
            return
          }
          updates.status = "rejected"
          updates.rejectionReason = rejectReason.trim()
          updates.updatedAt = serverTimestamp()
          break
        }
        case "activate": {
          const mp = Number(activateMonthlyPayment)
          if (mp <= 0) {
            setActionError("Monthly payment must be greater than 0.")
            setActionProcessing(false)
            return
          }
          updates.status = "active"
          updates.monthlyPayment = mp
          updates.remainingBalance = actionLoan.amount
          updates.updatedAt = serverTimestamp()
          break
        }
        case "complete": {
          updates.status = "completed"
          updates.remainingBalance = 0
          updates.updatedAt = serverTimestamp()
          break
        }
        case "default": {
          updates.status = "defaulted"
          updates.updatedAt = serverTimestamp()
          break
        }
      }

      await updateDoc(doc(db, "loans", actionLoan.id), updates)

      let feeNote = ""
      if (action === "approve" && actionLoan.userId) {
        const { loadActionFees, getActionFee, chargeFeeFromBalance, formatFeeAmount } = await import("@/lib/action-fees")
        const fee = getActionFee(await loadActionFees(), "loanApproval")
        if (fee) {
          const charged = await chargeFeeFromBalance({
            userId: actionLoan.userId,
            fee,
            description: "Loan approval fee",
          })
          if (charged.error) {
            feeNote = ` The approval fee could not be charged: ${charged.error}`
          } else {
            feeNote = ` A ${formatFeeAmount(fee)} approval fee was charged.`
          }
        }
      }

      const actionLabel = action.charAt(0).toUpperCase() + action.slice(1)
      setActionMessage({ type: "success", text: `Loan ${actionLabel.toLowerCase()}d successfully.${feeNote}` })
      closeAllActions()
      await refreshLoanData()
    } catch (error) {
      console.error(`Error executing loan ${action}:`, error)
      setActionError(`Failed to ${action} loan. Please try again.`)
    } finally {
      setActionProcessing(false)
    }
  }

  async function refreshLoanData() {
    try {
      const [usersSnap, loansSnap] = await Promise.all([
        safeGetDocs("users"),
        safeGetDocs("loans"),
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

      const loanList: LoanRecord[] = []
      loansSnap.forEach((doc: any) => {
        const data = doc.data()
        const user = usersMap.get(data?.userId || "") || { name: getFallbackDisplayName({ userId: data?.userId, email: data?.userEmail }), email: "" }
        loanList.push({
          id: doc.id,
          userId: data?.userId || "",
          userName: user.name,
          userEmail: user.email,
          loanType: data?.loanType || "personal",
          amount: data?.amount || 0,
          interestRate: data?.interestRate || 0,
          termMonths: data?.termMonths || 0,
          monthlyPayment: data?.monthlyPayment || 0,
          remainingBalance: data?.remainingBalance || data?.amount || 0,
          status: data?.status || "pending",
          appliedAt: normalizeDate(data?.appliedAt || data?.createdAt),
          approvedAt: data?.approvedAt ? normalizeDate(data.approvedAt) : null,
          nextPaymentDate: data?.nextPaymentDate || "",
          purpose: data?.purpose || "",
        })
      })

      const totalAmount = loanList.reduce((sum, l) => sum + l.amount, 0)
      setStats({
        total: loanList.length,
        totalAmount,
        pendingCount: loanList.filter((l) => l.status === "pending").length,
        activeCount: loanList.filter((l) => l.status === "active").length,
        completedCount: loanList.filter((l) => l.status === "completed").length,
      })

      loanList.sort((a, b) => (b.appliedAt?.getTime() || 0) - (a.appliedAt?.getTime() || 0))
      setAllLoans(loanList)
    } catch (error) {
      console.error("Error refreshing loans:", error)
    }
  }

  function getStatusBadge(status: LoanStatus) {
    switch (status) {
      case "pending":
        return (
          <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40">
            <Clock className="mr-1 h-3 w-3" /> Pending
          </Badge>
        )
      case "approved":
        return (
          <Badge className="bg-sky-500/20 text-sky-300 border-sky-500/40">
            <Check className="mr-1 h-3 w-3" /> Approved
          </Badge>
        )
      case "active":
        return (
          <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
            <TrendingUp className="mr-1 h-3 w-3" /> Active
          </Badge>
        )
      case "completed":
        return (
          <Badge className="bg-sky-500/20 text-sky-300 border-sky-500/40">
                  <Check className="mr-1 h-3 w-3" /> Completed
          </Badge>
        )
      case "rejected":
        return (
          <Badge className="bg-red-500/20 text-red-300 border-red-500/40">
            <XCircle className="mr-1 h-3 w-3" /> Rejected
          </Badge>
        )
      case "defaulted":
        return (
          <Badge className="bg-red-500/20 text-red-300 border-red-500/40">
            <AlertCircle className="mr-1 h-3 w-3" /> Defaulted
          </Badge>
        )
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  function getLoanTypeLabel(type: string) {
    return LOAN_TYPE_LABELS[type] || type.charAt(0).toUpperCase() + type.slice(1)
  }

  function getLoanTypeIcon(type: string) {
    const Icon = LOAN_TYPE_ICONS[type]
    return Icon ? <Icon className="h-4 w-4" /> : <Landmark className="h-4 w-4" />
  }

  function canApprove(loan: LoanRecord) {
    return loan.status === "pending"
  }

  function canReject(loan: LoanRecord) {
    return loan.status === "pending" || loan.status === "approved"
  }

  function canActivate(loan: LoanRecord) {
    return loan.status === "approved"
  }

  function canComplete(loan: LoanRecord) {
    return loan.status === "active"
  }

  function canDefault(loan: LoanRecord) {
    return loan.status === "active"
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
          <h1 className="text-2xl font-bold text-slate-100 md:text-3xl">Loans</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage loan applications: review, approve, activate, and track loans across the platform.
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
              <Landmark className="h-4 w-4 text-amber-400" /> Total Loans
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.total}</div>
            <p className="text-xs text-slate-500 mt-1">all loan applications</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Banknote className="h-4 w-4 text-emerald-400" /> Total Value
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-emerald-400">
              {formatCurrency(stats.totalAmount)}
            </div>
            <p className="text-xs text-slate-500 mt-1">all loans combined</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-400" /> Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-amber-400">{stats.pendingCount}</div>
            <p className="text-xs text-slate-500 mt-1">awaiting review</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-sky-400" /> Active & Completed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">
              {stats.activeCount} / {stats.completedCount}
            </div>
            <p className="text-xs text-slate-500 mt-1">active / completed</p>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filter */}
      <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                type="text"
                placeholder="Search by user, loan type, purpose..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-slate-900/80 border-slate-700/70 pl-9 text-slate-200 placeholder:text-slate-500"
              />
            </div>
            <div className="w-full md:w-44">
              <AppSelect
                value={statusFilter}
                onValueChange={(v) => setStatusFilter(v)}
                placeholder="All Statuses"
                triggerClassName="border-slate-700/70 bg-slate-900/80 text-slate-200"
                options={[
                  { value: "all", label: "All Statuses" },
                  { value: "pending", label: "Pending" },
                  { value: "approved", label: "Approved" },
                  { value: "active", label: "Active" },
                  { value: "completed", label: "Completed" },
                  { value: "rejected", label: "Rejected" },
                  { value: "defaulted", label: "Defaulted" },
                ]}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Count */}
      <p className="text-sm text-slate-400">
        Showing {filteredLoans.length} loan{filteredLoans.length !== 1 ? "s" : ""}
        {filteredLoans.length !== allLoans.length && ` (filtered from ${allLoans.length})`}
      </p>

      {/* Mobile Card List */}
      <div className="md:hidden flex flex-col gap-3">
        {paginatedLoans.map((loan) => (
          <Card
            key={loan.id}
            className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50 cursor-pointer"
          >
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-100">{loan.userName}</span>
                    {getStatusBadge(loan.status)}
                  </div>
                  <p className="text-xs text-slate-500">
                    {getLoanTypeIcon(loan.loanType)} {getLoanTypeLabel(loan.loanType)}
                    <span className="text-slate-500 ml-1">&middot; {loan.userEmail}</span>
                  </p>
                  <p className="text-lg font-bold mt-1 text-slate-100">
                    {formatCurrency(loan.amount)}
                  </p>
                  <div className="flex items-center gap-2 flex-wrap mt-1">
                    <span className="text-xs text-slate-400">
                      {loan.interestRate > 0 ? `${loan.interestRate}%` : "—"} APR
                    </span>
                    <span className="text-xs text-slate-500">
                      {loan.appliedAt ? formatDate(loan.appliedAt) : "—"}
                    </span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => openDetail(loan)}
                  className="text-sky-400 hover:text-sky-300"
                >
                  <Eye className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {paginatedLoans.length === 0 && (
          <div className="py-8 text-center text-sm text-slate-500">No loans found.</div>
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <Table className="w-full border-slate-700/50">
          <TableHeader>
            <TableRow className="border-slate-700/50">
              <TableHead className="text-slate-400 text-xs">User</TableHead>
              <TableHead className="text-slate-400 text-xs">Loan Type</TableHead>
              <TableHead className="text-slate-400 text-xs text-right">Amount</TableHead>
              <TableHead className="text-slate-400 text-xs text-right">APR</TableHead>
              <TableHead className="text-slate-400 text-xs text-right">Term</TableHead>
              <TableHead className="text-slate-400 text-xs">Status</TableHead>
              <TableHead className="text-slate-400 text-xs">Applied</TableHead>
              <TableHead className="text-slate-400 text-xs text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedLoans.map((loan) => (
              <TableRow key={loan.id} className="border-slate-700/50 hover:bg-slate-800/40">
                <TableCell className="text-sm font-medium text-slate-200">
                  {loan.userName}
                  <span className="block text-xs text-slate-500">{loan.userEmail}</span>
                </TableCell>
                <TableCell className="text-xs text-slate-400">
                  <div className="flex items-center gap-1">
                    {getLoanTypeIcon(loan.loanType)}
                    <span>{getLoanTypeLabel(loan.loanType)}</span>
                  </div>
                </TableCell>
                <TableCell className="text-right text-sm font-mono text-slate-200">
                  {formatCurrency(loan.amount)}
                </TableCell>
                <TableCell className="text-right text-xs text-slate-400">
                  {loan.interestRate > 0 ? `${loan.interestRate}%` : "—"}
                </TableCell>
                <TableCell className="text-right text-xs text-slate-400">
                  {loan.termMonths > 0 ? `${loan.termMonths}mo` : "—"}
                </TableCell>
                <TableCell>{getStatusBadge(loan.status)}</TableCell>
                <TableCell className="text-xs text-slate-400">
                  {loan.appliedAt ? formatDate(loan.appliedAt) : "—"}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openDetail(loan)}
                      title="View details"
                      className="text-slate-400 hover:text-amber-300"
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {paginatedLoans.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-sm text-slate-500">
                  No loans found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {filteredLoans.length > ITEMS_PER_PAGE && (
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
            <Landmark className="h-5 w-5 text-amber-400" /> Loan Details
          </span>
        }
        description={
          <span className="text-slate-400">
            {selectedLoan ? getLoanTypeLabel(selectedLoan.loanType) : "Loan record"}
          </span>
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
          {selectedLoan && (
            <div className="space-y-4">
              {/* User Info */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Applicant
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Name</p>
                    <p className="mt-0.5 text-slate-300">{selectedLoan.userName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Email</p>
                    <p className="mt-0.5 text-slate-300">{selectedLoan.userEmail}</p>
                  </div>
                </div>
              </div>

              {/* Loan Info */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Loan Information
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Type</p>
                    <p className="mt-0.5 text-slate-300">
                      {getLoanTypeIcon(selectedLoan.loanType)}
                      <span className="ml-1">{getLoanTypeLabel(selectedLoan.loanType)}</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Status</p>
                    <p className="mt-0.5">{getStatusBadge(selectedLoan.status)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Amount</p>
                    <p className="mt-0.5 text-lg font-bold text-slate-100">
                      {formatCurrency(selectedLoan.amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Interest Rate</p>
                    <p className="mt-0.5 text-slate-300">
                      {selectedLoan.interestRate > 0 ? `${selectedLoan.interestRate}% APR` : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Term</p>
                    <p className="mt-0.5 text-slate-300">
                      {selectedLoan.termMonths > 0 ? `${selectedLoan.termMonths} months` : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Monthly Payment</p>
                    <p className="mt-0.5 text-slate-300">
                      {selectedLoan.monthlyPayment > 0 ? formatCurrency(selectedLoan.monthlyPayment) : "—"}
                    </p>
                  </div>
                  {selectedLoan.remainingBalance > 0 && (
                    <div>
                      <p className="text-xs text-slate-500">Remaining Balance</p>
                      <p className="mt-0.5 text-slate-300 font-mono">
                        {formatCurrency(selectedLoan.remainingBalance)}
                      </p>
                    </div>
                  )}
                  {selectedLoan.nextPaymentDate && (
                    <div>
                      <p className="text-xs text-slate-500">Next Payment</p>
                      <p className="mt-0.5 text-slate-300">{selectedLoan.nextPaymentDate}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Purpose */}
              {selectedLoan.purpose && (
                <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                    Purpose
                  </h3>
                  <p className="text-sm text-slate-300">{selectedLoan.purpose}</p>
                </div>
              )}

              {/* Timeline */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Timeline
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Applied</p>
                    <p className="mt-0.5 text-slate-300">
                      {selectedLoan.appliedAt ? formatDate(selectedLoan.appliedAt) : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Approved</p>
                    <p className="mt-0.5 text-slate-300">
                      {selectedLoan.approvedAt ? formatDate(selectedLoan.approvedAt) : "—"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Actions
                </h3>
                <div className="flex flex-wrap gap-2">
                  {canApprove(selectedLoan) && (
                    <Button
                      onClick={() => {
                        setDetailOpen(false)
                        setTimeout(() => openApprove(selectedLoan), 100)
                      }}
                      className="bg-emerald-700 hover:bg-emerald-600 text-white"
                    >
                      <Check className="h-4 w-4 mr-1" /> Approve
                    </Button>
                  )}
                  {canReject(selectedLoan) && (
                    <Button
                      onClick={() => {
                        setDetailOpen(false)
                        setTimeout(() => openReject(selectedLoan), 100)
                      }}
                      className="bg-red-700 hover:bg-red-600 text-white"
                    >
                      <XCircle className="h-4 w-4 mr-1" /> Reject
                    </Button>
                  )}
                  {canActivate(selectedLoan) && (
                    <Button
                      onClick={() => {
                        setDetailOpen(false)
                        setTimeout(() => openActivate(selectedLoan), 100)
                      }}
                      className="bg-sky-700 hover:bg-sky-600 text-white"
                    >
                      <Loader2 className="h-4 w-4 mr-1" /> Activate
                    </Button>
                  )}
                  {canComplete(selectedLoan) && (
                    <Button
                      onClick={() => {
                        setDetailOpen(false)
                        setTimeout(() => openComplete(selectedLoan), 100)
                      }}
                      className="bg-emerald-700 hover:bg-emerald-600 text-white"
                    >
                      <Check className="h-4 w-4 mr-1" /> Mark Completed
                    </Button>
                  )}
                  {canDefault(selectedLoan) && (
                    <Button
                      onClick={() => {
                        setDetailOpen(false)
                        setTimeout(() => openDefault(selectedLoan), 100)
                      }}
                      className="bg-red-700 hover:bg-red-600 text-white"
                    >
                      <AlertCircle className="h-4 w-4 mr-1" /> Mark Defaulted
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}

      </AppModal>

      {/* Approve Dialog */}
      <AppModal
        open={showApproveDialog}
        onOpenChange={setShowApproveDialog}
        size="sm"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2 text-lg font-semibold">
            <Check className="h-5 w-5 text-emerald-400" /> Approve Loan
          </span>
        }
        description={
          <span className="text-slate-400">
            {actionLoan ? `${getLoanTypeLabel(actionLoan.loanType)} — ${formatCurrency(actionLoan.amount)}` : ""}
          </span>
        }
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setShowApproveDialog(false)
                setActionLoan(null)
                setActionError("")
              }}
              className="text-slate-400 hover:text-slate-200"
            >
              Cancel
            </Button>
            <Button
              onClick={() => executeAction("approve")}
              disabled={actionProcessing}
              className="bg-emerald-700 hover:bg-emerald-600 text-white"
            >
              {actionProcessing ? (
                <span className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Processing...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Check className="h-4 w-4" /> Approve Loan
                </span>
              )}
            </Button>
          </>
        }
      >
          {actionError && (
            <div className="mb-3 rounded-lg border border-red-700/30 bg-red-900/20 p-2 text-sm text-red-300">
              <AlertCircle className="h-3 w-3 mr-1 inline" /> {actionError}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Interest Rate (% APR)</label>
              <Input
                type="number"
                value={approveInterestRate}
                onChange={(e) => setApproveInterestRate(e.target.value)}
                min="0"
                step="0.01"
                className="bg-slate-900/80 border-slate-700/70 text-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Term (Months)</label>
              <Input
                type="number"
                value={approveTermMonths}
                onChange={(e) => setApproveTermMonths(e.target.value)}
                min="1"
                step="1"
                className="bg-slate-900/80 border-slate-700/70 text-slate-200"
              />
            </div>
          </div>
      </AppModal>

      {/* Reject Dialog */}
      <AppModal
        open={showRejectDialog}
        onOpenChange={setShowRejectDialog}
        size="sm"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2 text-lg font-semibold">
            <XCircle className="h-5 w-5 text-red-400" /> Reject Loan
          </span>
        }
        description={
          <span className="text-slate-400">
            {actionLoan ? `${getLoanTypeLabel(actionLoan.loanType)} — ${formatCurrency(actionLoan.amount)}` : ""}
          </span>
        }
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setShowRejectDialog(false)
                setActionLoan(null)
                setActionError("")
              }}
              className="text-slate-400 hover:text-slate-200"
            >
              Cancel
            </Button>
            <Button
              onClick={() => executeAction("reject")}
              disabled={actionProcessing}
              className="bg-red-700 hover:bg-red-600 text-white"
            >
              {actionProcessing ? (
                <span className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Processing...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <XCircle className="h-4 w-4" /> Reject Loan
                </span>
              )}
            </Button>
          </>
        }
      >
          {actionError && (
            <div className="mb-3 rounded-lg border border-red-700/30 bg-red-900/20 p-2 text-sm text-red-300">
              <AlertCircle className="h-3 w-3 mr-1 inline" /> {actionError}
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1">Reason for Rejection</label>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain why this loan is rejected..."
              rows={3}
              className="mt-1 w-full rounded-lg border border-slate-700/70 bg-slate-900/80 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-amber-500/70 focus:outline-none"
            />
          </div>
      </AppModal>

      {/* Activate Dialog */}
      <AppModal
        open={showActivateDialog}
        onOpenChange={setShowActivateDialog}
        size="sm"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2 text-lg font-semibold">
            <Loader2 className="h-5 w-5 text-sky-400" /> Activate Loan
          </span>
        }
        description={
          <span className="text-slate-400">
            Set the monthly payment and activate this loan.
            {actionLoan ? ` ${formatCurrency(actionLoan.amount)} at ${actionLoan.interestRate}% APR` : ""}
          </span>
        }
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setShowActivateDialog(false)
                setActionLoan(null)
                setActionError("")
              }}
              className="text-slate-400 hover:text-slate-200"
            >
              Cancel
            </Button>
            <Button
              onClick={() => executeAction("activate")}
              disabled={actionProcessing}
              className="bg-sky-700 hover:bg-sky-600 text-white"
            >
              {actionProcessing ? (
                <span className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Processing...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4" /> Activate Loan
                </span>
              )}
            </Button>
          </>
        }
      >
          {actionError && (
            <div className="mb-3 rounded-lg border border-red-700/30 bg-red-900/20 p-2 text-sm text-red-300">
              <AlertCircle className="h-3 w-3 mr-1 inline" /> {actionError}
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1">Monthly Payment</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
              <Input
                type="number"
                value={activateMonthlyPayment}
                onChange={(e) => setActivateMonthlyPayment(e.target.value)}
                min="0"
                step="0.01"
                className="bg-slate-900/80 border-slate-700/70 pl-7 text-slate-200"
              />
            </div>
          </div>
      </AppModal>

      {/* Complete Dialog */}
      <AppModal
        open={showCompleteDialog}
        onOpenChange={setShowCompleteDialog}
        size="sm"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2 text-lg font-semibold">
            <Check className="h-5 w-5 text-emerald-400" /> Complete Loan
          </span>
        }
        description={
          <span className="text-slate-400">
            Mark this loan as fully paid off. This action sets the remaining balance to zero.
            {actionLoan ? ` Remaining: ${formatCurrency(actionLoan.remainingBalance)}` : ""}
          </span>
        }
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setShowCompleteDialog(false)
                setActionLoan(null)
                setActionError("")
              }}
              className="text-slate-400 hover:text-slate-200"
            >
              Cancel
            </Button>
            <Button
              onClick={() => executeAction("complete")}
              disabled={actionProcessing}
              className="bg-emerald-700 hover:bg-emerald-600 text-white"
            >
              {actionProcessing ? (
                <span className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Processing...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Check className="h-4 w-4" /> Mark Completed
                </span>
              )}
            </Button>
          </>
        }
      >
          {actionError && (
            <div className="mb-3 rounded-lg border border-red-700/30 bg-red-900/20 p-2 text-sm text-red-300">
              <AlertCircle className="h-3 w-3 mr-1 inline" /> {actionError}
            </div>
          )}

          <p className="text-sm text-slate-300">
            Are you sure you want to mark this loan as completed?
          </p>
      </AppModal>

      {/* Default Dialog */}
      <AppModal
        open={showDefaultDialog}
        onOpenChange={setShowDefaultDialog}
        size="sm"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={
          <span className="flex items-center gap-2 text-lg font-semibold">
            <AlertCircle className="h-5 w-5 text-red-400" /> Mark as Defaulted
          </span>
        }
        description={
          <span className="text-slate-400">
            Mark this loan as defaulted. This is a serious action.
            {actionLoan ? ` Balance: ${formatCurrency(actionLoan.remainingBalance)}` : ""}
          </span>
        }
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setShowDefaultDialog(false)
                setActionLoan(null)
                setActionError("")
              }}
              className="text-slate-400 hover:text-slate-200"
            >
              Cancel
            </Button>
            <Button
              onClick={() => executeAction("default")}
              disabled={actionProcessing}
              className="bg-red-700 hover:bg-red-600 text-white"
            >
              {actionProcessing ? (
                <span className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Processing...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" /> Mark Defaulted
                </span>
              )}
            </Button>
          </>
        }
      >
          {actionError && (
            <div className="mb-3 rounded-lg border border-red-700/30 bg-red-900/20 p-2 text-sm text-red-300">
              <AlertCircle className="h-3 w-3 mr-1 inline" /> {actionError}
            </div>
          )}

          <p className="text-sm text-red-300">
            Are you sure? This will mark the loan as defaulted and may affect the user's credit.
          </p>
      </AppModal>
    </div>
  )
}
