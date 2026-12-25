"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { AppModal, AppSelect } from "@/components/ui/app-shell"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Landmark,
  Plus,
  Loader2,
  CheckCircle2,
  Clock,
  XCircle,
  TrendingUp,
  Calendar,
  DollarSign,
  PiggyBank,
  Home,
  Car,
  GraduationCap,
  Briefcase,
  Calculator,
} from "lucide-react"
import { doc, getDoc, collection, query, where, getDocs, addDoc, serverTimestamp } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { getCurrentUser } from "@/lib/auth-utils"
import { useToast } from "@/hooks/use-toast"

type Loan = {
  id: string
  loanType: string
  amount: number
  interestRate: number
  termMonths: number
  monthlyPayment: number
  remainingBalance: number
  status: "pending" | "approved" | "active" | "completed" | "rejected" | "defaulted"
  appliedAt: any
  approvedAt?: any
  nextPaymentDate?: string
  purpose?: string
}

const loanTypes = [
  { id: "personal", label: "Personal Loan", icon: Briefcase, rate: "8.99% - 17.99%", max: 50000, min: 1000 },
  { id: "home", label: "Home Mortgage", icon: Home, rate: "5.99% - 7.99%", max: 750000, min: 10000 },
  { id: "auto", label: "Auto Loan", icon: Car, rate: "6.49% - 12.99%", max: 100000, min: 5000 },
  { id: "student", label: "Student Loan", icon: GraduationCap, rate: "4.99% - 9.99%", max: 100000, min: 2000 },
  { id: "business", label: "Business Loan", icon: Briefcase, rate: "7.99% - 14.99%", max: 500000, min: 10000 },
]

