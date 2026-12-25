"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AppModal, AppConfirm } from "@/components/ui/app-shell"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Users, Plus, Pencil, Trash2, User, Building, Loader2, CheckCircle2 } from "lucide-react"
import { collection, query, where, getDocs, doc, addDoc, updateDoc, deleteDoc, serverTimestamp } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { getCurrentUser } from "@/lib/auth-utils"
import { useToast } from "@/hooks/use-toast"

type Beneficiary = {
  id: string
  name: string
  accountNumber: string
  routingNumber?: string
  bankName: string
  type: "individual" | "business"
  email?: string
  phone?: string
  nickname?: string
  createdAt: any
}

export default function BeneficiariesPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([])
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [editingBeneficiary, setEditingBeneficiary] = useState<Beneficiary | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)

  // Form state
  const [name, setName] = useState("")
  const [accountNumber, setAccountNumber] = useState("")
  const [routingNumber, setRoutingNumber] = useState("")
  const [bankName, setBankName] = useState("")
  const [type, setType] = useState<"individual" | "business">("individual")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [nickname, setNickname] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    const user = getCurrentUser()
    if (!user) {
      router.push("/login")
      return
    }
    fetchBeneficiaries(user.uid)
  }, [router])

  const fetchBeneficiaries = async (userId: string) => {
    try {
      const q = query(collection(db, "beneficiaries"), where("userId", "==", userId))
      const snapshot = await getDocs(q)
      const fetched: Beneficiary[] = []
      snapshot.forEach((doc) => {
        fetched.push({ id: doc.id, ...doc.data() } as Beneficiary)
      })
      setBeneficiaries(fetched.sort((a, b) => a.name.localeCompare(b.name)))
    } catch (err) {
      console.error("Error fetching beneficiaries:", err)
    } finally {
      setLoading(false)
    }
  }

  const openEdit = (beneficiary: Beneficiary) => {
    setEditingBeneficiary(beneficiary)
    setName(beneficiary.name)
    setAccountNumber(beneficiary.accountNumber)
    setRoutingNumber(beneficiary.routingNumber || "")
    setBankName(beneficiary.bankName)
    setType(beneficiary.type)
    setEmail(beneficiary.email || "")
    setPhone(beneficiary.phone || "")
    setNickname(beneficiary.nickname || "")
    setError("")
    setShowAddDialog(true)
  }

  const resetForm = () => {
    setName("")
    setAccountNumber("")
    setRoutingNumber("")
    setBankName("")
    setType("individual")
    setEmail("")
    setPhone("")
    setNickname("")
    setEditingBeneficiary(null)
    setError("")
  }

  const handleSave = async () => {
    if (!name || !accountNumber || !bankName) {
      setError("Name, account number, and bank name are required")
      return
    }

    setSaving(true)
    setError("")

    try {
      const user = getCurrentUser()
      if (!user) throw new Error("Not authenticated")

      const data = {
        name,
        accountNumber,
        routingNumber: routingNumber || null,
        bankName,
        type,
        email: email || null,
        phone: phone || null,
        nickname: nickname || null,
        updatedAt: serverTimestamp(),
      }

      if (editingBeneficiary) {
        await updateDoc(doc(db, "beneficiaries", editingBeneficiary.id), data)
        toast({ title: "Beneficiary updated", description: `${name} has been updated.` })
      } else {
        await addDoc(collection(db, "beneficiaries"), {
          ...data,
          userId: user.uid,
          createdAt: serverTimestamp(),
        })
        toast({ title: "Beneficiary added", description: `${name} has been added.` })
      }

      setShowAddDialog(false)
      resetForm()
      if (user) fetchBeneficiaries(user.uid)
    } catch (err: any) {
      setError(err.message || "Failed to save beneficiary")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, "beneficiaries", id))
      toast({ title: "Beneficiary removed", description: "The beneficiary has been deleted." })
      setDeleteConfirm(null)
      const user = getCurrentUser()
      if (user) fetchBeneficiaries(user.uid)
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" })
    }
  }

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
          <h1 className="text-2xl font-bold text-white">Beneficiaries</h1>
          <p className="text-slate-400">Manage your trusted transfer recipients</p>
        </div>
        <Button
          onClick={() => setShowAddDialog(true)}
          className="bg-amber-500 hover:bg-amber-600 text-black"
        >
          <Plus className="mr-2 h-4 w-4" />
          Add Beneficiary
        </Button>
        <AppModal
          open={showAddDialog}
          onOpenChange={(open) => {
            if (!open) resetForm()
            setShowAddDialog(open)
          }}
          size="sm"
          className="border-slate-700 bg-slate-900 text-white"
          title={editingBeneficiary ? "Edit Beneficiary" : "Add Beneficiary"}
          description={
            <span className="text-slate-400">
              {editingBeneficiary
                ? "Update the beneficiary's details"
                : "Add a trusted recipient for faster transfers"}
            </span>
          }
          footer={
            <>
              <Button
                variant="outline"
                onClick={() => setShowAddDialog(false)}
                disabled={saving}
                className="w-full border-slate-600 text-slate-300 sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving}
                className="w-full bg-amber-500 text-black hover:bg-amber-600 sm:w-auto"
              >
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {saving ? "Saving..." : editingBeneficiary ? "Update Beneficiary" : "Add Beneficiary"}
              </Button>
            </>
          }
        >
            <div className="space-y-4">
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={type === "individual" ? "default" : "outline"}
                  onClick={() => setType("individual")}
                  className={type === "individual" ? "bg-amber-500 text-black" : "border-slate-600 text-slate-300"}
                >
                  <User className="mr-2 h-4 w-4" /> Individual
                </Button>
                <Button
                  type="button"
                  variant={type === "business" ? "default" : "outline"}
                  onClick={() => setType("business")}
                  className={type === "business" ? "bg-amber-500 text-black" : "border-slate-600 text-slate-300"}
                >
                  <Building className="mr-2 h-4 w-4" /> Business
                </Button>
              </div>

              <div className="space-y-2">
                <Label className="text-slate-300">{type === "individual" ? "Full Name" : "Business Name"} *</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={type === "individual" ? "John Doe" : "Company Inc."}
                  className="bg-slate-800 border-slate-600 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Nickname (Optional)</Label>
                <Input
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="e.g. Mom, Landlord, Client"
                  className="bg-slate-800 border-slate-600 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Bank Name *</Label>
                <Input
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. Chase, Bank of America"
                  className="bg-slate-800 border-slate-600 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Account Number *</Label>
                <Input
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="Account number"
                  className="bg-slate-800 border-slate-600 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Routing Number</Label>
                <Input
                  value={routingNumber}
                  onChange={(e) => setRoutingNumber(e.target.value)}
                  placeholder="9-digit routing number"
                  className="bg-slate-800 border-slate-600 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Email (Optional)</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com"
                  className="bg-slate-800 border-slate-600 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Phone (Optional)</Label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 123-4567"
                  className="bg-slate-800 border-slate-600 text-white"
                />
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

            </div>
        </AppModal>
      </div>

      {beneficiaries.length === 0 ? (
        <Card className="bg-slate-800/50 border-slate-700">
          <CardContent className="py-12">
            <div className="text-center">
              <Users className="h-12 w-12 mx-auto text-slate-600 mb-4" />
              <h3 className="text-lg font-medium text-white mb-2">No Beneficiaries</h3>
              <p className="text-slate-400 mb-4">
                Add beneficiaries to make transfers faster and easier.
              </p>
              <Button
                onClick={() => setShowAddDialog(true)}
                className="bg-amber-500 hover:bg-amber-600 text-black"
              >
                <Plus className="mr-2 h-4 w-4" /> Add Beneficiary
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {beneficiaries.map((b) => (
            <Card key={b.id} className="bg-slate-800/50 border-slate-700">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10 bg-amber-500/20">
                      <AvatarFallback className="text-amber-500">
                        {b.name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <h4 className="text-white font-medium">
                        {b.nickname || b.name}
                        {b.nickname && <span className="text-sm text-slate-400 ml-1">({b.name})</span>}
                      </h4>
                      <p className="text-xs text-slate-400">
                        {b.bankName} •••• {typeof b.accountNumber === "string" && b.accountNumber.length >= 4 ? b.accountNumber.slice(-4) : "—"}
                        {b.type === "business" && " • Business"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEdit(b)}
                      className="text-slate-400 hover:text-white"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeleteConfirm(b.id)}
                      className="text-red-400 hover:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AppConfirm
        open={!!deleteConfirm}
        onOpenChange={(open) => {
          if (!open) setDeleteConfirm(null)
        }}
        size="xs"
        className="border-slate-700 bg-slate-900 text-white"
        title="Remove Beneficiary"
        description={<span className="text-slate-400">Are you sure you want to remove this beneficiary? This action cannot be undone.</span>}
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          if (deleteConfirm) handleDelete(deleteConfirm)
        }}
      />
    </div>
  )
}
