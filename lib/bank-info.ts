// Bank information for CapitalBridge Bank
export const bankInfo = {
  name: "CapitalBridge Bank",
  legalName: "CapitalBridge Bank N.A.",
  headquarters: {
    address: "1200 Main Street",
    postalCode: "10001",
    city: "New York",
    province: "NY",
    country: "United States",
  },
  contact: {
    phone: "+1 (212) 555-0199",
    email: "info@capitalbridge.com",
    support: "support@capitalbridge.com",
  },
  registration: {
    chamberOfCommerce: "EIN 88-1234567",
    taxId: "88-1234567",
    bankLicense: "FDIC Certificate #98765",
  },
  swift: {
    code: "CABRUS33",
    bic: "CABRUS33XXX",
  },
  routing: {
    domestic: "021000322",
    international: "CABRUS33",
  },
  regulators: [
    {
      name: "Federal Deposit Insurance Corporation (FDIC)",
      website: "https://www.fdic.gov",
    },
    {
      name: "Federal Reserve System",
      website: "https://www.federalreserve.gov",
    },
  ],
  depositGuarantee: {
    scheme: "FDIC Deposit Insurance",
    coverage: "$250,000 per depositor per bank",
    website: "https://www.fdic.gov/deposit/cover/",
  },
  branches: [
    {
      name: "New York Headquarters",
      address: "1200 Main Street, New York, NY 10001",
      phone: "+1 (212) 555-0199",
      hours: "Mon-Fri: 9:00-17:00",
    },
    {
      name: "Brooklyn Branch",
      address: "455 Atlantic Avenue, Brooklyn, NY 11217",
      phone: "+1 (718) 555-0142",
      hours: "Mon-Fri: 9:00-17:00",
    },
    {
      name: "Chicago Branch",
      address: "200 South Wacker Drive, Chicago, IL 60606",
      phone: "+1 (312) 555-0187",
      hours: "Mon-Fri: 9:00-17:00",
    },
  ],
}

// Default currency for the bank
export const defaultCurrency = "USD"

// Available currencies
export const availableCurrencies = [
  { code: "USD", name: "US Dollar", symbol: "$" },
  { code: "EUR", name: "Euro", symbol: "€" },
  { code: "GBP", name: "British Pound", symbol: "£" },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF" },
  { code: "JPY", name: "Japanese Yen", symbol: "¥" },
]

// Format Dutch IBAN
export function formatDutchIBAN(iban: string) {
  if (!iban) return ""

  // Clean the input
  const cleanedIban = iban.replace(/\s/g, "").toUpperCase()

  // Check if it's a valid length for Dutch IBAN (18 characters)
  if (cleanedIban.length !== 18) return iban

  // Format as NL00 ABCD 0123 4567 89
  return `${cleanedIban.slice(0, 4)} ${cleanedIban.slice(4, 8)} ${cleanedIban.slice(8, 12)} ${cleanedIban.slice(12, 16)} ${cleanedIban.slice(16)}`
}

// Generate a random Dutch IBAN
export function generateDutchIBAN() {
  const countryCode = "NL"
  const checkDigits = Math.floor(Math.random() * 90 + 10).toString() // 10-99
  const bankCode = "CABR" // CapitalBridge Bank code

  // Generate a random 10-digit account number
  const accountNumber = Array.from({ length: 10 }, () => Math.floor(Math.random() * 10)).join("")

  return `${countryCode}${checkDigits}${bankCode}${accountNumber}`
}
