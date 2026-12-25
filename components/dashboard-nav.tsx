"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  CreditCard,
  ArrowLeftRight,
  Settings,
  HelpCircle,
  FileText,
  Wallet,
  User,
  Receipt,
  Users,
  Landmark,
  ShieldCheck,
} from "lucide-react"

const navItems = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    description: "Overview & Analytics",
  },
  {
    title: "Accounts",
    href: "/dashboard/accounts",
    icon: CreditCard,
    description: "Manage Accounts",
  },
  {
    title: "Transfers",
    href: "/dashboard/transfers",
    icon: ArrowLeftRight,
    description: "Send Money",
  },
  {
    title: "Transactions",
    href: "/dashboard/transactions",
    icon: FileText,
    description: "Transaction History",
  },
  {
    title: "Cards",
    href: "/dashboard/cards",
    icon: CreditCard,
    description: "Debit & Credit Cards",
  },
  {
    title: "Pay Bills",
    href: "/dashboard/bills",
    icon: Receipt,
    description: "Bill Payments",
  },
  {
    title: "Beneficiaries",
    href: "/dashboard/beneficiaries",
    icon: Users,
    description: "Transfer Recipients",
  },
  {
    title: "Loans",
    href: "/dashboard/loans",
    icon: Landmark,
    description: "Borrowing",
  },
  {
    title: "Crypto",
    href: "/dashboard/crypto",
    icon: Wallet,
    description: "Digital Assets",
  },
  {
    title: "Statements",
    href: "/dashboard/statements",
    icon: FileText,
    description: "Account Statements",
  },
  {
    title: "Profile",
    href: "/dashboard/profile",
    icon: User,
    description: "Personal Information",
  },
  {
    title: "Verification",
    href: "/dashboard/verification",
    icon: ShieldCheck,
    description: "Identity & KYC",
  },
  {
    title: "Settings",
    href: "/dashboard/settings",
    icon: Settings,
    description: "Preferences",
  },
  {
    title: "Support",
    href: "/dashboard/support",
    icon: HelpCircle,
    description: "Help & Support",
  },
]

export function DashboardNav() {
  const pathname = usePathname()

  return (
    <nav className="w-full space-y-2">
      <div className="px-3 py-2">
        <h2 className="mb-4 px-4 text-lg font-bold tracking-tight bg-gradient-to-r from-slate-800 to-slate-600 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
          Navigation
        </h2>
        <div className="space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href))

            return (
              <Link key={item.href} href={item.href} className={cn("nav-item group", isActive && "active")}>
                <div className="flex items-center gap-3 flex-1">
                  <div
                    className={cn(
                      "p-2 rounded-lg transition-all duration-300",
                      isActive
                        ? "bg-gradient-to-br from-amber-400 to-yellow-500 text-black shadow-lg"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 group-hover:bg-amber-100 dark:group-hover:bg-amber-900/20 group-hover:text-amber-600 dark:group-hover:text-amber-400",
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      className={cn(
                        "text-sm font-semibold transition-colors",
                        isActive
                          ? "text-amber-700 dark:text-amber-400"
                          : "text-slate-700 dark:text-slate-300 group-hover:text-amber-600 dark:group-hover:text-amber-400",
                      )}
                    >
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-500 truncate">{item.description}</p>
                  </div>
                </div>
                {isActive && (
                  <div className="w-2 h-2 bg-gradient-to-br from-amber-400 to-yellow-500 rounded-full animate-pulse-glow"></div>
                )}
              </Link>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
