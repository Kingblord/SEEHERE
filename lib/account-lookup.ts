// CapitalBridge Bank - Account Lookup System
// Allows users to find other users' accounts by account number for transfers

import { db } from "./firebase"
import { collection, query, where, getDocs, doc, getDoc } from "firebase/firestore"
import { maskHolderName, isTenDigitAccountNumber } from "./account-utils"
import { getUserDisplayName } from "./user-utils"
import { toTenDigitAccountNumber } from "./account-migration"

export interface AccountLookupResult {
  found: boolean
  accountId?: string
  accountNumber?: string
  accountType?: string
  holderName?: string
  maskedHolderName?: string
  userId?: string
  currency?: string
}

/**
 * Look up an account by its account number
 * Returns found: false if not found, or the account details if found
 */
export async function lookupAccountByNumber(
  accountNumber: string
): Promise<AccountLookupResult> {
  try {
    // Normalise legacy 8/9-digit numbers to the 10-digit standard so lookup
        // matches both upgraded (10-digit) and not-yet-migrated (8-digit) accounts.
        const rawDigits = accountNumber.replace(/\D/g, "")
        const normalized = toTenDigitAccountNumber(rawDigits) ?? rawDigits
        const lookupNumbers =
          normalized === rawDigits ? [normalized] : [normalized, rawDigits]

    const q = query(
      collection(db, "accounts"),
      where("accountNumber", "in", lookupNumbers),
      where("isActive", "==", true)
    )
    const snapshot = await getDocs(q)

    if (snapshot.empty) {
      return { found: false }
    }

    const accountDoc = snapshot.docs[0]
    const data = accountDoc.data()

    // Get the user's name
    const userDoc = await getDoc(doc(db, "users", data.userId))
    let holderName = "Unknown User"
    if (userDoc.exists()) {
      holderName = getUserDisplayName(userDoc.data(), "Unknown User")
    }

    return {
      found: true,
      accountId: accountDoc.id,
          accountNumber: isTenDigitAccountNumber(data.accountNumber)
            ? data.accountNumber
            : (toTenDigitAccountNumber(data.accountNumber) ?? data.accountNumber),
          accountType: data.accountType || "checking",
          holderName,
          maskedHolderName: maskHolderName(holderName),
          userId: data.userId,
          currency: data.currency || "USD",
        }
  } catch (error) {
    console.error("Error looking up account:", error)
    return { found: false }
  }
}

/**
 * Look up multiple accounts for bulk operations
 */
export async function lookupAccountsByUserId(
  userId: string
): Promise<AccountLookupResult[]> {
  try {
    const q = query(
      collection(db, "accounts"),
      where("userId", "==", userId),
      where("isActive", "==", true)
    )
    const snapshot = await getDocs(q)
    const results: AccountLookupResult[] = []

    const userDoc = await getDoc(doc(db, "users", userId))
    let holderName = "Unknown User"
    if (userDoc.exists()) {
      holderName = getUserDisplayName(userDoc.data(), "Unknown User")
    }

    snapshot.forEach((accountDoc) => {
      const data = accountDoc.data()
      results.push({
        found: true,
        accountId: accountDoc.id,
        accountNumber: data.accountNumber,
        accountType: data.accountType || "checking",
        holderName,
        maskedHolderName: maskHolderName(holderName),
        userId: data.userId,
        currency: data.currency || "USD",
      })
    })

    return results
  } catch (error) {
    console.error("Error looking up user accounts:", error)
    return []
  }
}

/**
 * Verify that an account belongs to a specific user
 */
export async function verifyAccountOwnership(
  accountId: string,
  userId: string
): Promise<boolean> {
  try {
    const accountDoc = await getDoc(doc(db, "accounts", accountId))
    if (!accountDoc.exists()) return false
    return accountDoc.data().userId === userId
  } catch (error) {
    console.error("Error verifying account ownership:", error)
    return false
  }
}