"use client"

import type React from "react"

import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AppSelect } from "@/components/ui/app-shell"
import { ImageUpload } from "@/components/ui/image-upload"
import { db } from "@/lib/firebase"
import { doc, serverTimestamp, setDoc } from "firebase/firestore"
import { getCurrentUser } from "@/lib/auth-utils"
import { safeGetDoc } from "@/lib/safe-doc"
import { hasPin } from "@/lib/pin"
import Link from "next/link"
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  IdCard,
  KeyRound,
  Loader2,
  ShieldCheck,
  ShieldQuestion,
  XCircle,
} from "lucide-react"

const ID_TYPES = [
  { value: "passport", label: "Passport" },
  { value: "drivers-license", label: "Driver's License" },
  { value: "id-card", label: "National ID Card" },
]

type KycStatus = "unverified" | "pending" | "verified" | "rejected" | "skipped"

interface ProfileForm {
  fullName: string
  phoneNumber: string
  dateOfBirth: string
  address: string
  city: string
  state: string
  zipCode: string
  country: string
  idType: string
  idNumber: string
}

const EMPTY_FORM: ProfileForm = {
  fullName: "",
  phoneNumber: "",
  dateOfBirth: "",
  address: "",
  city: "",
  state: "",
  zipCode: "",
  country: "",
  idType: "",
  idNumber: "",
}

