import { db } from "@/lib/firebase"
import {
  addDoc,
  collection,
  doc,
  getDoc,
  increment,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  getDocs,
} from "firebase/firestore"

export const SETTINGS_COLLECTION = "settings"
export const ADMIN_SETTINGS_DOC = "adminSettings"

export type ActionFeeKey =
  | "funding"
  | "debit"
  | "transfer"
  | "cardIssuance"
  | "loanApproval"
  | "kycApproval"
  | "accountUpgrade"
  | "feeExchange"

export interface ActionFee {
  enabled: boolean
  amount: number
  currency: string
  chargeInCrypto: boolean
  cryptoToken: string
}

export type ActionFeeMap = Record<ActionFeeKey, ActionFee>

export interface ActionFeeMeta {
  key: ActionFeeKey
  label: string
  description: string
  enforced?: boolean
}

export const ACTION_FEE_CATALOG: ActionFeeMeta[] = [
  {
    key: "funding",
    label: "Fund a user account",
    description: "Applied when an admin credits a user account from the funding desk.",
    enforced: true,
  },
  {
    key: "debit",
    label: "Debit / withdraw from account",
    description: "Applied when an admin removes funds from a user account.",
      enforced: true,
  },
  {
    key: "transfer",
    label: "Internal transfer",
    description: "Applied to transfers between CapitalBridge accounts.",
      enforced: true,
  },
  {
    key: "cardIssuance",
    label: "Card issuance",
    description: "Applied when an admin approves a new physical or virtual card.",
    enforced: true,
  },
  {
    key: "loanApproval",
    label: "Loan approval",
    description: "Applied when an admin approves and disburses a loan.",
    enforced: true,
  },
  {
    key: "kycApproval",
    label: "KYC verification",
    description: "Applied when an admin approves a customer verification file.",
    enforced: true,
  },
  {
    key: "accountUpgrade",
    label: "Account upgrade",
      description: "Applied when an admin changes a customer's account tier.",
    enforced: false,
  },
    {
      key: "feeExchange",
      label: "Crypto exchange",
      description: "Applied to crypto-to-crypto trades and crypto-to-bank conversions. Paid only in ETH or BNB.",
      enforced: true,
    },
  ]

  export const CRYPTO_TOKENS = ["ETH", "BNB"] as const

  const blankFee = (): ActionFee => ({
    enabled: false,
    amount: 0,
    currency: "USD",
    chargeInCrypto: true,
    cryptoToken: "ETH",
  })

export const DEFAULT_ACTION_FEES: ActionFeeMap = ACTION_FEE_CATALOG.reduce((acc, item) => {
  acc[item.key] = blankFee()
  return acc
}, {} as ActionFeeMap)

function toNumber(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function toBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback
}

function toText(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback
}

function mergeFee(raw: unknown, fallback: ActionFee): ActionFee {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>
  return {
    enabled: toBoolean(source.enabled, fallback.enabled),
    amount: Math.max(0, toNumber(source.amount, fallback.amount)),
    currency: toText(source.currency, fallback.currency),
    chargeInCrypto: toBoolean(source.chargeInCrypto, fallback.chargeInCrypto),
    cryptoToken: toText(source.cryptoToken, fallback.cryptoToken).toUpperCase(),
  }
}

/** Deep-merges a stored fee document over the defaults so partial docs never render blanks. */
export function mergeActionFees(raw: unknown): ActionFeeMap {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>
  const result = { ...DEFAULT_ACTION_FEES }
  for (const meta of ACTION_FEE_CATALOG) {
    result[meta.key] = mergeFee(source[meta.key], DEFAULT_ACTION_FEES[meta.key])
  }
  return result
}

export function cloneActionFees(fees: ActionFeeMap): ActionFeeMap {
  return mergeActionFees(fees)
}

/** Returns the fee only when it is actually chargeable. */
export function getActionFee(fees: ActionFeeMap, key: ActionFeeKey): ActionFee | null {
  const fee = fees?.[key]
  if (!fee || !fee.enabled || !Number.isFinite(fee.amount) || fee.amount <= 0) return null
  return fee
}

export function formatFeeAmount(fee: ActionFee): string {
  if (fee.chargeInCrypto) {
    return `${fee.amount} ${fee.cryptoToken}`
  }
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: fee.currency || "USD",
      maximumFractionDigits: 2,
    }).format(fee.amount)
  } catch {
    return `${fee.currency || "USD"} ${fee.amount.toFixed(2)}`
  }
}

export async function loadActionFees(): Promise<ActionFeeMap> {
  try {
    const snap = await getDoc(doc(db, SETTINGS_COLLECTION, ADMIN_SETTINGS_DOC))
    if (!snap.exists()) return mergeActionFees(null)
    const data = snap.data() as Record<string, unknown>
    return mergeActionFees(data.actionFees)
  } catch (error) {
    console.error("Error loading action fees:", error)
    return mergeActionFees(null)
  }
}

export async function saveActionFees(fees: ActionFeeMap): Promise<boolean> {
  try {
    await setDoc(
      doc(db, SETTINGS_COLLECTION, ADMIN_SETTINGS_DOC),
      { actionFees: fees, updatedAt: serverTimestamp() },
      { merge: true },
    )
    return true
  } catch (error) {
    console.error("Error saving action fees:", error)
    return false
  }
}

export interface FeeChargeResult {
  charged: boolean
  amount: number
  currency: string
  error?: string
}

