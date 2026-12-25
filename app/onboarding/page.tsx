"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AppSelect } from "@/components/ui/app-shell"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Progress } from "@/components/ui/progress"
import {
  User,
  Home,
  ShieldCheck,
  CreditCard,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Upload,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react"
import { doc, updateDoc, serverTimestamp } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { getCurrentUser } from "@/lib/auth-utils"

const steps = [
  { id: "personal", label: "Personal Details", icon: User },
  { id: "residential", label: "Residential Info", icon: Home },
  { id: "kyc", label: "KYC Verification", icon: ShieldCheck },
  { id: "cards", label: "Card Services", icon: CreditCard },
  { id: "security", label: "Security Setup", icon: Lock },
  { id: "confirm", label: "Confirmation", icon: CheckCircle2 },
]

export default function OnboardingPage() {
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [redirectCountdown, setRedirectCountdown] = useState(0)

  // Step 1: Personal Details
  const [personalDetails, setPersonalDetails] = useState({
    phoneNumber: "",
    dateOfBirth: "",
    gender: "",
    maritalStatus: "",
    employmentStatus: "",
    occupation: "",
    ssn: "",
  })

  // Step 2: Residential Details
  const [residentialDetails, setResidentialDetails] = useState({
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    zipCode: "",
    country: "US",
    residencyStatus: "citizen",
    yearsAtAddress: "",
    livingSituation: "",
  })

  // Step 3: KYC Verification
  const [kycDetails, setKycDetails] = useState({
    idType: "",
    idNumber: "",
    idDocument: null as File | null,
    proofOfAddress: null as File | null,
    selfie: null as File | null,
    agreeToTerms: false,
  })

  // Step 4: Card Services
  const [cardPreferences, setCardPreferences] = useState({
    requestDebitCard: false,
    debitCardType: "standard",
    requestCreditCard: false,
    creditCardType: "standard",
    creditLimit: "",
    annualIncome: "",
    paperStatements: false,
    eStatementsOnly: true,
  })

  // Step 5: Security Setup
  const [securitySetup, setSecuritySetup] = useState({
    securityQuestion1: "",
    securityAnswer1: "",
    securityQuestion2: "",
    securityAnswer2: "",
    transactionPin: "",
    confirmTransactionPin: "",
    showPin: false,
  })

  const [kycSkipped, setKycSkipped] = useState(false)

  const securityQuestions = [
    "What was the name of your first pet?",
    "What city were you born in?",
    "What is your mother's maiden name?",
    "What was the name of your first school?",
    "What is your favorite book?",
    "What was the make of your first car?",
    "What is the name of your best childhood friend?",
  ]

  useEffect(() => {
    const user = getCurrentUser()
    if (!user) {
      router.push("/login")
      return
    }
    setLoading(false)
  }, [router])

  useEffect(() => {
    if (redirectCountdown > 0) {
      const timer = setTimeout(() => {
        if (redirectCountdown === 1) {
          router.push("/dashboard")
        } else {
          setRedirectCountdown(redirectCountdown - 1)
        }
      }, 1000)
      return () => clearTimeout(timer)
    }
  }, [redirectCountdown, router])

  const validateStep = (step: number): string | null => {
    switch (step) {
      case 0: // Personal Details
        if (!personalDetails.phoneNumber) return "Phone number is required"
        if (!/^[\d\s\-\(\)\+]{7,20}$/.test(personalDetails.phoneNumber))
          return "Please enter a valid phone number"
        if (!personalDetails.dateOfBirth) return "Date of birth is required"
        if (!personalDetails.gender) return "Gender is required"
        if (!personalDetails.maritalStatus) return "Marital status is required"
        if (!personalDetails.employmentStatus) return "Employment status is required"
        return null
      case 1: // Residential Details
        if (!residentialDetails.addressLine1) return "Address is required"
        if (!residentialDetails.city) return "City is required"
        if (!residentialDetails.state) return "State is required"
        if (!residentialDetails.zipCode) return "ZIP code is required"
        if (!residentialDetails.country) return "Country is required"
        if (!residentialDetails.residencyStatus) return "Residency status is required"
        return null
      case 2: // KYC
        if (kycSkipped) return null
        if (!kycDetails.idType) return "ID type is required"
        if (!kycDetails.idNumber) return "ID number is required"
        if (!kycDetails.agreeToTerms) return "You must agree to the terms"
        return null
      case 3: // Cards
        return null // Card selection is optional
      case 4: // Security
        if (!securitySetup.securityQuestion1) return "Please select a security question"
        if (!securitySetup.securityAnswer1) return "Please provide an answer to the security question"
        if (!securitySetup.transactionPin) return "Transaction PIN is required"
        if (securitySetup.transactionPin.length < 4) return "PIN must be at least 4 digits"
        if (securitySetup.transactionPin !== securitySetup.confirmTransactionPin)
          return "PINs do not match"
        return null
      default:
        return null
    }
  }

  const handleNext = () => {
    const validationError = validateStep(currentStep)
    if (validationError) {
      setError(validationError)
      return
    }
    setError("")
    setCurrentStep((prev) => Math.min(prev + 1, steps.length - 1))
  }

  const handleBack = () => {
    setError("")
    setCurrentStep((prev) => Math.max(prev - 1, 0))
  }

  const handleFileChange = (field: "idDocument" | "proofOfAddress" | "selfie") => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    setKycDetails((prev) => ({ ...prev, [field]: file }))
  }

  const handleSubmit = async () => {
    const validationError = validateStep(currentStep)
    if (validationError) {
      setError(validationError)
      return
    }

    setSaving(true)
    setError("")

    try {
      const user = getCurrentUser()
      if (!user) throw new Error("User not authenticated")

      const updateData: Record<string, any> = {
        phoneNumber: personalDetails.phoneNumber,
        dateOfBirth: personalDetails.dateOfBirth,
        gender: personalDetails.gender,
        maritalStatus: personalDetails.maritalStatus,
        employmentStatus: personalDetails.employmentStatus,
        occupation: personalDetails.occupation,
        ssn: personalDetails.ssn ? `***-**-${personalDetails.ssn.slice(-4)}` : "",
        address: residentialDetails.addressLine1,
        addressLine2: residentialDetails.addressLine2,
        city: residentialDetails.city,
        state: residentialDetails.state,
        zipCode: residentialDetails.zipCode,
        country: residentialDetails.country,
        residencyStatus: residentialDetails.residencyStatus,
        yearsAtAddress: residentialDetails.yearsAtAddress,
        livingSituation: residentialDetails.livingSituation,
        idType: kycDetails.idType,
        idNumber: kycDetails.idNumber,
        kycStatus: kycSkipped ? "skipped" : "pending",
        ...(kycSkipped ? {} : { kycSubmittedAt: serverTimestamp() }),
        paperStatements: cardPreferences.paperStatements,
        eStatementsOnly: cardPreferences.eStatementsOnly,
        securityQuestion1: securitySetup.securityQuestion1,
        securityAnswer1: securitySetup.securityAnswer1,
        securityQuestion2: securitySetup.securityQuestion2,
        securityAnswer2: securitySetup.securityAnswer2,
        hasTransactionPin: securitySetup.transactionPin.length >= 4,
        pin: securitySetup.transactionPin,
        pinSetAt: serverTimestamp(),
        onboardingCompleted: true,
        onboardingCompletedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }

      await updateDoc(doc(db, "users", user.uid), updateData)

      // Create card requests if needed
      if (cardPreferences.requestDebitCard) {
        const { addDoc, collection, serverTimestamp: ts } = await import("firebase/firestore")
        await addDoc(collection(db, "cardRequests"), {
          userId: user.uid,
          cardType: "debit",
          cardVariant: cardPreferences.debitCardType,
          status: "pending",
          requestedAt: ts(),
          updatedAt: ts(),
        })
      }

      if (cardPreferences.requestCreditCard) {
        const { addDoc, collection, serverTimestamp: ts } = await import("firebase/firestore")
        await addDoc(collection(db, "cardRequests"), {
          userId: user.uid,
          cardType: "credit",
          cardVariant: cardPreferences.creditCardType,
          status: "pending",
          requestedAt: ts(),
          updatedAt: ts(),
          requestedCreditLimit: cardPreferences.creditLimit ? Number(cardPreferences.creditLimit) : 0,
          annualIncome: cardPreferences.annualIncome ? Number(cardPreferences.annualIncome) : 0,
        })
      }

      // Set onboarding completion flag in localStorage
      localStorage.setItem("onboardingCompleted", "true")

      setRedirectCountdown(3)
    } catch (err: any) {
      console.error("Onboarding error:", err)
      setError("Failed to save your information. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-slate-900 via-gray-900 to-black">
        <Loader2 className="h-12 w-12 animate-spin text-amber-500" />
      </div>
    )
  }

  if (redirectCountdown > 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-slate-900 via-gray-900 to-black">
        <div className="flex flex-col items-center space-y-4 text-center max-w-md">
          <CheckCircle2 className="h-16 w-16 text-green-500" />
          <h1 className="text-3xl font-bold text-white">Welcome to CapitalBridge Bank!</h1>
          <p className="text-slate-400">
            Your account setup is complete. You'll be redirected to your dashboard in {redirectCountdown} seconds.
          </p>
          <Button onClick={() => router.push("/dashboard")} className="bg-amber-500 hover:bg-amber-600 text-black">
            Go to Dashboard Now
          </Button>
        </div>
      </div>
    )
  }

  const progress = ((currentStep + 1) / steps.length) * 100
  const StepIcon = steps[currentStep].icon

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-gray-900 to-black py-8 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">Set Up Your Account</h1>
          <p className="text-slate-400">
            Complete your registration to start banking with CapitalBridge
          </p>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
          <Progress value={progress} className="h-2 bg-slate-700" />
          <div className="flex justify-between mt-2">
            {steps.map((step, index) => (
              <div
                key={step.id}
                className={`flex flex-col items-center ${
                  index <= currentStep ? "text-amber-500" : "text-slate-600"
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mb-1 ${
                    index < currentStep
                      ? "bg-amber-500 text-black"
                      : index === currentStep
                        ? "bg-amber-500/20 border-2 border-amber-500 text-amber-500"
                        : "bg-slate-800 text-slate-600"
                  }`}
                >
                  {index < currentStep ? "✓" : index + 1}
                </div>
                <span className="text-[10px] hidden sm:block">{step.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Step Content */}
        <Card className="bg-slate-800/50 border-slate-700">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-500/20">
                <StepIcon className="h-6 w-6 text-amber-500" />
              </div>
              <div>
                <CardTitle className="text-white">{steps[currentStep].label}</CardTitle>
                <CardDescription className="text-slate-400">
                  {currentStep === 0 && "Tell us about yourself"}
                  {currentStep === 1 && "Where do you live?"}
                  {currentStep === 2 && "Verify your identity"}
                  {currentStep === 3 && "Choose your card options"}
                  {currentStep === 4 && "Set up your security preferences"}
                  {currentStep === 5 && "Review and confirm your information"}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-4">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {/* Step 1: Personal Details */}
            {currentStep === 0 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="phoneNumber" className="text-slate-300">
                      Phone Number <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="phoneNumber"
                      placeholder="+1 (555) 123-4567"
                      value={personalDetails.phoneNumber}
                      onChange={(e) =>
                        setPersonalDetails((prev) => ({ ...prev, phoneNumber: e.target.value }))
                      }
                      className="bg-slate-900 border-slate-600 text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="dateOfBirth" className="text-slate-300">
                      Date of Birth <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="dateOfBirth"
                      type="date"
                      value={personalDetails.dateOfBirth}
                      onChange={(e) =>
                        setPersonalDetails((prev) => ({ ...prev, dateOfBirth: e.target.value }))
                      }
                      className="bg-slate-900 border-slate-600 text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="gender" className="text-slate-300">
                      Gender <span className="text-red-500">*</span>
                    </Label>
                    <AppSelect
                      value={personalDetails.gender}
                      onValueChange={(value) =>
                        setPersonalDetails((prev) => ({ ...prev, gender: value }))
                      }
                      triggerClassName="bg-slate-900 border-slate-600 text-white"
                      placeholder="Select gender"
                      className="bg-slate-900 border-slate-700 text-white"
                      options={[
                        { value: "male", label: "Male" },
                        { value: "female", label: "Female" },
                        { value: "non-binary", label: "Non-binary" },
                        { value: "prefer-not-to-say", label: "Prefer not to say" },
                      ]}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="maritalStatus" className="text-slate-300">
                      Marital Status <span className="text-red-500">*</span>
                    </Label>
                    <AppSelect
                      value={personalDetails.maritalStatus}
                      onValueChange={(value) =>
                        setPersonalDetails((prev) => ({ ...prev, maritalStatus: value }))
                      }
                      triggerClassName="bg-slate-900 border-slate-600 text-white"
                      placeholder="Select status"
                      className="bg-slate-900 border-slate-700 text-white"
                      options={[
                        { value: "single", label: "Single" },
                        { value: "married", label: "Married" },
                        { value: "divorced", label: "Divorced" },
                        { value: "widowed", label: "Widowed" },
                      ]}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="employmentStatus" className="text-slate-300">
                      Employment Status <span className="text-red-500">*</span>
                    </Label>
                    <AppSelect
                      value={personalDetails.employmentStatus}
                      onValueChange={(value) =>
                        setPersonalDetails((prev) => ({ ...prev, employmentStatus: value }))
                      }
                      triggerClassName="bg-slate-900 border-slate-600 text-white"
                      placeholder="Select status"
                      className="bg-slate-900 border-slate-700 text-white"
                      options={[
                        { value: "employed", label: "Employed Full-Time" },
                        { value: "part-time", label: "Employed Part-Time" },
                        { value: "self-employed", label: "Self-Employed" },
                        { value: "unemployed", label: "Unemployed" },
                        { value: "student", label: "Student" },
                        { value: "retired", label: "Retired" },
                      ]}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="occupation" className="text-slate-300">Occupation</Label>
                    <Input
                      id="occupation"
                      placeholder="e.g. Software Engineer"
                      value={personalDetails.occupation}
                      onChange={(e) =>
                        setPersonalDetails((prev) => ({ ...prev, occupation: e.target.value }))
                      }
                      className="bg-slate-900 border-slate-600 text-white"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ssn" className="text-slate-300">Social Security Number (SSN)</Label>
                  <Input
                    id="ssn"
                    type="password"
                    placeholder="XXX-XX-XXXX"
                    value={personalDetails.ssn}
                    onChange={(e) =>
                      setPersonalDetails((prev) => ({ ...prev, ssn: e.target.value }))
                    }
                    className="bg-slate-900 border-slate-600 text-white max-w-xs"
                  />
                  <p className="text-xs text-slate-500">Your SSN is encrypted and used for identity verification only.</p>
                </div>
              </div>
            )}

            {/* Step 2: Residential Details */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="addressLine1" className="text-slate-300">
                    Address Line 1 <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="addressLine1"
                    placeholder="123 Main Street"
                    value={residentialDetails.addressLine1}
                    onChange={(e) =>
                      setResidentialDetails((prev) => ({ ...prev, addressLine1: e.target.value }))
                    }
                    className="bg-slate-900 border-slate-600 text-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addressLine2" className="text-slate-300">Address Line 2</Label>
                  <Input
                    id="addressLine2"
                    placeholder="Apt, Suite, Unit (optional)"
                    value={residentialDetails.addressLine2}
                    onChange={(e) =>
                      setResidentialDetails((prev) => ({ ...prev, addressLine2: e.target.value }))
                    }
                    className="bg-slate-900 border-slate-600 text-white"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="city" className="text-slate-300">
                      City <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="city"
                      placeholder="New York"
                      value={residentialDetails.city}
                      onChange={(e) =>
                        setResidentialDetails((prev) => ({ ...prev, city: e.target.value }))
                      }
                      className="bg-slate-900 border-slate-600 text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="state" className="text-slate-300">
                      State <span className="text-red-500">*</span>
                    </Label>
                    <AppSelect
                      value={residentialDetails.state}
                      onValueChange={(value) =>
                        setResidentialDetails((prev) => ({ ...prev, state: value }))
                      }
                      triggerClassName="bg-slate-900 border-slate-600 text-white"
                      placeholder="Select state"
                      className="bg-slate-900 border-slate-700 text-white"
                      options={[
                        { value: "AL", label: "Alabama" },
                        { value: "AK", label: "Alaska" },
                        { value: "AZ", label: "Arizona" },
                        { value: "AR", label: "Arkansas" },
                        { value: "CA", label: "California" },
                        { value: "CO", label: "Colorado" },
                        { value: "CT", label: "Connecticut" },
                        { value: "DE", label: "Delaware" },
                        { value: "FL", label: "Florida" },
                        { value: "GA", label: "Georgia" },
                        { value: "HI", label: "Hawaii" },
                        { value: "ID", label: "Idaho" },
                        { value: "IL", label: "Illinois" },
                        { value: "IN", label: "Indiana" },
                        { value: "IA", label: "Iowa" },
                        { value: "KS", label: "Kansas" },
                        { value: "KY", label: "Kentucky" },
                        { value: "LA", label: "Louisiana" },
                        { value: "ME", label: "Maine" },
                        { value: "MD", label: "Maryland" },
                        { value: "MA", label: "Massachusetts" },
                        { value: "MI", label: "Michigan" },
                        { value: "MN", label: "Minnesota" },
                        { value: "MS", label: "Mississippi" },
                        { value: "MO", label: "Missouri" },
                        { value: "MT", label: "Montana" },
                        { value: "NE", label: "Nebraska" },
                        { value: "NV", label: "Nevada" },
                        { value: "NH", label: "New Hampshire" },
                        { value: "NJ", label: "New Jersey" },
                        { value: "NM", label: "New Mexico" },
                        { value: "NY", label: "New York" },
                        { value: "NC", label: "North Carolina" },
                        { value: "ND", label: "North Dakota" },
                        { value: "OH", label: "Ohio" },
                        { value: "OK", label: "Oklahoma" },
                        { value: "OR", label: "Oregon" },
                        { value: "PA", label: "Pennsylvania" },
                        { value: "RI", label: "Rhode Island" },
                        { value: "SC", label: "South Carolina" },
                        { value: "SD", label: "South Dakota" },
                        { value: "TN", label: "Tennessee" },
                        { value: "TX", label: "Texas" },
                        { value: "UT", label: "Utah" },
                        { value: "VT", label: "Vermont" },
                        { value: "VA", label: "Virginia" },
                        { value: "WA", label: "Washington" },
                        { value: "WV", label: "West Virginia" },
                        { value: "WI", label: "Wisconsin" },
                        { value: "WY", label: "Wyoming" },
                      ]}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="zipCode" className="text-slate-300">
                      ZIP Code <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="zipCode"
                      placeholder="10001"
                      value={residentialDetails.zipCode}
                      onChange={(e) =>
                        setResidentialDetails((prev) => ({ ...prev, zipCode: e.target.value }))
                      }
                      className="bg-slate-900 border-slate-600 text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="country" className="text-slate-300">
                      Country <span className="text-red-500">*</span>
                    </Label>
                    <AppSelect
                      value={residentialDetails.country}
                      onValueChange={(value) =>
                        setResidentialDetails((prev) => ({ ...prev, country: value }))
                      }
                      triggerClassName="bg-slate-900 border-slate-600 text-white"
                      placeholder="Select country"
                      className="bg-slate-900 border-slate-700 text-white"
                      options={[
                        { value: "US", label: "United States" },
                        { value: "CA", label: "Canada" },
                        { value: "GB", label: "United Kingdom" },
                        { value: "AU", label: "Australia" },
                        { value: "DE", label: "Germany" },
                        { value: "FR", label: "France" },
                      ]}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="residencyStatus" className="text-slate-300">
                      Residency Status <span className="text-red-500">*</span>
                    </Label>
                    <AppSelect
                      value={residentialDetails.residencyStatus}
                      onValueChange={(value) =>
                        setResidentialDetails((prev) => ({ ...prev, residencyStatus: value }))
                      }
                      triggerClassName="bg-slate-900 border-slate-600 text-white"
                      placeholder="Select status"
                      className="bg-slate-900 border-slate-700 text-white"
                      options={[
                        { value: "citizen", label: "US Citizen" },
                        { value: "permanent-resident", label: "Permanent Resident" },
                        { value: "visa-holder", label: "Visa Holder" },
                        { value: "non-resident", label: "Non-Resident" },
                      ]}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="yearsAtAddress" className="text-slate-300">Years at Current Address</Label>
                    <AppSelect
                      value={residentialDetails.yearsAtAddress}
                      onValueChange={(value) =>
                        setResidentialDetails((prev) => ({ ...prev, yearsAtAddress: value }))
                      }
                      triggerClassName="bg-slate-900 border-slate-600 text-white"
                      placeholder="Select years"
                      className="bg-slate-900 border-slate-700 text-white"
                      options={[
                        { value: "less-than-1", label: "Less than 1 year" },
                        { value: "1-2", label: "1-2 years" },
                        { value: "3-5", label: "3-5 years" },
                        { value: "6-10", label: "6-10 years" },
                        { value: "over-10", label: "Over 10 years" },
                      ]}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="livingSituation" className="text-slate-300">Living Situation</Label>
                  <AppSelect
                    value={residentialDetails.livingSituation}
                    onValueChange={(value) =>
                      setResidentialDetails((prev) => ({ ...prev, livingSituation: value }))
                    }
                    triggerClassName="bg-slate-900 border-slate-600 text-white"
                    placeholder="Select option"
                    className="bg-slate-900 border-slate-700 text-white"
                    options={[
                      { value: "own", label: "Own Home" },
                      { value: "mortgage", label: "Mortgage" },
                      { value: "rent", label: "Rent" },
                      { value: "family", label: "Live with Family" },
                      { value: "other", label: "Other" },
                    ]}
                  />
                </div>
              </div>
            )}

            {/* Step 3: KYC Verification */}
            {currentStep === 2 && (
              <div className="space-y-6">
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4">
                  <p className="text-sm text-amber-400">
                    To comply with federal regulations, we need to verify your identity. 
                    Your documents are securely encrypted and will only be used for verification purposes.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="idType" className="text-slate-300">
                      ID Type <span className="text-red-500">*</span>
                    </Label>
                    <AppSelect
                      value={kycDetails.idType}
                      onValueChange={(value) =>
                        setKycDetails((prev) => ({ ...prev, idType: value }))
                      }
                      triggerClassName="bg-slate-900 border-slate-600 text-white"
                      placeholder="Select ID type"
                      className="bg-slate-900 border-slate-700 text-white"
                      options={[
                        { value: "drivers-license", label: "Driver's License" },
                        { value: "passport", label: "Passport" },
                        { value: "state-id", label: "State ID Card" },
                        { value: "residence-permit", label: "Residence Permit" },
                        { value: "military-id", label: "Military ID" },
                      ]}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="idNumber" className="text-slate-300">
                      ID Number <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="idNumber"
                      placeholder="Enter ID number"
                      value={kycDetails.idNumber}
                      onChange={(e) =>
                        setKycDetails((prev) => ({ ...prev, idNumber: e.target.value }))
                      }
                      className="bg-slate-900 border-slate-600 text-white"
                    />
                  </div>
                </div>
                <div className="space-y-3">
                  <Label className="text-slate-300">Upload Front of ID Document</Label>
                  <div className="border-2 border-dashed border-slate-600 rounded-lg p-6 text-center hover:border-amber-500/50 transition-colors">
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleFileChange("idDocument")}
                      className="hidden"
                      id="idDocument"
                    />
                    <label htmlFor="idDocument" className="cursor-pointer">
                      <Upload className="h-8 w-8 mx-auto text-slate-400 mb-2" />
                      <p className="text-sm text-slate-400">
                        {kycDetails.idDocument ? kycDetails.idDocument.name : "Click to upload ID document"}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">Accepted: JPG, PNG, PDF (max 5MB)</p>
                    </label>
                  </div>
                </div>
                <div className="space-y-3">
                  <Label className="text-slate-300">Upload Proof of Address</Label>
                  <div className="border-2 border-dashed border-slate-600 rounded-lg p-6 text-center hover:border-amber-500/50 transition-colors">
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleFileChange("proofOfAddress")}
                      className="hidden"
                      id="proofOfAddress"
                    />
                    <label htmlFor="proofOfAddress" className="cursor-pointer">
                      <Upload className="h-8 w-8 mx-auto text-slate-400 mb-2" />
                      <p className="text-sm text-slate-400">
                        {kycDetails.proofOfAddress ? kycDetails.proofOfAddress.name : "Click to upload proof of address"}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Utility bill, bank statement, or lease agreement (last 3 months)
                      </p>
                    </label>
                  </div>
                </div>
                <div className="space-y-3">
                  <Label className="text-slate-300">Upload Selfie (with ID)</Label>
                  <div className="border-2 border-dashed border-slate-600 rounded-lg p-6 text-center hover:border-amber-500/50 transition-colors">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange("selfie")}
                      className="hidden"
                      id="selfie"
                    />
                    <label htmlFor="selfie" className="cursor-pointer">
                      <Upload className="h-8 w-8 mx-auto text-slate-400 mb-2" />
                      <p className="text-sm text-slate-400">
                        {kycDetails.selfie ? kycDetails.selfie.name : "Click to upload selfie holding your ID"}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">Clear photo showing your face and ID (max 5MB)</p>
                    </label>
                  </div>
                </div>
                <div className="flex items-start space-x-2 pt-2">
                  <Checkbox
                    id="agreeToTerms"
                    checked={kycDetails.agreeToTerms}
                    onCheckedChange={(checked) =>
                      setKycDetails((prev) => ({ ...prev, agreeToTerms: checked === true }))
                    }
                    className="mt-1"
                  />
                  <label htmlFor="agreeToTerms" className="text-sm text-slate-400 cursor-pointer">
                    I confirm that all information provided is accurate and I consent to identity verification 
                    in accordance with the bank's privacy policy and applicable regulations (including 
                    the Bank Secrecy Act and USA PATRIOT Act).
                  </label>
                </div>
                <div className="rounded-lg border border-slate-700 bg-slate-900/60 p-4">
                  <p className="text-sm text-slate-400 mb-3">
                    Not ready to verify yet? You can skip this step and finish setup. You will still be able
                    to sign in, view your balances and receive money, but transfers, cards and other
                    banking features stay locked until your identity is verified.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setKycSkipped(true)
                      setError("")
                      setCurrentStep((prev) => Math.min(prev + 1, steps.length - 1))
                    }}
                    className="border-slate-600 text-slate-300 hover:bg-slate-700"
                  >
                    Skip verification for now
                  </Button>
                </div>
              </div>
            )}

            {/* Step 4: Card Services */}
            {currentStep === 3 && (
              <div className="space-y-6">
                <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-4">
                  <h3 className="text-white font-semibold mb-1">Debit Card</h3>
                  <p className="text-sm text-slate-400 mb-3">
                    A debit card is linked directly to your checking account.
                  </p>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="requestDebitCard"
                      checked={cardPreferences.requestDebitCard}
                      onCheckedChange={(checked) =>
                        setCardPreferences((prev) => ({ ...prev, requestDebitCard: checked === true }))
                      }
                    />
                    <label htmlFor="requestDebitCard" className="text-sm text-slate-300 cursor-pointer">
                      Request a debit card
                    </label>
                  </div>
                  {cardPreferences.requestDebitCard && (
                    <div className="mt-3">
                      <Label htmlFor="debitCardType" className="text-slate-300">Card Design</Label>
                      <AppSelect
                        value={cardPreferences.debitCardType}
                        onValueChange={(value) =>
                          setCardPreferences((prev) => ({ ...prev, debitCardType: value }))
                        }
                        triggerClassName="bg-slate-900 border-slate-600 text-white mt-1"
                        placeholder="Select card type"
                        className="bg-slate-900 border-slate-700 text-white"
                        options={[
                          { value: "standard", label: "Standard (Classic Design)" },
                          { value: "premium", label: "Premium (Metal Finish)" },
                          { value: "student", label: "Student Design" },
                        ]}
                      />
                    </div>
                  )}
                </div>

                <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-4">
                  <h3 className="text-white font-semibold mb-1">Credit Card</h3>
                  <p className="text-sm text-slate-400 mb-3">
                    Build credit history with a CapitalBridge credit card.
                  </p>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="requestCreditCard"
                      checked={cardPreferences.requestCreditCard}
                      onCheckedChange={(checked) =>
                        setCardPreferences((prev) => ({ ...prev, requestCreditCard: checked === true }))
                      }
                    />
                    <label htmlFor="requestCreditCard" className="text-sm text-slate-300 cursor-pointer">
                      Apply for a credit card
                    </label>
                  </div>
                  {cardPreferences.requestCreditCard && (
                    <div className="mt-3 space-y-3">
                      <div>
                        <Label htmlFor="creditCardType" className="text-slate-300">Card Type</Label>
                        <AppSelect
                          value={cardPreferences.creditCardType}
                          onValueChange={(value) =>
                            setCardPreferences((prev) => ({ ...prev, creditCardType: value }))
                          }
                          triggerClassName="bg-slate-900 border-slate-600 text-white mt-1"
                          placeholder="Select card type"
                          className="bg-slate-900 border-slate-700 text-white"
                          options={[
                            { value: "standard", label: "Standard Credit Card" },
                            { value: "rewards", label: "Rewards Card (Cash Back)" },
                            { value: "travel", label: "Travel Rewards Card" },
                            { value: "secured", label: "Secured Credit Card" },
                          ]}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="creditLimit" className="text-slate-300">Desired Credit Limit ($)</Label>
                          <Input
                            id="creditLimit"
                            type="number"
                            placeholder="5000"
                            value={cardPreferences.creditLimit}
                            onChange={(e) =>
                              setCardPreferences((prev) => ({ ...prev, creditLimit: e.target.value }))
                            }
                            className="bg-slate-900 border-slate-600 text-white"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="annualIncome" className="text-slate-300">Annual Income ($)</Label>
                          <Input
                            id="annualIncome"
                            type="number"
                            placeholder="60000"
                            value={cardPreferences.annualIncome}
                            onChange={(e) =>
                              setCardPreferences((prev) => ({ ...prev, annualIncome: e.target.value }))
                            }
                            className="bg-slate-900 border-slate-600 text-white"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-4">
                  <h3 className="text-white font-semibold mb-1">Statement Preferences</h3>
                  <div className="space-y-2 mt-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="eStatementsOnly"
                        checked={cardPreferences.eStatementsOnly}
                        onCheckedChange={(checked) =>
                          setCardPreferences((prev) => ({ ...prev, eStatementsOnly: checked === true }))
                        }
                      />
                      <label htmlFor="eStatementsOnly" className="text-sm text-slate-300 cursor-pointer">
                        Paperless statements (email only)
                      </label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="paperStatements"
                        checked={cardPreferences.paperStatements}
                        onCheckedChange={(checked) =>
                          setCardPreferences((prev) => ({ ...prev, paperStatements: checked === true }))
                        }
                      />
                      <label htmlFor="paperStatements" className="text-sm text-slate-300 cursor-pointer">
                        Mail paper statements ($2.50/month fee)
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 5: Security Setup */}
            {currentStep === 4 && (
              <div className="space-y-6">
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4">
                  <p className="text-sm text-amber-400">
                    Set up your security preferences to protect your account. 
                    These will be used to verify your identity for sensitive transactions.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-white font-semibold">Security Questions</h3>
                  <div className="space-y-2">
                    <Label htmlFor="securityQuestion1" className="text-slate-300">
                      Security Question 1 <span className="text-red-500">*</span>
                    </Label>
                    <AppSelect
                      value={securitySetup.securityQuestion1}
                      onValueChange={(value) =>
                        setSecuritySetup((prev) => ({ ...prev, securityQuestion1: value }))
                      }
                      triggerClassName="bg-slate-900 border-slate-600 text-white"
                      placeholder="Select a question"
                      className="bg-slate-900 border-slate-700 text-white"
                      options={securityQuestions.map((q) => ({ value: q, label: q }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="securityAnswer1" className="text-slate-300">
                      Answer <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="securityAnswer1"
                      type="password"
                      placeholder="Your answer"
                      value={securitySetup.securityAnswer1}
                      onChange={(e) =>
                        setSecuritySetup((prev) => ({ ...prev, securityAnswer1: e.target.value }))
                      }
                      className="bg-slate-900 border-slate-600 text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="securityQuestion2" className="text-slate-300">Security Question 2 (Optional)</Label>
                    <AppSelect
                      value={securitySetup.securityQuestion2}
                      onValueChange={(value) =>
                        setSecuritySetup((prev) => ({ ...prev, securityQuestion2: value }))
                      }
                      triggerClassName="bg-slate-900 border-slate-600 text-white"
                      placeholder="Select a question"
                      className="bg-slate-900 border-slate-700 text-white"
                      options={securityQuestions.map((q) => ({ value: q, label: q }))}
                    />
                  </div>
                  {securitySetup.securityQuestion2 && (
                    <div className="space-y-2">
                      <Label htmlFor="securityAnswer2" className="text-slate-300">Answer</Label>
                      <Input
                        id="securityAnswer2"
                        type="password"
                        placeholder="Your answer"
                        value={securitySetup.securityAnswer2}
                        onChange={(e) =>
                          setSecuritySetup((prev) => ({ ...prev, securityAnswer2: e.target.value }))
                        }
                        className="bg-slate-900 border-slate-600 text-white"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <h3 className="text-white font-semibold">Transaction PIN</h3>
                  <p className="text-sm text-slate-400">
                    Set a 4-6 digit PIN for transaction authorization.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="transactionPin" className="text-slate-300">
                        Transaction PIN <span className="text-red-500">*</span>
                      </Label>
                      <div className="relative">
                        <Input
                          id="transactionPin"
                          type={securitySetup.showPin ? "text" : "password"}
                          maxLength={6}
                          inputMode="numeric"
                          pattern="[0-9]*"
                          placeholder="Enter 4-6 digit PIN"
                          value={securitySetup.transactionPin}
                          onChange={(e) =>
                            setSecuritySetup((prev) => ({
                              ...prev,
                              transactionPin: e.target.value.replace(/\D/g, ""),
                            }))
                          }
                          className="bg-slate-900 border-slate-600 text-white pr-10"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSecuritySetup((prev) => ({ ...prev, showPin: !prev.showPin }))
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-300"
                        >
                          {securitySetup.showPin ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirmTransactionPin" className="text-slate-300">
                        Confirm PIN <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="confirmTransactionPin"
                        type="password"
                        maxLength={6}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        placeholder="Re-enter PIN"
                        value={securitySetup.confirmTransactionPin}
                        onChange={(e) =>
                          setSecuritySetup((prev) => ({
                            ...prev,
                            confirmTransactionPin: e.target.value.replace(/\D/g, ""),
                          }))
                        }
                        className="bg-slate-900 border-slate-600 text-white"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 6: Confirmation */}
            {currentStep === 5 && (
              <div className="space-y-6">
                <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
                  <p className="text-sm text-green-400">
                    Please review your information before completing the setup.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="bg-slate-900/50 rounded-lg p-4">
                    <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                      <User className="h-4 w-4 text-amber-500" />
                      Personal Details
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <span className="text-slate-400">Phone:</span>
                      <span className="text-white">{personalDetails.phoneNumber}</span>
                      <span className="text-slate-400">DOB:</span>
                      <span className="text-white">{personalDetails.dateOfBirth}</span>
                      <span className="text-slate-400">Gender:</span>
                      <span className="text-white capitalize">{personalDetails.gender}</span>
                      <span className="text-slate-400">Marital Status:</span>
                      <span className="text-white capitalize">{personalDetails.maritalStatus}</span>
                      <span className="text-slate-400">Employment:</span>
                      <span className="text-white capitalize">{personalDetails.employmentStatus}</span>
                    </div>
                  </div>

                  <div className="bg-slate-900/50 rounded-lg p-4">
                    <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                      <Home className="h-4 w-4 text-amber-500" />
                      Residential Details
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <span className="text-slate-400">Address:</span>
                      <span className="text-white">
                        {residentialDetails.addressLine1}
                        {residentialDetails.addressLine2 && `, ${residentialDetails.addressLine2}`}
                      </span>
                      <span className="text-slate-400">City:</span>
                      <span className="text-white">{residentialDetails.city}</span>
                      <span className="text-slate-400">State/ZIP:</span>
                      <span className="text-white">
                        {residentialDetails.state} {residentialDetails.zipCode}
                      </span>
                      <span className="text-slate-400">Country:</span>
                      <span className="text-white">{residentialDetails.country}</span>
                    </div>
                  </div>

                  <div className="bg-slate-900/50 rounded-lg p-4">
                    <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-amber-500" />
                      KYC Verification
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <span className="text-slate-400">ID Type:</span>
                      <span className="text-white capitalize">{kycDetails.idType.replace("-", " ")}</span>
                      <span className="text-slate-400">ID Number:</span>
                      <span className="text-white">{kycDetails.idNumber}</span>
                      <span className="text-slate-400">Documents:</span>
                      <span className="text-white">
                        {kycDetails.idDocument ? "✓ Uploaded" : "✗ Not uploaded"} |{" "}
                        {kycDetails.proofOfAddress ? "✓ Uploaded" : "✗ Not uploaded"} |{" "}
                        {kycDetails.selfie ? "✓ Uploaded" : "✗ Not uploaded"}
                      </span>
                    </div>
                  </div>

                  <div className="bg-slate-900/50 rounded-lg p-4">
                    <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-amber-500" />
                      Card Services
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <span className="text-slate-400">Debit Card:</span>
                      <span className="text-white">
                        {cardPreferences.requestDebitCard ? `✓ ${cardPreferences.debitCardType}` : "Not requested"}
                      </span>
                      <span className="text-slate-400">Credit Card:</span>
                      <span className="text-white">
                        {cardPreferences.requestCreditCard ? `✓ ${cardPreferences.creditCardType}` : "Not requested"}
                      </span>
                    </div>
                  </div>

                  <div className="bg-slate-900/50 rounded-lg p-4">
                    <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                      <Lock className="h-4 w-4 text-amber-500" />
                      Security
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <span className="text-slate-400">Security Q1:</span>
                      <span className="text-white">{securitySetup.securityQuestion1 ? "✓ Set" : "Not set"}</span>
                      <span className="text-slate-400">Security Q2:</span>
                      <span className="text-white">{securitySetup.securityQuestion2 ? "✓ Set" : "Not set"}</span>
                      <span className="text-slate-400">Transaction PIN:</span>
                      <span className="text-white">{securitySetup.transactionPin ? "✓ Set" : "Not set"}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="flex justify-between mt-8 pt-6 border-t border-slate-700">
              <Button
                variant="outline"
                onClick={handleBack}
                disabled={currentStep === 0 || saving}
                className="border-slate-600 text-slate-300 hover:bg-slate-700"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
              {currentStep < steps.length - 1 ? (
                <Button
                  onClick={handleNext}
                  className="bg-amber-500 hover:bg-amber-600 text-black"
                >
                  Next
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              ) : (
                <Button
                  onClick={handleSubmit}
                  disabled={saving}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  {saving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Complete Setup
                    </>
                  )}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
