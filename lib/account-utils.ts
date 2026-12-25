// CapitalBridge Bank - Account Number & IBAN Generation System
// Generates standardized bank account numbers, IBANs, and routing codes

/**
 * Generates a unique 10-digit account number
 * Format: XXXXXXXX (10 digits)
 */
export function generateAccountNumber(): string {
  const num = Math.floor(Math.random() * 9_000_000_000) + 1_000_000_000
  return num.toString()
}

/**
 * Generates a 6-digit sort code
 * Format: XX-XX-XX
 */
export function generateSortCode(): string {
  const parts = Array.from({ length: 3 }, () =>
    Math.floor(Math.random() * 90 + 10).toString()
  )
  return parts.join("-")
}

/**
 * Generates a 9-digit routing/transit number
 */
export function generateRoutingNumber(): string {
  return Array.from({ length: 9 }, () =>
    Math.floor(Math.random() * 10).toString()
  ).join("")
}

/**
 * Calculates ISO 7064:2003 MOD 97-10 check digits for Dutch IBAN
 * This is the standard IBAN check digit calculation
 */
function calculateIBANCheckDigits(bankCode: string, accountNumber: string): string {
  // Move country code and '00' to end: ALPH + accountNumber + NL00
  const numericString = `${bankCode}${accountNumber}NL00`
    .split("")
    .map((char) => {
      if (/[A-Z]/.test(char)) {
        return (char.charCodeAt(0) - 55).toString() // A=10, B=11, ..., Z=35
      }
      return char
    })
    .join("")

  // Calculate MOD 97
  let remainder = 0
  for (let i = 0; i < numericString.length; i++) {
    remainder = (remainder * 10 + Number.parseInt(numericString[i], 10)) % 97
  }

  // Check digits = 98 - remainder
  const checkDigits = 98 - remainder
  return checkDigits.toString().padStart(2, "0")
}

/**
 * Generates a Dutch IBAN for CapitalBridge Bank
 * Format: NLkkALPHxxxxxxxxxx (18 characters total)
 * Where kk = check digits, ALPH = bank code, xxxxxxxxxx = account number
 */
export function generateIBAN(accountNumber: string): string {
  const countryCode = "NL"
  const bankCode = "ALPH"
  const checkDigits = calculateIBANCheckDigits(bankCode, accountNumber)
  return `${countryCode}${checkDigits}${bankCode}${accountNumber}`
}

/**
 * Formats an IBAN into human-readable groups
 * NLkk ALPH xxxx xxxx xx
 */
export function formatIBAN(iban: string): string {
  if (!iban) return ""
  const cleaned = iban.replace(/\s/g, "").toUpperCase()
  if (cleaned.length !== 18) return iban
  return `${cleaned.slice(0, 4)} ${cleaned.slice(4, 8)} ${cleaned.slice(8, 12)} ${cleaned.slice(12, 16)} ${cleaned.slice(16, 18)}`
}

/**
 * Generates a BIC/SWIFT code for CapitalBridge Bank Netherlands
 */
export function generateBIC(): string {
  return "ALPHNL2A"
}

/**
 * Full account package - generates everything needed for a new bank account
 */
export function generateAccountPackage(): {
  accountNumber: string
  iban: string
  formattedIban: string
  sortCode: string
  routingNumber: string
  bic: string
  bankName: string
} {
  const accountNumber = generateAccountNumber()
  const iban = generateIBAN(accountNumber)

  return {
    accountNumber,
    iban,
    formattedIban: formatIBAN(iban),
    sortCode: generateSortCode(),
    routingNumber: generateRoutingNumber(),
    bic: generateBIC(),
    bankName: "CapitalBridge Bank",
  }
}

/**
 * Masks an account number for display
 * Shows first 3, masked middle, last 3: 123****890
 */
export function maskAccountNumber(accountNumber: string): string {
  if (!accountNumber || accountNumber.length < 4) return accountNumber || ""
  const first = accountNumber.slice(0, 3)
  const last = accountNumber.slice(-3)
  const masked = "*".repeat(Math.max(accountNumber.length - 6, 4))
  return `${first}${masked}${last}`
}

/**
 * Masks a user name for display (first name + last initial)
 * "John Doe" → "John D."
 */
export function maskHolderName(fullName: string): string {
  if (!fullName) return ""
  const parts = fullName.trim().split(" ")
  if (parts.length === 1) return parts[0]
  const firstName = parts[0]
  const lastNameInitial = parts[parts.length - 1]?.charAt(0)?.toUpperCase() || ""
  return `${firstName} ${lastNameInitial}.`
}

/**
 * Validates an account number format (8-10 digits)
 * Legacy accounts may have 8 digits; all new accounts use 10 digits.
 */
export function isValidAccountNumber(value: string): boolean {
  return /^\d{8,10}$/.test(value)
}

/**
 * Validates the standard 10-digit account number format only.
 * Used by migration/self-heal logic that must distinguish legacy
 * 8-digit accounts (which need in-place upgrade) from current ones.
 */
export function isTenDigitAccountNumber(value: string): boolean {
  return /^\d{10}$/.test(value)
}

/**
 * Validates an IBAN format (18 chars for Dutch IBAN)
 */
export function isValidIBAN(value: string): boolean {
  const cleaned = value.replace(/\s/g, "").toUpperCase()
  return /^NL\d{2}ALPH\d{10}$/.test(cleaned)
}