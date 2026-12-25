export type ActionPaymentMethod = "crypto" | "support" | "both"

export interface ActionRequiredInput {
  amount: number
  currency: string
  chargeInCrypto: boolean
  cryptoToken?: string
  paymentMethod: ActionPaymentMethod
  notes?: string
}

export interface ActionRequiredPayload {
  type: "fee"
  amount: number
  currency: string
  chargeInCrypto: boolean
  cryptoToken?: string
  paymentMethod: ActionPaymentMethod
  status: "pending"
  setAt: Date
  notes?: string
}

export function buildActionRequiredPayload(input: ActionRequiredInput): ActionRequiredPayload {
  return {
    type: "fee",
    amount: input.amount,
    currency: input.currency || "USD",
    chargeInCrypto: input.chargeInCrypto,
    ...(input.chargeInCrypto ? { cryptoToken: input.cryptoToken || "ETH" } : {}),
    paymentMethod: input.paymentMethod,
    status: "pending",
    setAt: new Date(),
    ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
  }
}

export function sanitizeActionRequired<T extends object>(action: T): T {
  return Object.fromEntries(Object.entries(action).filter(([, value]) => value !== undefined)) as T
}