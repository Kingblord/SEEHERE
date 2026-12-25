import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore"
import { db } from "@/lib/firebase"

export interface AccountTier {
  id: string
  name: string
  description: string
  maxTransferLimit: number
  dailyTransferLimit: number
  monthlyTransferLimit: number
}

export interface AccountTierMap {
  [id: string]: AccountTier
}

export interface UserLimitOverrides {
  maxTransferLimit?: number
  dailyTransferLimit?: number
  monthlyTransferLimit?: number
}

export const DEFAULT_TIERS: AccountTierMap = {
  standard: {
    id: "standard",
    name: "Standard",
    description: "Everyday personal account",
    maxTransferLimit: 10000,
    dailyTransferLimit: 25000,
    monthlyTransferLimit: 100000,
  },
  business: {
    id: "business",
    name: "Business",
    description: "Business account with higher limits",
    maxTransferLimit: 50000,
    dailyTransferLimit: 150000,
    monthlyTransferLimit: 750000,
  },
  premium: {
    id: "premium",
    name: "Premium",
    description: "Premium account with the highest limits",
    maxTransferLimit: 250000,
    dailyTransferLimit: 500000,
    monthlyTransferLimit: 2500000,
  },
}

export const DEFAULT_TIER_ORDER = ["standard", "business", "premium"] as const

const TIERS_DOC_ID = "accountTiers"

