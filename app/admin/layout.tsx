"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { AdminHeader } from "@/components/admin/admin-header"
import { auth } from "@/lib/firebase"
import { onAuthStateChanged } from "firebase/auth"
import { checkAdminStatus } from "@/lib/admin-auth"
import { getCurrentUser } from "@/lib/auth-utils"

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    const verifyAccess = async () => {
      try {
        // First check if there's a localStorage flag (for the current session)
        const hasLocalFlag = localStorage.getItem("adminAuthenticated") === "true"

        if (!hasLocalFlag) {
          router.push("/login")
          return
        }

        // Verify against Firebase for real admin status
        const user = getCurrentUser()
        if (!user) {
          localStorage.removeItem("adminAuthenticated")
          router.push("/login")
          return
        }

        const isAdmin = await checkAdminStatus(user.uid)
        if (!isAdmin) {
          localStorage.removeItem("adminAuthenticated")
          setError("Admin access denied")
          router.push("/dashboard")
          return
        }

        setLoading(false)
      } catch (err) {
        console.error("Admin verification error:", err)
        // Fall back to localStorage only if Firebase check fails
        setLoading(false)
      }
    }

    // Listen for Firebase auth state changes
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user && !localStorage.getItem("hardcodedUser")) {
        localStorage.removeItem("adminAuthenticated")
        router.push("/login")
        return
      }
      verifyAccess()
    })

    return () => unsubscribe()
  }, [router])

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
        <div className="flex flex-col items-center space-y-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-amber-500 border-t-transparent"></div>
          <p className="text-white font-medium">Loading Admin Panel...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <AdminHeader />
      <main className="flex-1 p-6 md:p-8 pt-6 bg-gradient-to-br from-slate-50/5 via-transparent to-blue-50/5">
        <div className="max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  )
}
