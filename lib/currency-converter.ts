"use client"

import { useState, useEffect } from "react"

// Exchange rates with EUR as base currency
const DEFAULT_EXCHANGE_RATES = {
  EUR: 1,
  USD: 1.09,
  GBP: 0.85,
  JPY: 160.5,
  CHF: 0.97,
  CAD: 1.47,
  AUD: 1.63,
  CNY: 7.82,
}

// Cache exchange rates with timestamp
let cachedRates = {
  rates: DEFAULT_EXCHANGE_RATES,
  timestamp: 0,
}

// Fetch latest exchange rates from API
export async function fetchExchangeRates() {
  try {
    // Only fetch new rates if cache is older than 1 hour
    const now = Date.now()
    if (now - cachedRates.timestamp < 3600000) {
      return cachedRates.rates
    }

    const response = await fetch("https://api.exchangerate-api.com/v4/latest/EUR")

    if (!response.ok) {
      throw new Error("Failed to fetch exchange rates")
    }

    const data = await response.json()
    cachedRates = {
      rates: data.rates,
      timestamp: now,
    }

    return data.rates
  } catch (error) {
    console.error("Error fetching exchange rates:", error)
    // Return cached rates or defaults if API fails
    return cachedRates.rates || DEFAULT_EXCHANGE_RATES
  }
}

// Convert amount from one currency to another
export function convertCurrency(amount: number, fromCurrency: string, toCurrency: string, rates: any) {
  if (!rates || !rates[fromCurrency] || !rates[toCurrency]) {
    return amount // Return original amount if rates are not available
  }

  // Convert to EUR first (base currency), then to target currency
  const amountInEUR = amount / rates[fromCurrency]
  return amountInEUR * rates[toCurrency]
}

// Format currency with proper symbol and locale
export function formatCurrency(amount: number, currency = "EUR") {
  const locale = currency === "EUR" ? "nl-NL" : "en-US"

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0)
}

// React hook for currency conversion
export function useCurrencyConverter() {
  const [rates, setRates] = useState(DEFAULT_EXCHANGE_RATES)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadRates() {
      try {
        const fetchedRates = await fetchExchangeRates()
        setRates(fetchedRates)
      } catch (error) {
        console.error("Error loading exchange rates:", error)
      } finally {
        setLoading(false)
      }
    }

    loadRates()
  }, [])

  const convert = (amount: number, fromCurrency: string, toCurrency: string) => {
    return convertCurrency(amount, fromCurrency, toCurrency, rates)
  }

  const format = (amount: number, currency = "EUR") => {
    return formatCurrency(amount, currency)
  }

  return { convert, format, rates, loading }
}
