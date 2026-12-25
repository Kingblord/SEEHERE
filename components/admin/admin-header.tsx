"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { useRouter, usePathname } from "next/navigation"
import { useTheme } from "next-themes"
import { User, LogOut, Menu, Shield, Sun, Moon, LayoutDashboard, Users, CreditCard, ArrowLeftRight, Receipt, Coins, ShieldCheck, HeadphonesIcon, Bell, Settings, PiggyBank, Notebook, Landmark, Gauge } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AppDropdown, AppDropdownItem, AppDropdownSeparator, AppSheet } from "@/components/ui/app-shell"
import { AdminNav } from "@/components/admin/admin-nav"
import { getCurrentUser, signOut as appSignOut } from "@/lib/auth-utils"
import { cn } from "@/lib/utils"

function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) return null

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      className="rounded-full text-white hover:bg-slate-800"
      aria-label="Toggle theme"
    >
      {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </Button>
  )
}

export function AdminHeader() {
  const [userName, setUserName] = useState("Administrator")
  const [navOpen, setNavOpen] = useState(false)
    const [badges, setBadges] = useState<Record<string, number>>({})
    const router = useRouter()
    const pathname = usePathname()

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
          // Silently fail
        }
      }
      loadBadges()
      return () => { cancelled = true }
    }, [])

  const handleSignOut = async () => {
    try {
      // Remove admin authentication
      localStorage.removeItem("adminAuthenticated")

      // Sign out from Firebase (and clear the hardcoded user session)
      if (getCurrentUser()) {
        await appSignOut()
      }

      router.push("/login")
    } catch (error) {
      console.error("Error signing out:", error)
    }
  }

  const navLinks = [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
        { href: "/admin/users", label: "Users", icon: Users },
        { href: "/admin/accounts", label: "Accounts", icon: CreditCard },
          { href: "/admin/limits", label: "Limits", icon: Gauge },
          { href: "/admin/transactions", label: "Transactions", icon: ArrowLeftRight },
          { href: "/admin/transfers", label: "Transfers", icon: Receipt },
          { href: "/admin/receipts", label: "Receipts", icon: Notebook },
          { href: "/admin/crypto", label: "Crypto", icon: Coins },
          { href: "/admin/cards", label: "Cards", icon: CreditCard },
          { href: "/admin/loans", label: "Loans", icon: Landmark },
          { href: "/admin/funding", label: "Funding", icon: PiggyBank },
          { href: "/admin/kyc", label: "KYC", icon: ShieldCheck },
          { href: "/admin/support", label: "Support", icon: HeadphonesIcon },
          { href: "/admin/notifications", label: "Notifications", icon: Bell },
          { href: "/admin/settings", label: "Settings", icon: Settings },
        ]

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin"
    return pathname.startsWith(href)
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-700/50 bg-slate-900/95 backdrop-blur supports-[backdrop-filter]:bg-slate-900/60">
      <div className="container flex h-16 items-center">
        <div className="md:hidden">
          <Button
            variant="ghost"
            size="icon"
            className="mr-2 text-white hover:bg-slate-800"
            onClick={() => setNavOpen(true)}
          >
            <Menu className="h-5 w-5" />
            <span className="sr-only">Toggle menu</span>
          </Button>
          <AppSheet
            open={navOpen}
            onOpenChange={setNavOpen}
            side="left"
            className="w-[240px] border-slate-700 bg-slate-900 sm:w-[300px] sm:max-w-[300px]"
            bodyClassName="p-4"
          >
            <Link href="/admin" className="flex items-center space-x-2 mb-8">
              <div className="w-10 h-10 bg-gradient-to-r from-amber-500 to-yellow-500 flex items-center justify-center p-2 rounded-lg">
                <Image
                  src="/images/capitalbridgelogo.png"
                  alt="CapitalBridge Bank Logo"
                  width={32}
                  height={32}
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <span className="font-bold text-xl text-white">CapitalBridge Bank</span>
                <p className="text-xs text-amber-400">Admin Panel</p>
              </div>
            </Link>
            <AdminNav />
          </AppSheet>
        </div>
        <Link href="/admin" className="flex items-center space-x-2 md:mr-4 shrink-0">
          <div className="w-8 h-8 bg-gradient-to-r from-amber-500 to-yellow-500 flex items-center justify-center p-1.5 rounded-lg">
            <Image
              src="/images/capitalbridgelogo.png"
              alt="CapitalBridge Bank Logo"
              width={24}
              height={24}
              className="w-full h-full object-contain"
            />
          </div>
          <div className="hidden md:block">
            <span className="font-bold text-xl text-white">CapitalBridge Bank</span>
            <span className="ml-2 rounded-md bg-gradient-to-r from-amber-500 to-yellow-500 px-2 py-0.5 text-xs font-medium text-black">
              Admin
            </span>
          </div>
        </Link>
        {/* Desktop navigation links */}
        <nav className="hidden md:flex items-center space-x-1 ml-4 overflow-x-auto">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "inline-flex items-center px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap",
                isActive(link.href)
                  ? "bg-amber-500/20 text-amber-400"
                  : "text-slate-300 hover:text-white hover:bg-slate-800"
              )}
            >
              <link.icon className="h-4 w-4 mr-1.5 shrink-0" />
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex-1" />
        <div className="flex items-center space-x-2">
          <ThemeToggle />
          <Button
            variant="outline"
            size="sm"
            asChild
            className="hidden md:flex border-slate-600 text-white hover:bg-slate-800"
          >
            <Link href="/dashboard">
              <Shield className="mr-2 h-4 w-4" />
              Exit Admin
            </Link>
          </Button>
          <AppDropdown
            align="end"
            contentClassName="border-slate-700 bg-slate-900 text-white"
            trigger={
              <Button
                variant="ghost"
                className="relative h-9 w-9 rounded-full md:h-8 md:w-8 text-white hover:bg-slate-800"
              >
                <User className="h-5 w-5" />
                <span className="sr-only">User menu</span>
              </Button>
            }
          >
            <div className="flex items-center justify-start gap-2 p-2">
              <div className="flex flex-col space-y-1 leading-none">
                <p className="font-medium text-white">Administrator</p>
                <p className="text-sm text-slate-400">admin@capitalbridge.com</p>
                <p className="text-xs text-amber-400">Bank Admin Panel</p>
              </div>
            </div>
            <AppDropdownSeparator className="bg-slate-700" />
            <AppDropdownItem className="text-white hover:bg-slate-800">
              <Link href="/dashboard" className="w-full">
                Exit Admin Mode
              </Link>
            </AppDropdownItem>
            <AppDropdownSeparator className="bg-slate-700" />
            <AppDropdownItem
              onSelect={handleSignOut}
              icon={<LogOut className="h-4 w-4" />}
              className="text-red-400 hover:bg-slate-800"
            >
              Log out
            </AppDropdownItem>
          </AppDropdown>
        </div>
      </div>
    </header>
  )
}
