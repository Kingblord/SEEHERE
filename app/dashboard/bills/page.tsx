"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AppModal, AppSelect } from "@/components/ui/app-shell"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Receipt,
  Plus,
  Zap,
  Wifi,
  Droplets,
  Tv,
  Phone,
  Car,
  Home,
  GraduationCap,
  Heart,
  Loader2,
  CheckCircle2,
  Clock,
  AlertCircle,
  Calendar,
  Repeat,
  Trash2,
} from "lucide-react"
import { doc, getDoc, collection, query, where, getDocs, addDoc, updateDoc, deleteDoc, serverTimestamp } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { getCurrentUser } from "@/lib/auth-utils"
import { useToast } from "@/hooks/use-toast"

type BillPayment = {
  id: string
  billType: string
  provider: string
  accountNumber: string
  amount: number
  status: "pending" | "paid" | "failed" | "scheduled"
  scheduledDate?: string
  recurring: boolean
  recurringFrequency?: "weekly" | "monthly" | "quarterly" | "yearly"
  paidAt?: any
  createdAt: any
  description?: string
}

const billCategories = [
  { id: "electricity", label: "Electricity", icon: Zap, color: "text-yellow-500" },
  { id: "water", label: "Water", icon: Droplets, color: "text-blue-500" },
  { id: "internet", label: "Internet/Cable", icon: Wifi, color: "text-purple-500" },
  { id: "tv", label: "TV/Streaming", icon: Tv, color: "text-red-500" },
  { id: "phone", label: "Phone/Mobile", icon: Phone, color: "text-green-500" },
  { id: "insurance", label: "Insurance", icon: Heart, color: "text-pink-500" },
  { id: "rent", label: "Rent/Mortgage", icon: Home, color: "text-orange-500" },
  { id: "education", label: "Education", icon: GraduationCap, color: "text-indigo-500" },
  { id: "car", label: "Car Payment", icon: Car, color: "text-slate-400" },
  { id: "other", label: "Other", icon: Receipt, color: "text-slate-500" },
]

