"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import {
  AppDropdown,
  AppDropdownItem,
  AppDropdownLabel,
  AppDropdownSeparator,
  AppSheet,
} from "@/components/ui/app-shell"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { DashboardNav } from "@/components/dashboard-nav"
import { NotificationsDropdown } from "@/components/notifications-dropdown"
import { Menu, Sun, Moon } from "lucide-react"
import { getCurrentUser, signOut } from "@/lib/auth-utils"
import { getUserData } from "@/lib/firestore-helpers"

interface UserData {
  firstName: string
  lastName: string
  email: string
  photoURL?: string
}

export function DashboardHeader() {
  const router = useRouter()
  const [userData, setUserData] = useState<UserData | null>(null)

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const user = getCurrentUser()
        if (!user) return

        // Check if we have user data in localStorage
        const storedUserData = localStorage.getItem("userData")
        if (storedUserData) {
          setUserData(JSON.parse(storedUserData))
          return
        }

        // If not, fetch from Firestore
        const userDoc = await getUserData(user.uid)
        if (userDoc) {
          const data = {
            firstName: userDoc.firstName || "",
            lastName: userDoc.lastName || "",
            email: userDoc.email || user.email,
            photoURL: userDoc.photoURL || user.photoURL,
          }
          setUserData(data)

          // Store in localStorage for future use
          localStorage.setItem("userData", JSON.stringify(data))
        }
      } catch (error) {
        console.error("Error fetching user data:", error)
      }
    }

    fetchUserData()
  }, [])

  const handleSignOut = async () => {
    try {
      await signOut()
      router.push("/login")
    } catch (error) {
      console.error("Error signing out:", error)
    }
  }

  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [navOpen, setNavOpen] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const userInitials = userData ? `${userData.firstName.charAt(0)}${userData.lastName.charAt(0)}` : "U"

  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="container flex h-14 items-center">
        <div className="md:hidden">
          <Button variant="ghost" size="icon" className="mr-2" onClick={() => setNavOpen(true)}>
            <Menu className="h-5 w-5" />
            <span className="sr-only">Toggle menu</span>
          </Button>
          <AppSheet open={navOpen} onOpenChange={setNavOpen} side="left" bodyClassName="p-0">
            <div className="px-7">
              <Link href="/dashboard" className="flex items-center">
                <span className="font-bold">CapitalBridge Bank</span>
              </Link>
            </div>
            <DashboardNav />
          </AppSheet>
        </div>
        <div className="flex items-center gap-2 md:hidden">
          <Link href="/dashboard" className="flex items-center">
            <span className="font-bold">CapitalBridge Bank</span>
          </Link>
        </div>
        <div className="hidden md:flex md:items-center md:gap-2">
          <Link href="/dashboard" className="flex items-center">
            <span className="font-bold">CapitalBridge Bank</span>
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-end gap-2">
          {mounted && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="rounded-full"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
          )}
          <NotificationsDropdown />
          <AppDropdown
            align="end"
            trigger={
              <Button variant="ghost" size="icon" className="rounded-full">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={userData?.photoURL || ""} alt={userData?.firstName || "User"} />
                  <AvatarFallback>{userInitials}</AvatarFallback>
                </Avatar>
              </Button>
            }
          >
            <AppDropdownLabel>{userData ? `${userData.firstName} ${userData.lastName}` : "User"}</AppDropdownLabel>
            <AppDropdownSeparator />
            <AppDropdownItem>
              <Link href="/dashboard/profile" className="w-full">
                Profile
              </Link>
            </AppDropdownItem>
            <AppDropdownItem>
              <Link href="/dashboard/settings" className="w-full">
                Settings
              </Link>
            </AppDropdownItem>
            <AppDropdownSeparator />
            <AppDropdownItem onSelect={handleSignOut}>Sign Out</AppDropdownItem>
          </AppDropdown>
        </div>
      </div>
    </header>
  )
}
