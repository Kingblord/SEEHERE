"use client"

import type React from "react"

import { useState, useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Lock, UserPlus, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { createUserWithEmailAndPassword } from "firebase/auth"
import { doc, setDoc, serverTimestamp, collection, addDoc } from "firebase/firestore"
import { safeGetDocs } from "@/lib/safe-doc"
import { auth, db } from "@/lib/firebase"
import { generateWalletAddress } from "@/lib/crypto/crypto-api"
import { generateAccountNumber } from "@/lib/account-utils"

export default function RegisterPage() {
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [checkingAdmin, setCheckingAdmin] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const checkExistingAdmin = async () => {
      try {
        const usersSnapshot = await safeGetDocs("users")
        const hasAdmin = usersSnapshot.docs.some((doc) => doc.data()?.isAdmin === true)
        if (!hasAdmin) {
          // No admin exists — redirect to admin registration
          router.replace("/admin-register")
        }
      } catch (err) {
        console.error("Error checking for existing admin:", err)
      } finally {
        setCheckingAdmin(false)
      }
    }

    checkExistingAdmin()
  }, [router])

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    // Redirect admin email attempts to the dedicated admin-register page
    if (email.trim().toLowerCase() === "admin@capitalbridge.com") {
      router.push("/admin-register")
      return
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match")
      return
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters")
      return
    }

    setLoading(true)

    try {
      // Create user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(auth, email, password)
      const user = userCredential.user

      // Create user profile in Firestore
      await setDoc(doc(db, "users", user.uid), {
        firstName,
        lastName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        isAdmin: false, // Admin registration handled by /admin-register
        kycStatus: "unverified",
        hasTransactionPin: false,
        settings: {
          emailNotifications: true,
          smsNotifications: false,
          marketingEmails: false,
          twoFactorAuth: false,
          loginAlerts: true,
          darkMode: false,
        },
      })

      // Create a default checking account for the user with zero balance
      await setDoc(doc(db, "accounts", `${user.uid}-checking`), {
        userId: user.uid,
        accountType: "checking",
        accountNumber: generateAccountNumber(),
        balance: 0, // Starting balance of $0
        currency: "USD",
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })

      // Create a default savings account for the user with zero balance
      await setDoc(doc(db, "accounts", `${user.uid}-savings`), {
        userId: user.uid,
        accountType: "savings",
        accountNumber: generateAccountNumber(),
        balance: 0, // Starting balance of $0
        currency: "USD",
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })

      // Create default crypto wallet with zero balances
      // Generate wallet addresses for each token
      const btcAddress = generateWalletAddress("BTC")
      const ethAddress = generateWalletAddress("ETH")
      const usdtAddress = generateWalletAddress("USDT")
      const dhnAddress = generateWalletAddress("DHN")

      // Create wallet document in Firestore
      await setDoc(doc(db, "cryptoWallets", user.uid), {
        userId: user.uid,
        btc: {
          balance: 0, // Starting with zero balance
          address: btcAddress,
        },
        eth: {
          balance: 0, // Starting with zero balance
          address: ethAddress,
        },
        usdt: {
          balance: 0, // Starting with zero balance
          address: usdtAddress,
        },
        dhn: {
          balance: 0, // Starting with zero balance
          address: dhnAddress,
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })

      // Create welcome notification
      await addDoc(collection(db, "notifications"), {
        userId: user.uid,
        title: "Welcome to CapitalBridge Bank",
        message: "Thank you for joining CapitalBridge Bank. Explore our features to get started.",
        date: serverTimestamp(),
        read: false,
        type: "info",
      })

      // Redirect to onboarding flow for personal details, KYC, and card setup
      router.push("/onboarding")
    } catch (error: any) {
      console.error("Registration error:", error)
      if (error.code === "auth/email-already-in-use") {
        setError("Email is already in use. Please use a different email or sign in.")
      } else {
        setError("Failed to create account. Please try again.")
      }
      setLoading(false)
    }
  }

  if (checkingAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-slate-900 via-gray-900 to-black">
        <div className="flex flex-col items-center space-y-4">
          <Loader2 className="h-12 w-12 animate-spin text-amber-500" />
          <p className="text-white font-medium">Checking system setup...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center relative overflow-hidden">
      {/* Professional background with subtle animation */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-b from-slate-900 via-gray-900 to-black"></div>

        {/* Subtle animated waves */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden">
          <svg className="absolute top-0 w-full" viewBox="0 0 1440 320" xmlns="http://www.w3.org/2000/svg">
            <path
              fill="rgba(30, 41, 59, 0.6)"
              fillOpacity="0.6"
              d="M0,192L48,176C96,160,192,128,288,133.3C384,139,480,181,576,186.7C672,192,768,160,864,154.7C960,149,1056,171,1152,165.3C1248,160,1344,128,1392,112L1440,96L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
            ></path>
          </svg>
        </div>
      </div>

      {/* Header Logo */}
      <Link href="/" className="absolute top-8 left-8 flex items-center space-x-3 z-20">
        <div className="w-12 h-12 bg-gradient-to-r from-amber-500 to-yellow-500 flex items-center justify-center p-2">
          <Image
            src="/images/capitalbridgelogo.png"
            alt="CapitalBridge Bank Logo"
            width={40}
            height={40}
            className="w-full h-full object-contain"
          />
        </div>
        <span className="font-bold text-2xl text-white">CapitalBridge Bank</span>
      </Link>

      {/* Main Content */}
      <div className="relative z-10 w-full max-w-md p-4">
        <Card className="bg-slate-900/80 backdrop-blur-lg border border-slate-700 shadow-xl">
          <CardHeader className="space-y-2">
            <div className="flex items-center justify-center mb-2">
              <Lock className="w-5 h-5 text-amber-400 mr-2" />
              <span className="text-sm font-medium text-amber-400">Secure Registration</span>
            </div>
            <CardTitle className="text-2xl font-bold text-white text-center">Create your account</CardTitle>
            <CardDescription className="text-gray-300 text-center">
              Sign up to start using CapitalBridge Bank's services
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive" className="bg-red-900/50 border-red-600 text-red-200">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName" className="text-white">
                    First Name
                  </Label>
                  <Input
                    id="firstName"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="bg-slate-800/50 border-slate-600 text-white placeholder:text-gray-400"
                    placeholder="John"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName" className="text-white">
                    Last Name
                  </Label>
                  <Input
                    id="lastName"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="bg-slate-800/50 border-slate-600 text-white placeholder:text-gray-400"
                    placeholder="Doe"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="text-white">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-slate-800/50 border-slate-600 text-white placeholder:text-gray-400"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-white">
                  Password
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-slate-800/50 border-slate-600 text-white placeholder:text-gray-400 pr-10"
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3 text-gray-400 hover:text-white"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    <span className="sr-only">{showPassword ? "Hide password" : "Show password"}</span>
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-white">
                  Confirm Password
                </Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="bg-slate-800/50 border-slate-600 text-white placeholder:text-gray-400 pr-10"
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3 text-gray-400 hover:text-white"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    <span className="sr-only">{showConfirmPassword ? "Hide password" : "Show password"}</span>
                  </Button>
                </div>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-black font-medium"
                  disabled={loading}
                >
                  {loading ? (
                    <div className="flex items-center space-x-2">
                      <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
                      <span>Creating account...</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center space-x-2">
                      <UserPlus className="w-4 h-4" />
                      <span>Create Account</span>
                    </div>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>

          <CardFooter className="flex flex-col space-y-4 pt-4 border-t border-slate-700">
            <div className="text-center">
              <span className="text-gray-400">Already have an account? </span>
              <Link href="/login" className="text-amber-400 hover:text-amber-300 font-medium">
                Sign in
              </Link>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
