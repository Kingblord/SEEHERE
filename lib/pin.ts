// CapitalBridge Bank - Transaction PIN
// The PIN authorises money movement and card requests. It is separate from the
// Firebase Auth login password (which is write-only and cannot be read back).

import { doc, getDoc, serverTimestamp, updateDoc } from "firebase/firestore"
import { db } from "@/lib/firebase"

export const PIN_MIN_LENGTH = 4
export const PIN_MAX_LENGTH = 6

export function sanitizePin(value: string): string {
  return String(value ?? "")
    .replace(/\D/g, "")
    .slice(0, PIN_MAX_LENGTH)
}

export function isValidPinFormat(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_MIN_LENGTH},${PIN_MAX_LENGTH}}$`).test(sanitizePin(pin))
}

/** Reads the stored PIN from a user document (admin + verification paths). */
export function readPin(userData: Record<string, unknown> | null | undefined): string {
  if (!userData) return ""
  const raw = userData.pin ?? userData.transactionPin ?? ""
  return typeof raw === "string" ? raw : ""
}

/**
 * A user only counts as "PIN ready" when a pin value actually exists.
 * Legacy onboarding wrote `hasTransactionPin: true` without persisting the pin,
 * so those users are correctly asked to set one.
 */
export function hasPin(userData: Record<string, unknown> | null | undefined): boolean {
  return isValidPinFormat(readPin(userData))
}

export async function setUserPin(userId: string, pin: string): Promise<void> {
  const clean = sanitizePin(pin)
  if (!isValidPinFormat(clean)) {
    throw new Error(`PIN must be ${PIN_MIN_LENGTH}-${PIN_MAX_LENGTH} digits`)
  }
  await updateDoc(doc(db, "users", userId), {
    pin: clean,
    hasTransactionPin: true,
    pinSetAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export async function getUserPin(userId: string): Promise<string> {
  try {
    const snapshot = await getDoc(doc(db, "users", userId))
    if (!snapshot.exists()) return ""
    return readPin(snapshot.data() as Record<string, unknown>)
  } catch (error) {
    console.error("Error reading PIN:", error)
    return ""
  }
}

export async function verifyUserPin(userId: string, pin: string): Promise<boolean> {
  const stored = await getUserPin(userId)
  if (!stored) return false
  return stored === sanitizePin(pin)
}

export async function changeUserPin(
  userId: string,
  currentPin: string,
  nextPin: string,
): Promise<{ ok: boolean; error?: string }> {
  const stored = await getUserPin(userId)
  if (!stored) return { ok: false, error: "No PIN is set on this account yet." }
  if (stored !== sanitizePin(currentPin)) return { ok: false, error: "Current PIN is incorrect." }
  if (!isValidPinFormat(nextPin)) {
    return { ok: false, error: `New PIN must be ${PIN_MIN_LENGTH}-${PIN_MAX_LENGTH} digits.` }
  }
  if (sanitizePin(currentPin) === sanitizePin(nextPin)) {
    return { ok: false, error: "New PIN must be different from the current PIN." }
  }
  await setUserPin(userId, nextPin)
  return { ok: true }
}