export default function VerificationPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<KycStatus>("unverified")
  const [rejectedReason, setRejectedReason] = useState("")
  const [form, setForm] = useState<ProfileForm>(EMPTY_FORM)
  const [idFrontUrl, setIdFrontUrl] = useState("")
  const [idBackUrl, setIdBackUrl] = useState("")
  const [selfieUrl, setSelfieUrl] = useState("")
  const [addressProofUrl, setAddressProofUrl] = useState("")
  const [pinSet, setPinSet] = useState(false)
  const [success, setSuccess] = useState("")
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    const user = getCurrentUser()
    if (!user) {
      setError("You need to be signed in to verify your identity.")
      setLoading(false)
      return
    }

    try {
      const snap = await safeGetDoc(doc(db, "users", user.uid), "users")
      if (snap.exists()) {
        const data: any = snap.data() || {}
        setStatus((data.kycStatus as KycStatus) || "unverified")
        setRejectedReason(data.rejectedReason || "")
        setForm({
          fullName: data.fullName || data.displayName || data.name || user.displayName || "",
          phoneNumber: data.phoneNumber || "",
          dateOfBirth: data.dateOfBirth || "",
          address: data.address || "",
          city: data.city || "",
          state: data.state || "",
          zipCode: data.zipCode || "",
          country: data.country || "",
          idType: data.idType || "",
          idNumber: data.idNumber || "",
        })
        setIdFrontUrl(data.idFrontUrl || "")
        setIdBackUrl(data.idBackUrl || "")
        setSelfieUrl(data.selfieUrl || "")
        setAddressProofUrl(data.addressProofUrl || "")
        setPinSet(hasPin(data))
      } else {
        setForm((prev) => ({ ...prev, fullName: user.displayName || "" }))
      }
    } catch (err: any) {
      setError(err?.message || "Could not load your verification details.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const update = (key: keyof ProfileForm) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }))

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError("")
    setSuccess("")

    const user = getCurrentUser()
    if (!user) {
      setError("You need to be signed in to verify your identity.")
      return
    }

    if (!form.fullName.trim()) return setError("Please enter your full legal name.")
    if (!form.phoneNumber.trim()) return setError("Please enter your phone number.")
    if (!form.address.trim() || !form.country.trim())
      return setError("Please enter your residential address and country.")
    if (!form.idType) return setError("Please select a document type.")
    if (!form.idNumber.trim()) return setError("Please enter your document number.")
    if (!idFrontUrl) return setError("Please upload the front of your identity document.")
    if (!selfieUrl) return setError("Please upload a selfie holding your identity document.")

    setSaving(true)
    try {
      const userName = form.fullName.trim() || user.displayName || user.email || "Unknown"

      await setDoc(
        doc(db, "users", user.uid),
        {
          fullName: form.fullName.trim(),
          displayName: form.fullName.trim(),
          name: form.fullName.trim(),
          phoneNumber: form.phoneNumber.trim(),
          dateOfBirth: form.dateOfBirth,
          address: form.address.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          zipCode: form.zipCode.trim(),
          country: form.country.trim(),
          idType: form.idType,
          idNumber: form.idNumber.trim(),
          idFrontUrl,
          idBackUrl,
          selfieUrl,
          addressProofUrl,
          kycStatus: "pending",
          kycSubmittedAt: serverTimestamp(),
          rejectedReason: "",
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )

      // User notification
      await setDoc(
        doc(db, "notifications", `kyc-${user.uid}-${Date.now()}`),
        {
          userId: user.uid,
          title: "Verification submitted",
          message: "We received your identity documents and will review them shortly.",
          type: "kyc",
          date: new Date().toISOString(),
          read: false,
        },
        { merge: true }
      )

      // Admin notification — especially important when user had previously skipped
      await setDoc(
        doc(db, "notifications", `admin-kyc-${user.uid}-${Date.now()}`),
        {
          userId: user.uid,
          userName,
          userEmail: user.email || "",
          title: "New KYC submission",
          message: `${userName} submitted identity documents for verification.`,
          type: "kyc",
          date: new Date().toISOString(),
          read: false,
          isAdminNotification: true,
        },
        { merge: true }
      )

      setStatus("pending")
      setSuccess("Your documents were submitted. We'll notify you once the review is complete.")
    } catch (err: any) {
      setError(err?.message || "We couldn't submit your documents. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  const handleSkip = async () => {
    const user = getCurrentUser()
    if (!user) {
      setError("You need to be signed in to continue.")
      return
    }

    setSaving(true)
    setError("")
    try {
      await setDoc(
        doc(db, "users", user.uid),
        {
          kycStatus: "skipped",
          kycSkipped: true,
          kycSkippedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
      setStatus("skipped")
      setSuccess("Verification skipped. You can complete it any time to unlock full banking.")
    } catch (err: any) {
      setError(err?.message || "We couldn't save your choice. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Identity verification</h1>
        <p className="text-sm text-muted-foreground">
          Verify your identity to unlock higher limits and full account features.
        </p>
      </div>

      <StatusBanner status={status} rejectedReason={rejectedReason} />

      <PinStatusBanner pinSet={pinSet} />

      {status === "verified" ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <BadgeCheck className="h-12 w-12 text-emerald-500" />
            <p className="text-base font-medium">Your identity is verified</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              No further action is needed. You have full access to every feature on your account.
            </p>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {success ? (
            <Alert>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              <AlertDescription>{success}</AlertDescription>
            </Alert>
          ) : null}
          {error ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <IdCard className="h-4 w-4" /> Personal details
              </CardTitle>
              <CardDescription>Use exactly what appears on your identity document.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Full legal name" htmlFor="fullName">
                <Input id="fullName" value={form.fullName} onChange={update("fullName")} required />
              </Field>
              <Field label="Phone number" htmlFor="phoneNumber">
                <Input
                  id="phoneNumber"
                  type="tel"
                  value={form.phoneNumber}
                  onChange={update("phoneNumber")}
                  required
                />
              </Field>
              <Field label="Date of birth" htmlFor="dateOfBirth">
                <Input
                  id="dateOfBirth"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={update("dateOfBirth")}
                />
              </Field>
              <Field label="Country" htmlFor="country">
                <Input id="country" value={form.country} onChange={update("country")} required />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Residential address" htmlFor="address">
                  <Input id="address" value={form.address} onChange={update("address")} required />
                </Field>
              </div>
              <Field label="City" htmlFor="city">
                <Input id="city" value={form.city} onChange={update("city")} />
              </Field>
              <Field label="State / Province" htmlFor="state">
                <Input id="state" value={form.state} onChange={update("state")} />
              </Field>
              <Field label="ZIP / Postal code" htmlFor="zipCode">
                <Input id="zipCode" value={form.zipCode} onChange={update("zipCode")} />
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4" /> Identity document
              </CardTitle>
              <CardDescription>Upload clear, colour photos with all four corners visible.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Document type" htmlFor="idType">
                  <AppSelect
                    value={form.idType}
                    onValueChange={(value) => setForm((prev) => ({ ...prev, idType: value }))}
                    triggerId="idType"
                    placeholder="Select a document"
                    options={ID_TYPES}
                  />
                </Field>
                <Field label="Document number" htmlFor="idNumber">
                  <Input id="idNumber" value={form.idNumber} onChange={update("idNumber")} required />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <ImageUpload
                  value={idFrontUrl}
                  onChange={setIdFrontUrl}
                  folder="kyc"
                  label="Document front"
                  hint="Photo or scan of the photo page"
                  imagesOnly
                />
                <ImageUpload
                  value={idBackUrl}
                  onChange={setIdBackUrl}
                  folder="kyc"
                  label="Document back"
                  hint="Skip if your document has a single side"
                  imagesOnly
                />
              </div>

              <ImageUpload
                value={selfieUrl}
                onChange={setSelfieUrl}
                folder="kyc"
                label="Selfie holding your document"
                hint="Your face and the document must both be clearly visible"
                imagesOnly
              />

              <ImageUpload
                value={addressProofUrl}
                onChange={setAddressProofUrl}
                folder="kyc"
                label="Proof of address"
                hint="Utility bill or bank statement from the last 3 months"
              />
            </CardContent>
          </Card>

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              onClick={handleSkip}
              disabled={saving}
              className="sm:mr-auto"
            >
              Skip for now
            </Button>
            <Button type="submit" disabled={saving || status === "pending"} className="sm:w-auto">
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting...
                </>
              ) : status === "pending" ? (
                "Under review"
              ) : (
                "Submit for review"
              )}
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  )
}

function StatusBanner({ status, rejectedReason }: { status: KycStatus; rejectedReason: string }) {
  if (status === "verified") {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
        <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
        <div>
          <p className="text-sm font-medium text-emerald-900">Verified</p>
          <p className="text-xs text-emerald-700">Your identity has been confirmed.</p>
        </div>
      </div>
    )
  }

  if (status === "pending") {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
        <Clock className="mt-0.5 h-5 w-5 text-amber-600" />
        <div>
          <p className="text-sm font-medium text-amber-900">Under review</p>
          <p className="text-xs text-amber-700">
            We're reviewing your documents. You can update and resubmit them below if needed.
          </p>
        </div>
      </div>
    )
  }

  if (status === "rejected") {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4">
        <XCircle className="mt-0.5 h-5 w-5 text-red-600" />
        <div>
          <p className="text-sm font-medium text-red-900">Action required</p>
          <p className="text-xs text-red-700">
            {rejectedReason || "Your documents couldn't be verified. Please resubmit."}
          </p>
        </div>
      </div>
    )
  }

  if (status === "skipped") {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <ShieldQuestion className="mt-0.5 h-5 w-5 text-slate-500" />
        <div>
          <p className="text-sm font-medium text-slate-900">Verification skipped</p>
          <p className="text-xs text-slate-600">
            You can browse your account, but transfers, card requests and other traditional
            banking services stay locked until you complete verification.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <AlertCircle className="mt-0.5 h-5 w-5 text-slate-500" />
      <div>
        <p className="text-sm font-medium text-slate-900">Not verified yet</p>
        <p className="text-xs text-slate-600">
          Submit your documents to complete verification. It usually takes under 24 hours.
        </p>
      </div>
    </div>
  )
}

function PinStatusBanner({ pinSet }: { pinSet: boolean }) {
  if (pinSet) {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
        <KeyRound className="mt-0.5 h-5 w-5 text-emerald-600" />
        <div>
          <p className="text-sm font-medium text-emerald-900">Transaction PIN is set</p>
          <p className="text-xs text-emerald-700">
            Your PIN authorises transfers and card requests. You can change it any time in{" "}
            <Link href="/dashboard/settings" className="underline underline-offset-2">
              Settings
            </Link>
            .
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
      <KeyRound className="mt-0.5 h-5 w-5 text-amber-600" />
      <div>
        <p className="text-sm font-medium text-amber-900">Set up your transaction PIN</p>
        <p className="text-xs text-amber-700">
          Transfers and card requests need a transaction PIN.{" "}
          <Link href="/dashboard/settings" className="font-medium underline underline-offset-2">
            Set it up in Settings
          </Link>
          .
        </p>
      </div>
    </div>
  )
}