async function writeFeeTransaction(userId: string, payload: Record<string, unknown>) {
  try {
    await addDoc(collection(db, "transactions"), {
      userId,
      type: "fee",
      status: "completed",
      createdAt: serverTimestamp(),
      ...payload,
    })
  } catch (error) {
    console.error("Error recording fee transaction:", error)
  }
}

async function resolveAccountId(userId: string, preferredAccountId?: string): Promise<string | null> {
  if (preferredAccountId) return preferredAccountId
  try {
    const snap = await getDocs(query(collection(db, "accounts"), where("userId", "==", userId)))
    if (snap.empty) return null
    let bestId: string | null = null
    let bestBalance = -Infinity
    snap.forEach((entry) => {
      const data = entry.data() as Record<string, unknown>
      const balance = toNumber(data.balance, 0)
      if (balance > bestBalance) {
        bestBalance = balance
        bestId = entry.id
      }
    })
    return bestId
  } catch (error) {
    console.error("Error resolving account for fee:", error)
    return null
  }
}

/** Deducts the fee from a fiat account balance. Used for actions that do not credit the account. */
export async function chargeFeeFromBalance(opts: {
  userId: string
  fee: ActionFee
  accountId?: string
  description: string
}): Promise<FeeChargeResult> {
  const { userId, fee, accountId, description } = opts
  if (fee.chargeInCrypto) {
    return chargeFeeFromCrypto({ userId, fee, description })
  }
  const resolvedId = await resolveAccountId(userId, accountId)
  if (!resolvedId) {
    return { charged: false, amount: fee.amount, currency: fee.currency, error: "No account found to charge the fee." }
  }
  try {
    const accountRef = doc(db, "accounts", resolvedId)
    const snap = await getDoc(accountRef)
    const balance = snap.exists() ? toNumber((snap.data() as Record<string, unknown>).balance, 0) : 0
    if (balance < fee.amount) {
      return {
        charged: false,
        amount: fee.amount,
        currency: fee.currency,
        error: `Insufficient balance to cover the ${formatFeeAmount(fee)} fee.`,
      }
    }
    await updateDoc(accountRef, { balance: increment(-fee.amount) })
    await writeFeeTransaction(userId, {
      accountId: resolvedId,
      amount: -fee.amount,
      feeAmount: fee.amount,
      feeCurrency: fee.currency,
      description,
    })
    return { charged: true, amount: fee.amount, currency: fee.currency }
  } catch (error) {
    console.error("Error charging fee from balance:", error)
    return { charged: false, amount: fee.amount, currency: fee.currency, error: "Failed to charge the fee." }
  }
}

/** Deducts the fee from the customer's crypto wallet in the configured token. */
export async function chargeFeeFromCrypto(opts: {
  userId: string
  fee: ActionFee
  description: string
}): Promise<FeeChargeResult> {
  const { userId, fee, description } = opts
    const token = (fee.cryptoToken || "ETH").toLowerCase()
  try {
    const walletRef = doc(db, "cryptoWallets", userId)
    const snap = await getDoc(walletRef)
    if (!snap.exists()) {
      return {
        charged: false,
        amount: fee.amount,
        currency: fee.cryptoToken,
        error: `Customer has no crypto wallet to charge ${formatFeeAmount(fee)}.`,
      }
    }
    const data = snap.data() as Record<string, unknown>
    const bucket = (data[token] && typeof data[token] === "object" ? data[token] : {}) as Record<string, unknown>
    const balance = toNumber(bucket.balance, 0)
    if (balance < fee.amount) {
      return {
        charged: false,
        amount: fee.amount,
        currency: fee.cryptoToken,
        error: `Insufficient ${fee.cryptoToken} balance to cover the ${formatFeeAmount(fee)} fee.`,
      }
    }
    await updateDoc(walletRef, { [`${token}.balance`]: increment(-fee.amount) })
    try {
      await addDoc(collection(db, "cryptoTransactions"), {
        userId,
        type: "fee",
        token: fee.cryptoToken,
        amount: fee.amount,
        date: serverTimestamp(),
        status: "completed",
        description,
      })
    } catch (error) {
      console.error("Error recording crypto fee transaction:", error)
    }
    return { charged: true, amount: fee.amount, currency: fee.cryptoToken }
  } catch (error) {
    console.error("Error charging crypto fee:", error)
    return { charged: false, amount: fee.amount, currency: fee.cryptoToken, error: "Failed to charge the crypto fee." }
  }
}

/**
 * Splits an incoming credit into the net amount the customer receives and the fee withheld.
 * Crypto fees are charged from the wallet separately, so the full credit is passed through.
 */
export async function applyIncomingFee(opts: {
  userId: string
  amount: number
  fee: ActionFee | null
  description: string
}): Promise<{ netAmount: number; feeAmount: number; feeNote: string; error?: string }> {
  const { userId, amount, fee, description } = opts
  if (!fee) {
    return { netAmount: amount, feeAmount: 0, feeNote: "" }
  }
  if (fee.chargeInCrypto) {
    const result = await chargeFeeFromCrypto({ userId, fee, description })
    if (result.error) return { netAmount: amount, feeAmount: 0, feeNote: "", error: result.error }
    return { netAmount: amount, feeAmount: fee.amount, feeNote: ` (${formatFeeAmount(fee)} fee charged in crypto)` }
  }
  const netAmount = Math.max(0, amount - fee.amount)
  return { netAmount, feeAmount: fee.amount, feeNote: ` after a ${formatFeeAmount(fee)} fee` }
}
