"use client"

import type React from "react"

import { useState, useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Shield, AlertTriangle, UserPlus, CheckCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { createUserWithEmailAndPassword } from "firebase/auth"
import { doc, setDoc, serverTimestamp } from "firebase/firestore"
import { safeGetDocs } from "@/lib/safe-doc"
import { auth, db } from "@/lib/firebase"

export default function AdminRegisterPage() {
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
  const [adminExists, setAdminExists] = useState(false)
  const [registrationComplete, setRegistrationComplete] = useState(false)
  const router = useRouter()

  useEffect(() => {
    const checkExistingAdmin = async () => {
      try {
        const usersSnapshot = await safeGetDocs("users")
        setAdminExists(usersSnapshot.docs.some((doc) => doc.data()?.isAdmin === true))
      } catch (err) {
        console.error("Error checking for existing admin:", err)
        // If query fails (e.g., missing index), assume no admin exists yet
        setAdminExists(false)
      } finally {
        setCheckingAdmin(false)
      }
    }

    checkExistingAdmin()
  }, [])

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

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
      // Double-check that no admin exists before registering
      const usersSnapshot = await safeGetDocs("users")
      const hasAdmin = usersSnapshot.docs.some((doc) => doc.data()?.isAdmin === true)
      if (hasAdmin) {
        setError("An admin account already exists. Registration is disabled.")
        setAdminExists(true)
        setLoading(false)
        return
      }

      // Create user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(auth, email, password)
      const user = userCredential.user

      // Create admin user profile in Firestore with isAdmin: true
      await setDoc(doc(db, "users", user.uid), {
        firstName,
        lastName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        isAdmin: true,
        role: "super_admin",
        settings: {
          emailNotifications: true,
          smsNotifications: false,
          marketingEmails: false,
          twoFactorAuth: false,
          loginAlerts: true,
          darkMode: true,
        },
      })

      // Set admin authentication in localStorage
      localStorage.setItem("adminAuthenticated", "true")
      setRegistrationComplete(true)

      // Redirect to admin panel after a brief delay
      setTimeout(() => {
        router.push("/admin")
      }, 1500)
    } catch (err: any) {
      console.error("Admin registration error:", err)
      if (err.code === "auth/email-already-in-use") {
        setError("This email is already in use. Please use a different email or sign in.")
      } else {
        setError("Failed to create admin account. Please try again.")
      }
      setLoading(false)
    }
  }

  // Show loading state while checking for existing admin
  if (checkingAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900 via-gray-900 to-black"></div>
        </div>
        <div className="relative z-10 flex flex-col items-center space-y-4">
          <Loader2 className="h-12 w-12 animate-spin text-amber-500" />
          <p className="text-white font-medium">Checking admin setup...</p>
        </div>
      </div>
    )
  }

  // Show success state after registration
  if (registrationComplete) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900 via-gray-900 to-black"></div>
        </div>
        <div className="relative z-10 w-full max-w-md p-4">
          <Card className="bg-slate-900/80 backdrop-blur-lg border-emerald-500/30 shadow-xl text-center">
            <CardHeader>
              <div className="flex justify-center mb-4">
                <div className="h-16 w-16 rounded-full bg-emerald-500/20 flex items-center justify-center">
                  <CheckCircle className="h-10 w-10 text-emerald-400" />
                </div>
              </div>
              <CardTitle className="text-2xl font-bold text-white">Admin Registered!</CardTitle>
              <CardDescription className="text-gray-300 text-lg">
                Welcome, {firstName}! You are being redirected to the admin panel.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Loader2 className="h-6 w-6 animate-spin text-amber-500 mx-auto" />
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  // Show "admin already exists" state
  if (adminExists) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900 via-gray-900 to-black"></div>
        </div>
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
        <div className="relative z-10 w-full max-w-md p-4">
          <Card className="bg-slate-900/80 backdrop-blur-lg border border-slate-700 shadow-xl">
            <CardHeader className="space-y-3">
              <div className="flex justify-center mb-2">
                <div className="h-14 w-14 rounded-full bg-amber-500/20 flex items-center justify-center">
                  <Shield className="h-8 w-8 text-amber-400" />
                </div>
              </div>
              <CardTitle className="text-2xl font-bold text-white text-center">Admin Already Exists</CardTitle>
              <CardDescription className="text-gray-300 text-center">
                An administrator account has already been registered for this system.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert variant="default" className="bg-amber-500/10 border-amber-500/30">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                <AlertTitle className="text-amber-400 text-sm font-medium">Registration Locked</AlertTitle>
                <AlertDescription className="text-gray-300 text-sm">
                  Only one administrator account is allowed per system. If you need to recover your admin access, please contact your system administrator.
                </AlertDescription>
              </Alert>
              <div className="flex flex-col space-y-3 pt-2">
                <Button asChild className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 font-medium text-black hover:from-amber-600 hover:to-yellow-600">
                  <Link href="/login">
                    <UserPlus className="mr-2 h-4 w-4" />
                    Sign in to Existing Account
                  </Link>
                </Button>
                <Button asChild variant="outline" className="border-slate-600 text-white hover:bg-slate-800">
                  <Link href="/">
                    Back to Home
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  // Show registration form (no admin exists yet)
  return (
    <div className="flex min-h-screen flex-col items-center justify-center relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-b from-slate-900 via-gray-900 to-black"></div>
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
        <Card className="bg-slate-900/80 backdrop-blur-lg border-amber-500/30 shadow-xl">
          <CardHeader className="space-y-3">
            <div className="flex justify-center mb-2">
              <div className="h-14 w-14 rounded-full bg-amber-500/20 flex items-center justify-center">
                <Shield className="h-8 w-8 text-amber-400" />
              </div>
            </div>
            <div className="flex items-center justify-center gap-2 text-sm font-medium text-amber-400">
              <Shield className="h-4 w-4" /> First-Time Admin Setup
            </div>
            <CardTitle className="text-2xl font-bold text-white text-center">Create Admin Account</CardTitle>
            <CardDescription className="text-gray-300 text-center">
              No administrator exists yet. Register to set up the admin panel for CapitalBridge Bank.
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
                    placeholder="Admin"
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
                    placeholder="User"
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
                  placeholder="admin@capitalbridge.com"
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

              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 font-medium text-black hover:from-amber-600 hover:to-yellow-600"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating Admin Account...
                  </>
                ) : (
                  <>
                    <Shield className="mr-2 h-4 w-4" />
                    Register Admin
                  </>
                )}
              </Button>
            </form>
          </CardContent>

          <CardFooter className="justify-center border-t border-slate-700 pt-4 text-sm">
            <span className="text-gray-400">Already have an account? </span>
            <Link href="/login" className="ml-1 font-medium text-amber-400 hover:text-amber-300">
              Sign in
            </Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
