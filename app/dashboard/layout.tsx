"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { DashboardNav } from "@/components/dashboard-nav"
import { DashboardHeader } from "@/components/dashboard-header"
import { auth } from "@/lib/firebase"
import { onAuthStateChanged } from "firebase/auth"
import { getCurrentUser, isAuthenticated } from "@/lib/auth-utils"
import { ensureAccountNumbers } from "@/lib/account-migration"

interface DashboardLayoutProps {
  children: React.ReactNode
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let unsubscribe: (() => void) | undefined

    // Hardcoded-user mode: trust the local session and skip Firebase.
    const current = getCurrentUser()
    if (isAuthenticated() && current) {
      setLoading(false)
      void ensureAccountNumbers(current.uid)
      return
    }

    unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) {
        router.push("/login")
        return
      }
      setLoading(false)
      void ensureAccountNumbers(user.uid)
    })

    return () => {
      unsubscribe?.()
    }
  }, [router])

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col">
      <DashboardHeader />
      <div className="container flex-1 items-start md:grid md:grid-cols-[220px_1fr] md:gap-6 lg:grid-cols-[240px_1fr] lg:gap-10">
        <aside className="fixed top-14 z-30 -ml-2 hidden h-[calc(100vh-3.5rem)] w-full shrink-0 overflow-y-auto border-r md:sticky md:block">
          <DashboardNav />
        </aside>
        <main className="relative w-full max-w-7xl py-6">{children}</main>
      </div>
    </div>
  )
}