export default function LoansPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [loans, setLoans] = useState<Loan[]>([])
  const [showApplyDialog, setShowApplyDialog] = useState(false)
  const [activeTab, setActiveTab] = useState("overview")

  // Application form
  const [loanType, setLoanType] = useState("")
  const [amount, setAmount] = useState("")
  const [termMonths, setTermMonths] = useState("")
  const [purpose, setPurpose] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    const user = getCurrentUser()
    if (!user) {
      router.push("/login")
      return
    }
    fetchLoans(user.uid)
  }, [router])

  const fetchLoans = async (userId: string) => {
    try {
      const q = query(collection(db, "loans"), where("userId", "==", userId))
      const snapshot = await getDocs(q)
      const fetched: Loan[] = []
      snapshot.forEach((doc) => {
        const raw = doc.data() as Record<string, any>
        fetched.push({
          id: doc.id,
          loanType: raw.loanType || "personal",
          amount: Number(raw.amount) || 0,
          interestRate: Number(raw.interestRate) || 0,
          termMonths: Number(raw.termMonths) || 0,
          monthlyPayment: Number(raw.monthlyPayment) || 0,
          remainingBalance: Number(raw.remainingBalance) || 0,
          status: raw.status || "pending",
          appliedAt: raw.appliedAt ?? null,
          approvedAt: raw.approvedAt ?? null,
          nextPaymentDate: raw.nextPaymentDate,
          purpose: raw.purpose,
        })
      })
      setLoans(fetched.sort((a, b) => {
        const aTime = a.appliedAt?.toMillis?.() || 0
        const bTime = b.appliedAt?.toMillis?.() || 0
        return bTime - aTime
      }))
    } catch (err) {
      console.error("Error fetching loans:", err)
    } finally {
      setLoading(false)
    }
  }

  const calculateMonthlyPayment = (principal: number, annualRate: number, months: number): number => {
    const monthlyRate = annualRate / 12 / 100
    if (monthlyRate === 0) return principal / months
    const payment = (principal * monthlyRate * Math.pow(1 + monthlyRate, months)) / (Math.pow(1 + monthlyRate, months) - 1)
    return Math.round(payment * 100) / 100
  }

  const getDefaultRate = (type: string): number => {
    switch (type) {
      case "personal": return 10.99
      case "home": return 6.99
      case "auto": return 8.99
      case "student": return 6.99
      case "business": return 11.99
      default: return 10.99
    }
  }

  const handleApply = async () => {
    if (!loanType || !amount || !termMonths) {
      setError("Please fill in all required fields")
      return
    }

    const loanAmount = Number(amount)
    const loanTerm = Number(termMonths)
    const selectedLoan = loanTypes.find((l) => l.id === loanType)

    if (selectedLoan && (loanAmount < selectedLoan.min || loanAmount > selectedLoan.max)) {
      setError(`Loan amount must be between $${selectedLoan.min.toLocaleString()} and $${selectedLoan.max.toLocaleString()}`)
      return
    }

    setSaving(true)
    setError("")

    try {
      const user = getCurrentUser()
      if (!user) throw new Error("Not authenticated")

      const interestRate = getDefaultRate(loanType)
      const monthlyPayment = calculateMonthlyPayment(loanAmount, interestRate, loanTerm)

      await addDoc(collection(db, "loans"), {
        userId: user.uid,
        loanType,
        amount: loanAmount,
        interestRate,
        termMonths: loanTerm,
        monthlyPayment,
        remainingBalance: loanAmount,
        status: "pending",
        purpose,
        appliedAt: serverTimestamp(),
      })

      toast({
        title: "Loan application submitted",
        description: "Your application is under review. We'll notify you of the decision.",
      })

      setShowApplyDialog(false)
      setLoanType("")
      setAmount("")
      setTermMonths("")
      setPurpose("")
      if (user) fetchLoans(user.uid)
    } catch (err: any) {
      setError(err.message || "Failed to submit application")
    } finally {
      setSaving(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return (
          <Badge variant="outline" className="text-yellow-500 border-yellow-500">
            <Clock className="h-3 w-3 mr-1" /> Pending
          </Badge>
        )
      case "approved":
        return (
          <Badge variant="outline" className="text-blue-500 border-blue-500">
            <CheckCircle2 className="h-3 w-3 mr-1" /> Approved
          </Badge>
        )
      case "active":
        return (
          <Badge variant="outline" className="text-green-500 border-green-500">
            <TrendingUp className="h-3 w-3 mr-1" /> Active
          </Badge>
        )
      case "completed":
        return (
          <Badge variant="outline" className="text-slate-400 border-slate-400">
            <CheckCircle2 className="h-3 w-3 mr-1" /> Paid Off
          </Badge>
        )
      case "rejected":
        return (
          <Badge variant="outline" className="text-red-500 border-red-500">
            <XCircle className="h-3 w-3 mr-1" /> Rejected
          </Badge>
        )
      case "defaulted":
        return (
          <Badge variant="outline" className="text-red-500 border-red-500">
            <XCircle className="h-3 w-3 mr-1" /> Defaulted
          </Badge>
        )
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const getLoanIcon = (type: string) => {
    const lt = loanTypes.find((l) => l.id === type)
    if (!lt) return <Landmark className="h-5 w-5" />
    const Icon = lt.icon
    return <Icon className="h-5 w-5" />
  }

  const activeLoans = loans.filter((l) => l.status === "active")
  const totalBalance = activeLoans.reduce((sum, l) => sum + (Number(l.remainingBalance) || 0), 0)
  const totalMonthly = activeLoans.reduce((sum, l) => sum + (Number(l.monthlyPayment) || 0), 0)

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Loans</h1>
          <p className="text-slate-400">Apply for and manage your loans</p>
        </div>
        <Button
          onClick={() => setShowApplyDialog(true)}
          className="bg-amber-500 hover:bg-amber-600 text-black"
        >
          <Plus className="mr-2 h-4 w-4" />
          Apply for Loan
        </Button>
      </div>

      <AppModal
        open={showApplyDialog}
        onOpenChange={setShowApplyDialog}
        size="sm"
        className="border-slate-700 bg-slate-900 text-white"
        title="Apply for a Loan"
        description={<span className="text-slate-400">Choose the loan type that fits your needs</span>}
        footer={
          <Button
            onClick={handleApply}
            disabled={saving}
            className="w-full bg-amber-500 hover:bg-amber-600 text-black sm:w-auto"
          >
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting...
              </>
            ) : (
              "Submit Application"
            )}
          </Button>
        }
      >
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-slate-300">Loan Type *</Label>
                <AppSelect
                  value={loanType}
                  onValueChange={setLoanType}
                  placeholder="Select loan type"
                  triggerClassName="bg-slate-800 border-slate-600 text-white"
                  className="bg-slate-800 border-slate-700"
                  options={loanTypes.map((lt) => ({ value: lt.id, label: `${lt.label} (${lt.rate})` }))}
                />
              </div>

              {loanType && (
                <div className="bg-slate-800/50 rounded-lg p-3 text-sm">
                  <p className="text-slate-300">
                    Range: ${loanTypes.find((l) => l.id === loanType)?.min.toLocaleString()} - $
                    {loanTypes.find((l) => l.id === loanType)?.max.toLocaleString()}
                  </p>
                  <p className="text-slate-400 text-xs mt-1">
                    Rates starting at {loanTypes.find((l) => l.id === loanType)?.rate} APR
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <Label className="text-slate-300">Loan Amount ($) *</Label>
                <Input
                  type="number"
                  placeholder="10000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Loan Term (Months) *</Label>
                <AppSelect
                  value={termMonths}
                  onValueChange={setTermMonths}
                  placeholder="Select term"
                  triggerClassName="bg-slate-800 border-slate-600 text-white"
                  className="bg-slate-800 border-slate-700"
                  options={[
                    { value: "12", label: "12 months (1 year)" },
                    { value: "24", label: "24 months (2 years)" },
                    { value: "36", label: "36 months (3 years)" },
                    { value: "48", label: "48 months (4 years)" },
                    { value: "60", label: "60 months (5 years)" },
                    { value: "72", label: "72 months (6 years)" },
                    { value: "84", label: "84 months (7 years)" },
                    { value: "120", label: "120 months (10 years)" },
                    { value: "180", label: "180 months (15 years)" },
                    { value: "360", label: "360 months (30 years)" },
                  ]}
                />
              </div>

              {amount && termMonths && loanType && (
                <div className="bg-amber-500/10 rounded-lg p-3">
                  <p className="text-sm text-amber-400 font-medium flex items-center gap-2">
                    <Calculator className="h-4 w-4" />
                    Estimated monthly payment:
                  </p>
                  <p className="text-lg font-bold text-white">
                    ${calculateMonthlyPayment(Number(amount), getDefaultRate(loanType), Number(termMonths)).toFixed(2)}/mo
                  </p>
                  <p className="text-xs text-slate-400">
                    at {getDefaultRate(loanType)}% APR for {termMonths} months
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <Label className="text-slate-300">Purpose of Loan</Label>
                <AppSelect
                  value={purpose}
                  onValueChange={setPurpose}
                  placeholder="Select purpose (optional)"
                  triggerClassName="bg-slate-800 border-slate-600 text-white"
                  className="bg-slate-800 border-slate-700"
                  options={[
                    { value: "debt-consolidation", label: "Debt Consolidation" },
                    { value: "home-improvement", label: "Home Improvement" },
                    { value: "major-purchase", label: "Major Purchase" },
                    { value: "education", label: "Education" },
                    { value: "medical", label: "Medical Expenses" },
                    { value: "business", label: "Business Investment" },
                    { value: "vacation", label: "Vacation/Travel" },
                    { value: "emergency", label: "Emergency" },
                    { value: "other", label: "Other" },
                  ]}
                />
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
            </div>
      </AppModal>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-slate-800/50 border-slate-700">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-400">Active Loans</p>
                <p className="text-2xl font-bold text-white">{activeLoans.length}</p>
              </div>
              <Landmark className="h-8 w-8 text-amber-500" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-slate-800/50 border-slate-700">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-400">Total Balance</p>
                <p className="text-2xl font-bold text-white">${(Number(totalBalance) || 0).toLocaleString()}</p>
              </div>
              <DollarSign className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-slate-800/50 border-slate-700">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-400">Monthly Payments</p>
                <p className="text-2xl font-bold text-white">${(Number(totalMonthly) || 0).toFixed(2)}</p>
              </div>
              <Calendar className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="bg-slate-800 border-slate-700">
          <TabsTrigger value="overview" className="data-[state=active]:bg-slate-700">All Loans</TabsTrigger>
          <TabsTrigger value="active" className="data-[state=active]:bg-slate-700">Active</TabsTrigger>
          <TabsTrigger value="pending" className="data-[state=active]:bg-slate-700">Pending</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-4">
          {loans.length === 0 ? (
            <Card className="bg-slate-800/50 border-slate-700">
              <CardContent className="py-12">
                <div className="text-center">
                  <PiggyBank className="h-12 w-12 mx-auto text-slate-600 mb-4" />
                  <h3 className="text-lg font-medium text-white mb-2">No Loans Yet</h3>
                  <p className="text-slate-400 mb-4">
                    Apply for a personal, home, auto, or business loan today.
                  </p>
                  <Button
                    onClick={() => setShowApplyDialog(true)}
                    className="bg-amber-500 hover:bg-amber-600 text-black"
                  >
                    <Plus className="mr-2 h-4 w-4" /> Apply Now
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {loans
                .filter((l) => activeTab === "overview" || l.status === activeTab)
                .map((loan) => (
                  <Card
                    key={loan.id}
                    className={`bg-slate-800/50 border-slate-700 ${
                      loan.status === "active" ? "ring-1 ring-green-500/20" : ""
                    }`}
                  >
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-amber-500/20">
                            {getLoanIcon(loan.loanType)}
                          </div>
                          <div>
                            <h3 className="text-white font-semibold capitalize">{loan.loanType} Loan</h3>
                            <p className="text-sm text-slate-400">
                              Applied:{" "}
                              {loan.appliedAt?.toDate
                                ? loan.appliedAt.toDate().toLocaleDateString()
                                : "N/A"}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">{getStatusBadge(loan.status)}</div>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <p className="text-slate-400">Loan Amount</p>
                          <p className="text-white font-medium">${(Number(loan.amount) || 0).toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-slate-400">Interest Rate</p>
                          <p className="text-white font-medium">{Number(loan.interestRate) || 0}% APR</p>
                        </div>
                        <div>
                          <p className="text-slate-400">Term</p>
                          <p className="text-white font-medium">{Number(loan.termMonths) || 0} months</p>
                        </div>
                        <div>
                          <p className="text-slate-400">Monthly Payment</p>
                          <p className="text-white font-medium">${(Number(loan.monthlyPayment) || 0).toFixed(2)}</p>
                        </div>
                      </div>

                      {loan.status === "active" && (() => {
                        const loanAmount = Number(loan.amount) || 0
                        const remaining = Number(loan.remainingBalance) || 0
                        const paidPercent = loanAmount > 0
                          ? Math.min(100, Math.max(0, ((loanAmount - remaining) / loanAmount) * 100))
                          : 0
                        return (
                        <div className="mt-4 pt-4 border-t border-slate-700">
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-slate-400">Remaining Balance</span>
                            <span className="text-lg font-bold text-white">
                              ${remaining.toLocaleString()}
                            </span>
                          </div>
                          <div className="mt-2 bg-slate-700 rounded-full h-2">
                            <div
                              className="bg-amber-500 h-2 rounded-full"
                              style={{ width: `${paidPercent}%` }}
                            />
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            {Math.round(paidPercent)}% paid
                          </p>
                        </div>
                        )
                      })()}

                      {loan.purpose && (
                        <p className="text-xs text-slate-500 mt-3">
                          Purpose: {loan.purpose.replace("-", " ")}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
