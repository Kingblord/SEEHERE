"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { onAuthStateChanged, type User } from "firebase/auth"
import { doc, getDoc } from "firebase/firestore"
import { useRouter, usePathname } from "next/navigation"
import { auth, db } from "./firebase"

interface FirebaseContextType {
  user: User | null
  userData: any | null
  loading: boolean
}

const FirebaseContext = createContext<FirebaseContextType>({
  user: null,
  userData: null,
  loading: true,
})

export const useFirebase = () => useContext(FirebaseContext)

interface FirebaseProviderProps {
  children: ReactNode
}

export const FirebaseProvider = ({ children }: FirebaseProviderProps) => {
  const [user, setUser] = useState<User | null>(null)
  const [userData, setUserData] = useState<any | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser)

      if (currentUser) {
        try {
          const userDocRef = doc(db, "users", currentUser.uid)
          const userDoc = await getDoc(userDocRef)

          if (userDoc.exists()) {
            const userData = userDoc.data()
            setUserData(userData)

            // Check if account is disabled
            if (userData.isDisabled && !pathname.includes("/disabled-account")) {
              router.push("/disabled-account")
              return
            }

            // Redirect based on user role
            if (userData.isAdmin) {
              if (pathname === "/login" || pathname === "/") {
                router.push("/admin")
              }
            } else {
              if (pathname === "/login") {
                router.push("/dashboard")
              }
            }
          }
        } catch (error) {
          console.error("Error fetching user data:", error)
        }
      } else {
        setUserData(null)
        if (pathname.includes("/dashboard") || pathname.includes("/admin") || pathname === "/disabled-account") {
          router.push("/login")
        }
      }

      setLoading(false)
    })

    return () => unsubscribe()
  }, [pathname, router])

  return <FirebaseContext.Provider value={{ user, userData, loading }}>{children}</FirebaseContext.Provider>
}
