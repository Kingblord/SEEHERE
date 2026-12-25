"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  Users,
  CreditCard,
  ArrowLeftRight,
  Coins,
  ShieldCheck,
  HeadphonesIcon,
  Bell,
  Settings,
  Receipt,
  PiggyBank,
  Notebook,
  Landmark,
  Gauge,
} from "lucide-react"

interface BadgeMap {
  [key: string]: number
}

export function AdminNav() {
  const pathname = usePathname()
  const [badges, setBadges] = useState<BadgeMap>({})

  useEffect(() => {
    let cancelled = false
    async function loadBadges() {
      try {
        const { collection, query, where, getDocs } = await import("firebase/firestore")
        const { db } = await import("@/lib/firebase")

        const [kycSnap, supportSnap, limitsSnap] = await Promise.all([
          getDocs(query(collection(db, "users"), where("kycStatus", "==", "pending"))),
          getDocs(query(collection(db, "supportTickets"), where("status", "==", "open"))),
          getDocs(query(collection(db, "limitRequests"), where("status", "==", "pending"))),
        ])

        if (!cancelled) {
          setBadges({
            "/admin/kyc": kycSnap.size,
            "/admin/support": supportSnap.size,
            "/admin/limits": limitsSnap.size,
          })
        }
      } catch (err) {
        // Silently fail — badges are non-critical
      }
    }
    loadBadges()
    return () => { cancelled = true }
  }, [])

  const routes = [
    {
      href: "/admin",
      label: "Dashboard",
      icon: LayoutDashboard,
      active: pathname === "/admin",
    },
    {
      href: "/admin/users",
      label: "Users",
      icon: Users,
      active: pathname === "/admin/users" || pathname.startsWith("/admin/users/"),
    },
    {
      href: "/admin/accounts",
      label: "Accounts",
      icon: CreditCard,
      active: pathname === "/admin/accounts" || pathname.startsWith("/admin/accounts/"),
    },
    {
      href: "/admin/limits",
      label: "Limits",
      icon: Gauge,
      active: pathname === "/admin/limits",
    },
    {
      href: "/admin/transactions",
      label: "Transactions",
      icon: ArrowLeftRight,
      active: pathname === "/admin/transactions",
    },
    {
      href: "/admin/transfers",
      label: "Transfers",
      icon: Receipt,
      active: pathname === "/admin/transfers",
    },
    {
      href: "/admin/receipts",
      label: "Receipts",
      icon: Notebook,
      active: pathname === "/admin/receipts",
    },
    {
      href: "/admin/crypto",
      label: "Crypto",
      icon: Coins,
      active: pathname === "/admin/crypto" || pathname.startsWith("/admin/crypto/"),
    },
    {
      href: "/admin/cards",
      label: "Cards",
      icon: CreditCard,
      active: pathname === "/admin/cards",
    },
    {
      href: "/admin/loans",
      label: "Loans",
      icon: Landmark,
      active: pathname === "/admin/loans",
    },
    {
      href: "/admin/funding",
      label: "Funding",
      icon: PiggyBank,
      active: pathname === "/admin/funding",
    },
    {
      href: "/admin/kyc",
      label: "KYC",
      icon: ShieldCheck,
      active: pathname === "/admin/kyc",
    },
    {
      href: "/admin/support",
      label: "Support",
      icon: HeadphonesIcon,
      active: pathname === "/admin/support" || pathname.startsWith("/admin/support/"),
    },
    {
      href: "/admin/notifications",
      label: "Notifications",
      icon: Bell,
      active: pathname === "/admin/notifications",
    },
    {
      href: "/admin/settings",
      label: "Settings",
      icon: Settings,
      active: pathname === "/admin/settings",
    },
  ]

  return (
    <nav className="space-y-1">
      {routes.map((route) => {
        const badge = badges[route.href]
        return (
          <Link
            key={route.href}
            href={route.href}
            className={cn(
              "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-all hover:text-white",
              route.active
                ? "bg-gradient-to-r from-amber-600/20 to-amber-600/10 text-white"
                : "text-slate-400 hover:bg-slate-800/50",
            )}
          >
            <route.icon className={cn("h-4 w-4", route.active ? "text-amber-500" : "text-slate-400")} />
            <span className="flex-1">{route.label}</span>
            {badge !== undefined && badge > 0 && (
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-semibold px-1.5">
                {badge}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
