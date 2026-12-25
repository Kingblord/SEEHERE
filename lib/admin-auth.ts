import { safeGetDoc } from "./safe-doc"
import { doc } from "firebase/firestore"
import { db } from "./firebase"

/**
 * Checks if a user has admin privileges based on their Firestore document
 * @param userId The Firebase user ID to check
 * @returns Promise<boolean> True if the user is an admin, false otherwise
 */
export async function checkAdminStatus(userId: string): Promise<boolean> {
  try {
    // Get the user document from Firestore using safeGetDoc to avoid Timestamp crash
    const userSnapshot = await safeGetDoc(doc(db, "users", userId), "users")

    if (userSnapshot.exists()) {
      const userData = userSnapshot.data()
      // Check if the isAdmin field is true
      return userData?.isAdmin === true
    }

    return false
  } catch (error) {
    console.error("Error checking admin status:", error)
    return false
  }
}

/**
 * Middleware function to verify admin access
 * @param userId The Firebase user ID to check
 * @returns Promise<{isAdmin: boolean, error?: string}>
 */
export async function verifyAdminAccess(userId: string) {
  try {
    const isAdmin = await checkAdminStatus(userId)

    if (!isAdmin) {
      return {
        isAdmin: false,
        error: "Unauthorized: Admin access required",
      }
    }

    return {
      isAdmin: true,
    }
  } catch (error) {
    console.error("Admin verification error:", error)
    return {
      isAdmin: false,
      error: "Error verifying admin access",
    }
  }
}

/**
 * Client-side function to check if the current user has admin access
 * @returns boolean True if the user has admin access based on localStorage
 */
export function hasAdminAccess(): boolean {
  if (typeof window === "undefined") return false

  return localStorage.getItem("adminAuthenticated") === "true"
}
