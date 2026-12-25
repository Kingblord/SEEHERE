"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { doc, getDoc } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { getCurrentUser } from "@/lib/auth-utils"

export const DEFAULT_CURRENCY = "EUR"

const currencySymbols: Record<string, string> = {
  EUR: "€",
  USD: "$",
  GBP: "£",
  CHF: "CHF",
  CAD: "CA$",
  AUD: "A$",
  JPY: "¥",
  CNY: "¥",
}

export function formatCompactCurrency(amount: number, currency = DEFAULT_CURRENCY) {
  const value = Number(amount) || 0
  const absolute = Math.abs(value)
  const divisor = absolute >= 1_000_000 ? 1_000_000 : absolute >= 1_000 ? 1_000 : 1
  const suffix = divisor === 1_000_000 ? "M" : divisor === 1_000 ? "k" : ""
  const compact = value / divisor
  const decimals = suffix ? (compact >= 100 || Number.isInteger(compact) ? 0 : 3) : 2
  const formatted = new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(compact)
  return `${currencySymbols[currency] || currency} ${formatted}${suffix}`
}

interface PreferencesContextValue {
  currency: string
  refreshPreferences: () => Promise<void>
}

const PreferencesContext = createContext<PreferencesContextValue>({ currency: DEFAULT_CURRENCY, refreshPreferences: async () => {} })

export function UserPreferencesProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY)

  const refreshPreferences = async () => {
    const user = getCurrentUser()
    if (!user) return
    const snapshot = await getDoc(doc(db, "users", user.uid))
    setCurrency(snapshot.data()?.settings?.currency || DEFAULT_CURRENCY)
  }

  useEffect(() => {
    refreshPreferences().catch((error) => console.error("[v0] Failed to load user preferences:", error))
    const handleChange = () => refreshPreferences().catch((error) => console.error("[v0] Failed to refresh currency:", error))
    window.addEventListener("user-settings-updated", handleChange)
    return () => window.removeEventListener("user-settings-updated", handleChange)
  }, [])

  return <PreferencesContext.Provider value={{ currency, refreshPreferences }}>{children}</PreferencesContext.Provider>
}

export function useUserPreferences() {
  return useContext(PreferencesContext)
}