function toNum(value: unknown, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

export function cloneTiers(tiers: AccountTierMap): AccountTierMap {
  const next: AccountTierMap = {}
  for (const id of DEFAULT_TIER_ORDER) {
    const t = tiers[id] ?? DEFAULT_TIERS[id]
    if (!t) continue
    next[id] = { ...DEFAULT_TIERS[id], ...t, id }
  }
  return next
}

export async function loadAccountTiers(): Promise<AccountTierMap> {
  try {
    const snap = await getDoc(doc(db, "settings", TIERS_DOC_ID))
    if (!snap.exists()) return cloneTiers(DEFAULT_TIERS)
    const data = snap.data()
    const stored = (data.tiers ?? data) as Partial<Record<string, Partial<AccountTier>>>
    const tiers = cloneTiers(DEFAULT_TIERS)
    for (const id of DEFAULT_TIER_ORDER) {
      const t = stored[id]
      if (!t) continue
      tiers[id] = {
        ...tiers[id],
        name: t.name?.trim() || tiers[id].name,
        description: t.description ?? tiers[id].description,
        maxTransferLimit: toNum(t.maxTransferLimit, tiers[id].maxTransferLimit),
        dailyTransferLimit: toNum(t.dailyTransferLimit, tiers[id].dailyTransferLimit),
        monthlyTransferLimit: toNum(t.monthlyTransferLimit, tiers[id].monthlyTransferLimit),
      }
    }
    return tiers
  } catch (err) {
    console.error("Error loading account tiers:", err)
    return cloneTiers(DEFAULT_TIERS)
  }
}

export async function saveAccountTiers(tiers: AccountTierMap): Promise<void> {
  const payload: Record<string, AccountTier> = {}
  for (const id of DEFAULT_TIER_ORDER) {
    const t = tiers[id]
    if (t) payload[id] = { ...t, id }
  }
  await setDoc(doc(db, "settings", TIERS_DOC_ID), {
    tiers: payload,
    updatedAt: new Date(),
  })
}

export async function loadUserTier(userId: string): Promise<string> {
  try {
    const snap = await getDoc(doc(db, "users", userId))
    const tier = snap.exists() ? snap.data().tier : undefined
    return typeof tier === "string" && tier in DEFAULT_TIERS ? tier : "standard"
  } catch (err) {
    console.error("Error loading user tier:", err)
    return "standard"
  }
}

export async function setUserTier(userId: string, tierId: string): Promise<void> {
  await updateDoc(doc(db, "users", userId), {
    tier: tierId,
    updatedAt: new Date(),
  })
}

export async function setUserLimitOverrides(
  userId: string,
  overrides: UserLimitOverrides
): Promise<void> {
  const named: Record<string, number | undefined> = {
    maxTransferLimit: overrides.maxTransferLimit,
    dailyTransferLimit: overrides.dailyTransferLimit,
    monthlyTransferLimit: overrides.monthlyTransferLimit,
  }
  const clean: Record<string, number> = {}
  for (const [key, value] of Object.entries(named)) {
    const n = Number(value)
    if (Number.isFinite(n) && n > 0) clean[key] = n
  }
  await updateDoc(doc(db, "users", userId), {
    limits: clean,
    updatedAt: new Date(),
  })
}

export async function removeUserLimitOverrides(userId: string): Promise<void> {
  await updateDoc(doc(db, "users", userId), {
    limits: {},
    updatedAt: new Date(),
  })
}

export interface UserTierLimits {
  tierId: string
  tier: AccountTier
  overrides: UserLimitOverrides
}

export async function getUserTierLimits(userId: string, tierId?: string): Promise<UserTierLimits> {
  const [tiers, userSnap] = await Promise.all([
    loadAccountTiers(),
    getDoc(doc(db, "users", userId)),
  ])
  const userTierId = tierId ?? (userSnap.exists() ? userSnap.data().tier : undefined)
  const id = typeof userTierId === "string" && tiers[userTierId] ? userTierId : "standard"
  const overrides: UserLimitOverrides = userSnap.exists() ? (userSnap.data().limits ?? {}) : {}
  return { tierId: id, tier: tiers[id] ?? tiers.standard, overrides }
}

export function applyOverrides(tier: AccountTier, overrides: UserLimitOverrides): AccountTier {
  return {
    ...tier,
    maxTransferLimit: toNum(overrides.maxTransferLimit, tier.maxTransferLimit),
    dailyTransferLimit: toNum(overrides.dailyTransferLimit, tier.dailyTransferLimit),
    monthlyTransferLimit: toNum(overrides.monthlyTransferLimit, tier.monthlyTransferLimit),
  }
}

export interface TierLimitCheck {
  allowed: boolean
  message?: string
  tierId: string
  tierName: string
  limits: AccountTier
}

export async function checkTierLimit(
  userId: string,
  sourceAccountId: string,
  amount: number
): Promise<TierLimitCheck> {
  const { tierId, tier, overrides } = await getUserTierLimits(userId)
  const limits = applyOverrides(tier, overrides)

  if (amount > limits.maxTransferLimit) {
    return {
      allowed: false,
      tierId,
      tierName: tier.name,
      limits,
      message: `Transfer of ${formatLimit(amount)} exceeds your ${tier.name} tier limit of ${formatLimit(
        limits.maxTransferLimit
      )} per transaction. Request a limit increase from Settings.`,
    }
  }

  const [daily, monthly] = await Promise.all([
    getTransferVolumeSince(userId, sourceAccountId, startOfDay()),
    getTransferVolumeSince(userId, sourceAccountId, startOfMonth()),
  ])

  if (daily + amount > limits.dailyTransferLimit) {
    return {
      allowed: false,
      tierId,
      tierName: tier.name,
      limits,
      message: `This transfer would exceed your ${tier.name} daily limit of ${formatLimit(
        limits.dailyTransferLimit
      )}. ${formatLimit(limits.dailyTransferLimit - daily)} remaining today.`,
    }
  }

  if (monthly + amount > limits.monthlyTransferLimit) {
    return {
      allowed: false,
      tierId,
      tierName: tier.name,
      limits,
      message: `This transfer would exceed your ${tier.name} monthly limit of ${formatLimit(
        limits.monthlyTransferLimit
      )}. ${formatLimit(limits.monthlyTransferLimit - monthly)} remaining this month.`,
    }
  }

  return { allowed: true, tierId, tierName: tier.name, limits }
}

function startOfDay(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

function startOfMonth(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(1)
  return d
}

async function getTransferVolumeSince(
  userId: string,
  accountId: string,
  since: Date
): Promise<number> {
  try {
    const q = query(
      collection(db, "transactions"),
      where("userId", "==", userId),
      where("accountId", "==", accountId),
      where("type", "==", "withdrawal")
    )
    const snap = await getDocs(q)
    let total = 0
    snap.docs.forEach((d) => {
      const data = d.data()
      const status = data.status
      if (status !== "pending" && status !== "completed" && status !== "approved") return
      const date = data.date?.toDate ? data.date.toDate() : data.date ? new Date(data.date) : null
      if (!date || date < since) return
      total += Number(data.amount) || 0
    })
    return total
  } catch (err) {
    console.error("Error computing transfer volume:", err)
    return 0
  }
}

export function formatLimit(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(amount)
}