export default function BillsPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [bills, setBills] = useState<BillPayment[]>([])
  const [accounts, setAccounts] = useState<{ id: string; accountNumber: string; type: string; balance: number }[]>([])
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [activeTab, setActiveTab] = useState("all")

  // Form state
  const [billType, setBillType] = useState("")
  const [provider, setProvider] = useState("")
  const [accountNumber, setAccountNumber] = useState("")
  const [amount, setAmount] = useState("")
  const [description, setDescription] = useState("")
  const [scheduledDate, setScheduledDate] = useState("")
  const [recurring, setRecurring] = useState(false)
  const [recurringFrequency, setRecurringFrequency] = useState<"monthly" | "weekly" | "quarterly" | "yearly">("monthly")
  const [selectedAccount, setSelectedAccount] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    const user = getCurrentUser()
    if (!user) {
      router.push("/login")
      return
    }
    fetchData(user.uid)
  }, [router])

  const fetchData = async (userId: string) => {
    try {
      const [billsSnapshot, accountsSnapshot] = await Promise.all([
        getDocs(query(collection(db, "bills"), where("userId", "==", userId))),
        getDocs(query(collection(db, "accounts"), where("userId", "==", userId))),
      ])

      const fetchedBills: BillPayment[] = []
      billsSnapshot.forEach((doc) => {
        const raw = doc.data()
        fetchedBills.push({
          id: doc.id,
          billType: raw.billType || "other",
          provider: raw.provider || "Unknown provider",
          accountNumber: raw.accountNumber || "",
          amount: Number(raw.amount) || 0,
          status: raw.status || "pending",
          scheduledDate: raw.scheduledDate ?? undefined,
          recurring: raw.recurring === true,
          recurringFrequency: raw.recurringFrequency ?? undefined,
          paidAt: raw.paidAt ?? null,
          createdAt: raw.createdAt ?? null,
          description: raw.description ?? undefined,
        })
      })
      setBills(fetchedBills.sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() || 0
        const bTime = b.createdAt?.toMillis?.() || 0
        return bTime - aTime
      }))

      const fetchedAccounts: { id: string; accountNumber: string; type: string; balance: number }[] = []
      accountsSnapshot.forEach((doc) => {
        const raw = doc.data()
        fetchedAccounts.push({
          id: doc.id,
          accountNumber: raw.accountNumber || "",
          type: raw.accountType || "checking",
          balance: Number(raw.balance) || 0,
        })
      })
      setAccounts(fetchedAccounts)
    } catch (err) {
      console.error("Error fetching data:", err)
    } finally {
      setLoading(false)
    }
  }

  const handleAddBill = async () => {
    if (!billType || !provider || !accountNumber || !amount || !selectedAccount) {
      setError("Please fill in all required fields")
      return
    }

    setSaving(true)
    setError("")

    try {
      const user = getCurrentUser()
      if (!user) throw new Error("Not authenticated")

      await addDoc(collection(db, "bills"), {
        userId: user.uid,
        billType,
        provider,
        accountNumber,
        amount: Number(amount),
        description,
        scheduledDate: scheduledDate || null,
        recurring,
        recurringFrequency: recurring ? recurringFrequency : null,
        status: scheduledDate ? "scheduled" : "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })

      toast({
        title: "Bill added",
        description: "Your bill payment has been scheduled.",
      })

      setShowAddDialog(false)
      resetForm()
      if (user) fetchData(user.uid)
    } catch (err: any) {
      setError(err.message || "Failed to add bill")
    } finally {
      setSaving(false)
    }
  }

  const handlePayBill = async (bill: BillPayment) => {
    try {
      const user = getCurrentUser()
      if (!user) return

      const account = accounts.find((a) => a.id === selectedAccount)
      if (account && account.balance < bill.amount) {
        toast({
          title: "Insufficient funds",
          description: "You don't have enough balance in the selected account.",
          variant: "destructive",
        })
        return
      }

      await updateDoc(doc(db, "bills", bill.id), {
        status: "paid",
        paidAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })

      toast({
        title: "Payment sent",
        description: `${bill.provider} payment of $${(Number(bill.amount) || 0).toFixed(2)} was successful.`,
      })

      if (user) fetchData(user.uid)
    } catch (err: any) {
      toast({
        title: "Payment failed",
        description: err.message,
        variant: "destructive",
      })
    }
  }

  const handleDeleteBill = async (billId: string) => {
    try {
      await deleteDoc(doc(db, "bills", billId))
      toast({
        title: "Bill removed",
        description: "The bill has been deleted.",
      })
      const user = getCurrentUser()
      if (user) fetchData(user.uid)
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      })
    }
  }

  const resetForm = () => {
    setBillType("")
    setProvider("")
    setAccountNumber("")
    setAmount("")
    setDescription("")
    setScheduledDate("")
    setRecurring(false)
    setRecurringFrequency("monthly")
    setSelectedAccount("")
    setError("")
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "paid":
        return (
          <Badge variant="outline" className="text-green-500 border-green-500">
            <CheckCircle2 className="h-3 w-3 mr-1" /> Paid
          </Badge>
        )
      case "pending":
        return (
          <Badge variant="outline" className="text-yellow-500 border-yellow-500">
            <Clock className="h-3 w-3 mr-1" /> Pending
          </Badge>
        )
      case "scheduled":
        return (
          <Badge variant="outline" className="text-blue-500 border-blue-500">
            <Calendar className="h-3 w-3 mr-1" /> Scheduled
          </Badge>
        )
      case "failed":
        return (
          <Badge variant="outline" className="text-red-500 border-red-500">
            <AlertCircle className="h-3 w-3 mr-1" /> Failed
          </Badge>
        )
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const getBillIcon = (type: string) => {
    const category = billCategories.find((c) => c.id === type)
    if (!category) return <Receipt className="h-5 w-5 text-slate-400" />
    const Icon = category.icon
    return <Icon className={`h-5 w-5 ${category.color}`} />
  }

  const filteredBills = activeTab === "all" ? bills : bills.filter((b) => b.status === activeTab)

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
          <h1 className="text-2xl font-bold text-white">Bill Payments</h1>
          <p className="text-slate-400">Pay and manage your bills</p>
        </div>
        <Button
          onClick={() => setShowAddDialog(true)}
          className="bg-amber-500 hover:bg-amber-600 text-black"
        >
          <Plus className="mr-2 h-4 w-4" />
          Add Bill Payee
        </Button>
      </div>

      <AppModal
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        size="sm"
        className="border-slate-700 bg-slate-900 text-white"
        title="Add a Bill Payee"
        description={
          <span className="text-slate-400">
            Set up a new bill payment or schedule recurring payments
          </span>
        }
        footer={
          <Button
            onClick={handleAddBill}
            disabled={saving}
            className="w-full bg-amber-500 hover:bg-amber-600 text-black sm:w-auto"
          >
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
              </>
            ) : (
              "Add Bill Payee"
            )}
          </Button>
        }
      >
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-slate-300">Bill Category *</Label>
                <AppSelect
                  value={billType}
                  onValueChange={setBillType}
                  triggerClassName="bg-slate-800 border-slate-600 text-white"
                  className="bg-slate-800 border-slate-700"
                  placeholder="Select category"
                  options={billCategories.map((cat) => ({ value: cat.id, label: cat.label }))}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Provider/Company *</Label>
                <Input
                  placeholder="e.g. Con Edison"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Account/Reference Number *</Label>
                <Input
                  placeholder="Your account number with the provider"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Amount ($) *</Label>
                <Input
                  type="number"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">From Account *</Label>
                <AppSelect
                  value={selectedAccount}
                  onValueChange={setSelectedAccount}
                  triggerClassName="bg-slate-800 border-slate-600 text-white"
                  className="bg-slate-800 border-slate-700"
                  placeholder="Select account"
                  options={accounts.map((acc) => ({
                    value: acc.id,
                    label: `${acc.type} ($${(Number(acc.balance) || 0).toFixed(2)})`,
                  }))}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Description (Optional)</Label>
                <Input
                  placeholder="Bill description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Schedule Payment (Optional)</Label>
                <Input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-white"
                />
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="recurring"
                  checked={recurring}
                  onChange={(e) => setRecurring(e.target.checked)}
                  className="rounded border-slate-600"
                />
                <Label htmlFor="recurring" className="text-slate-300 cursor-pointer">
                  Make this a recurring payment
                </Label>
              </div>
              {recurring && (
                <div className="space-y-2">
                  <Label className="text-slate-300">Frequency</Label>
                  <AppSelect
                    value={recurringFrequency}
                                        onValueChange={(v) => setRecurringFrequency(v as "weekly" | "monthly" | "quarterly" | "yearly")}
                    triggerClassName="bg-slate-800 border-slate-600 text-white"
                    className="bg-slate-800 border-slate-700"
                    options={[
                      { value: "weekly", label: "Weekly" },
                      { value: "monthly", label: "Monthly" },
                      { value: "quarterly", label: "Quarterly" },
                      { value: "yearly", label: "Yearly" },
                    ]}
                  />
                </div>
              )}

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

            </div>
      </AppModal>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="bg-slate-800 border-slate-700">
          <TabsTrigger value="all" className="data-[state=active]:bg-slate-700">All Bills</TabsTrigger>
          <TabsTrigger value="pending" className="data-[state=active]:bg-slate-700">Pending</TabsTrigger>
          <TabsTrigger value="scheduled" className="data-[state=active]:bg-slate-700">Scheduled</TabsTrigger>
          <TabsTrigger value="paid" className="data-[state=active]:bg-slate-700">Paid</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-4">
          {filteredBills.length === 0 ? (
            <Card className="bg-slate-800/50 border-slate-700">
              <CardContent className="py-12">
                <div className="text-center">
                  <Receipt className="h-12 w-12 mx-auto text-slate-600 mb-4" />
                  <h3 className="text-lg font-medium text-white mb-2">No Bills Yet</h3>
                  <p className="text-slate-400 mb-4">
                    {activeTab === "all"
                      ? "Add a bill payee to get started with online bill payments."
                      : `No ${activeTab} bills found.`}
                  </p>
                  {activeTab === "all" && (
                    <Button
                      onClick={() => setShowAddDialog(true)}
                      className="bg-amber-500 hover:bg-amber-600 text-black"
                    >
                      <Plus className="mr-2 h-4 w-4" /> Add Bill Payee
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {filteredBills.map((bill) => (
                <Card key={bill.id} className="bg-slate-800/50 border-slate-700">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {getBillIcon(bill.billType)}
                        <div>
                          <h4 className="text-white font-medium">{bill.provider}</h4>
                          <p className="text-xs text-slate-400">
                            Acct: {bill.accountNumber}
                            {bill.recurring && (
                              <span className="ml-2 inline-flex items-center text-amber-400">
                                <Repeat className="h-3 w-3 mr-1" />
                                {bill.recurringFrequency}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-white font-semibold">${(Number(bill.amount) || 0).toFixed(2)}</p>
                        <div className="mt-1">{getStatusBadge(bill.status)}</div>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 mt-3 pt-3 border-t border-slate-700">
                      {(bill.status === "pending" || bill.status === "scheduled") && (
                        <Button
                          size="sm"
                          onClick={() => handlePayBill(bill)}
                          className="bg-green-600 hover:bg-green-700 text-white"
                        >
                          Pay Now
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteBill(bill.id)}
                        className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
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
