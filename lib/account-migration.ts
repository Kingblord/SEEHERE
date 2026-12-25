// CapitalBridge Bank - Account number normalisation
// Legacy registrations produced 8-digit account numbers while every lookup path
// validates for 10 digits, making those accounts impossible to receive money.
// This module upgrades them in place.

import { collection, doc, getDocs, query, serverTimestamp, updateDoc, where } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { generateAccountNumber, isTenDigitAccountNumber } from "@/lib/account-utils"

export interface AccountNumberMigrationResult {
  scanned: number
  updated: number
  failed: number
  changes: Array<{ accountId: string; from: string; to: string }>
}

const EMPTY_RESULT: AccountNumberMigrationResult = {
  scanned: 0,
  updated: 0,
  failed: 0,
  changes: [],
}

/**
 * Converts a legacy account number to the 10-digit standard.
 * Returns null when the value is already valid (nothing to do).
 */
export function toTenDigitAccountNumber(value: string): string | null {
  const digits = String(value ?? "").replace(/\D/g, "")
  if (!digits) return null
  if (digits.length === 10) return null
  if (digits.length < 10) return digits.padStart(10, "0")
  return digits.slice(-10)
}

function readAccountNumber(data: Record<string, unknown> | undefined): string {
  const raw = data?.accountNumber
  return typeof raw === "string" ? raw.trim() : ""
}

async function loadTakenNumbers(): Promise<Set<string>> {
  const taken = new Set<string>()
  const snapshot = await getDocs(collection(db, "accounts"))
  snapshot.forEach((entry) => {
    const number = readAccountNumber(entry.data() as Record<string, unknown>)
      if (isTenDigitAccountNumber(number)) taken.add(number)
  })
  return taken
}

function allocateUniqueNumber(preferred: string | null, taken: Set<string>): string {
  if (preferred && isTenDigitAccountNumber(preferred) && !taken.has(preferred)) {
    taken.add(preferred)
    return preferred
  }
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = generateAccountNumber()
    if (!taken.has(candidate)) {
      taken.add(candidate)
      return candidate
    }
  }
  throw new Error("Unable to allocate a unique account number")
}

async function upgradeAccounts(
  entries: Array<{ id: string; accountNumber: string }>,
  taken: Set<string>,
): Promise<AccountNumberMigrationResult> {
  const result: AccountNumberMigrationResult = { ...EMPTY_RESULT, scanned: entries.length, changes: [] }

  for (const entry of entries) {
    try {
      const next = allocateUniqueNumber(toTenDigitAccountNumber(entry.accountNumber), taken)
      await updateDoc(doc(db, "accounts", entry.id), {
        accountNumber: next,
        updatedAt: serverTimestamp(),
      })
      result.updated += 1
      result.changes.push({ accountId: entry.id, from: entry.accountNumber, to: next })
    } catch (error) {
      console.error("Failed to upgrade account number", entry.id, error)
      result.failed += 1
    }
  }

  return result
}

/** Admin maintenance: repairs every legacy account number in the bank. */
export async function migrateAllAccountNumbers(): Promise<AccountNumberMigrationResult> {
  const snapshot = await getDocs(collection(db, "accounts"))
  const taken = new Set<string>()
  const legacy: Array<{ id: string; accountNumber: string }> = []

  snapshot.forEach((entry) => {
    const number = readAccountNumber(entry.data() as Record<string, unknown>)
      if (isTenDigitAccountNumber(number)) taken.add(number)
    else legacy.push({ id: entry.id, accountNumber: number })
  })

  return upgradeAccounts(legacy, taken)
}

/** Self-heal: repairs the signed-in user's own accounts. */
export async function migrateUserAccountNumbers(userId: string): Promise<AccountNumberMigrationResult> {
  const snapshot = await getDocs(query(collection(db, "accounts"), where("userId", "==", userId)))
  const legacy: Array<{ id: string; accountNumber: string }> = []

  snapshot.forEach((entry) => {
    const number = readAccountNumber(entry.data() as Record<string, unknown>)
    if (!isTenDigitAccountNumber(number)) legacy.push({ id: entry.id, accountNumber: number })
  })

  if (legacy.length === 0) return EMPTY_RESULT

  const taken = await loadTakenNumbers()
  return upgradeAccounts(legacy, taken)
}

/** Silent, non-blocking self-heal used from the dashboard shell. */
export async function ensureAccountNumbers(userId: string): Promise<void> {
  try {
    await migrateUserAccountNumbers(userId)
  } catch (error) {
    console.error("Account number self-heal skipped:", error)
  }
}
