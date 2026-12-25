import { db } from "@/lib/firebase"
import { doc, getDoc } from "firebase/firestore"

// Check if the user is an admin
export async function isUserAdmin(userId: string): Promise<boolean> {
  try {
    const userDoc = await getDoc(doc(db, "users", userId))
    if (userDoc.exists()) {
      const userData = userDoc.data()
      return userData?.isAdmin === true
    }
    return false
  } catch (error) {
    console.error("Error checking admin status:", error)
    return false
  }
}

// Format currency consistently
export function formatCurrency(amount: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency,
  }).format(amount || 0)
}

// Format date consistently
export function formatDate(date: Date | null): string {
  if (!date) return "N/A"

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

// Normalize a Firestore Timestamp (or Date) into a plain Date.
// The SDK path returns Timestamp objects; the REST fallback returns Date.
export function normalizeDate(value: unknown): Date | null {
  if (!value) return null
  if (value instanceof Date) return value
  if (typeof value === "object" && "toDate" in value && typeof (value as any).toDate === "function") {
    try {
      const d = (value as any).toDate()
      return d instanceof Date ? d : null
    } catch {
      return null
    }
  }
  return null
}
