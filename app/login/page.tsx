"use client"

import type React from "react"
import { useState, useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Lock, LogIn, Loader2 } from "lucide-react"
import { signInWithEmailAndPassword } from "firebase/auth"
import { collection, query, where, getDocs, limit } from "firebase/firestore"
import { auth, db } from "@/lib/firebase"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [checkingAdmin, setCheckingAdmin] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const checkExistingAdmin = async () => {
      try {
        const adminQuery = query(
          collection(db, "users"),
          where("isAdmin", "==", true),
          limit(1)
        )
        const adminSnapshot = await getDocs(adminQuery)
        if (adminSnapshot.empty) {
          // No admin exists — redirect to admin registration
          router.replace("/admin-register")
        }
      } catch (err) {
        console.error("Error checking for existing admin:", err)
        // If query fails, let the user try to log in normally
      } finally {
        setCheckingAdmin(false)
      }
    }

    checkExistingAdmin()
  }, [router])

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")
    setLoading(true)

    try {
      await signInWithEmailAndPassword(auth, email.trim(), password)
      if (email.trim().toLowerCase() === "admin@capitalbridge.com") {
        localStorage.setItem("adminAuthenticated", "true")
        router.push("/admin")
      } else {
        router.push("/dashboard")
      }
    } catch (loginError: any) {
      console.error("Login error:", loginError)
      setError(
        loginError?.code === "auth/invalid-credential" || loginError?.code === "auth/wrong-password"
          ? "Invalid email or password."
          : "Unable to sign in. Please check your details and try again.",
      )
      setLoading(false)
    }
  }

  if (checkingAdmin) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-slate-900 via-gray-900 to-black">
        <div className="flex flex-col items-center space-y-4">
          <Loader2 className="h-12 w-12 animate-spin text-amber-500" />
          <p className="text-white font-medium">Checking system setup...</p>
        </div>
      </main>
    )
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-b from-slate-900 via-gray-900 to-black px-4 py-8">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(245,158,11,0.14),transparent_38%)]" />
      <Link href="/" className="absolute left-6 top-6 z-10 flex items-center gap-3 sm:left-8 sm:top-8">
        <span className="flex h-11 w-11 items-center justify-center bg-gradient-to-r from-amber-500 to-yellow-500 p-2">
          <Image src="/images/capitalbridgelogo.png" alt="CapitalBridge Bank logo" width={40} height={40} className="h-full w-full object-contain" />
        </span>
        <span className="text-xl font-bold text-white">CapitalBridge Bank</span>
      </Link>

      <Card className="relative z-10 w-full max-w-md border-slate-700 bg-slate-900/85 text-white shadow-2xl backdrop-blur-lg">
        <CardHeader className="space-y-3 text-center">
          <div className="flex items-center justify-center gap-2 text-sm font-medium text-amber-400">
            <Lock className="h-4 w-4" /> Secure sign in
          </div>
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <CardDescription className="text-gray-300">Sign in to access your CapitalBridge Bank account</CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4 border-red-600 bg-red-900/50 text-red-200">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" required className="border-slate-600 bg-slate-800/60 text-white placeholder:text-gray-400" />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link href="/forgot-password" className="text-sm text-amber-400 hover:text-amber-300">Forgot password?</Link>
              </div>
              <div className="relative">
                <Input id="password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" required className="border-slate-600 bg-slate-800/60 pr-10 text-white placeholder:text-gray-400" />
                <Button type="button" variant="ghost" size="icon" onClick={() => setShowPassword((visible) => !visible)} className="absolute right-0 top-0 h-full text-gray-400 hover:text-white" aria-label={showPassword ? "Hide password" : "Show password"}>
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <Button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 font-medium text-black hover:from-amber-600 hover:to-yellow-600">
              {loading ? "Signing in..." : <><LogIn className="mr-2 h-4 w-4" /> Sign in</>}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="justify-center border-t border-slate-700 pt-4 text-sm">
          <span className="text-gray-400">Don&apos;t have an account? </span>
          <Link href="/register" className="ml-1 font-medium text-amber-400 hover:text-amber-300">Create one</Link>
        </CardFooter>
      </Card>
    </main>
  )
}
