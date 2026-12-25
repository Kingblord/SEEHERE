import assert from "node:assert/strict"
import { buildActionRequiredPayload, sanitizeActionRequired } from "../lib/action-required.ts"

const hasUndefined = (obj) => Object.values(obj).some((v) => v === undefined)

// 1. crypto + token + notes -> all four present, no undefined values
const p1 = buildActionRequiredPayload({
  amount: 25,
  currency: "USD",
  chargeInCrypto: true,
  cryptoToken: "BNB",
  paymentMethod: "crypto",
  notes: "  Customer must pay 25 USDT first  ",
})
assert.equal(p1.type, "fee")
assert.equal(p1.status, "pending")
assert.equal(p1.amount, 25)
assert.equal(p1.currency, "USD")
assert.equal(p1.chargeInCrypto, true)
assert.equal(p1.cryptoToken, "BNB")
assert.equal(p1.paymentMethod, "crypto")
assert.equal(p1.notes, "Customer must pay 25 USDT first")
assert.ok(p1.setAt instanceof Date)
assert.equal(hasUndefined(p1), false, "payload must not contain undefined values")

// 2. crypto + empty token -> defaults to ETH; empty notes omitted
const p2 = buildActionRequiredPayload({
  amount: 10,
  currency: "USD",
  chargeInCrypto: true,
  cryptoToken: "",
  paymentMethod: "both",
  notes: "",
})
assert.equal(p2.cryptoToken, "ETH")
assert.ok(!("notes" in p2), "empty notes must be omitted")
assert.equal(hasUndefined(p2), false)

// 3. non-crypto -> cryptoToken and notes keys omitted entirely (no undefined)
const p3 = buildActionRequiredPayload({
  amount: 50,
  currency: "USDT",
  chargeInCrypto: false,
  paymentMethod: "support",
  notes: "   ",
})
assert.equal(p3.chargeInCrypto, false)
assert.ok(!("cryptoToken" in p3), "cryptoToken must be omitted when not charging in crypto")
assert.ok(!("notes" in p3), "blank notes must be omitted")
assert.equal(hasUndefined(p3), false)

// 4. sanitizer strips undefined values
const dirty = { type: "fee", amount: 5, currency: "USD", cryptoToken: undefined, notes: undefined, setAt: undefined }
const clean = sanitizeActionRequired(dirty)
assert.ok(!("cryptoToken" in clean))
assert.ok(!("notes" in clean))
assert.ok(!("setAt" in clean))
assert.equal(clean.type, "fee")
assert.equal(hasUndefined(clean), false)

// 5. sanitizer keeps defined values
const kept = sanitizeActionRequired({ type: "fee", status: "resolved", amount: 7, notes: "ok" })
assert.deepEqual(kept, { type: "fee", status: "resolved", amount: 7, notes: "ok" })

console.log("test-action-required: all assertions passed")