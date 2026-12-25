// Crypto logo service with fallback handling
export function getCryptoLogo(symbol: string): string {
  const logoMap: Record<string, string> = {
    BTC: "/images/crypto/btc.png",
    ETH: "/images/crypto/eth.png",
    BNB: "/images/crypto/bnb.png",
    USDT: "/images/crypto/usdt.png",
    DHN: "/images/crypto/dhn.png",
  }

  return logoMap[symbol] || "/placeholder.svg?height=32&width=32&text=" + symbol
}

// Preload crypto logos for better performance
export function preloadCryptoLogos() {
  const logos = [
    "/images/crypto/btc.png",
    "/images/crypto/eth.png",
    "/images/crypto/bnb.png",
    "/images/crypto/usdt.png",
    "/images/crypto/dhn.png",
  ]

  logos.forEach((logo) => {
    const img = new Image()
    img.src = logo
  })
}

// Get real-time logo from external API with fallback
export async function getRealTimeCryptoLogo(opts: { symbol: string; coingeckoId?: string }): Promise<string> {
  const symbol = opts.symbol.toUpperCase()
  const coingeckoId = (opts.coingeckoId || "").toLowerCase().trim()

  // 1) Try CoinGecko by id (the accurate path segment).
  if (coingeckoId) {
    try {
      const response = await fetch(`https://api.coingecko.com/api/v3/coins/${coingeckoId}`)
      if (response.ok) {
        const data = await response.json()
        if (data.image?.small) {
          return data.image.small
        }
      }
    } catch (error) {
      console.error("Error fetching real-time logo:", error)
    }
  }

  // 2) Try the jsDelivr cryptocurrency-icons CDN by lowercase symbol.
  try {
    const cdnUrl = `https://cdn.jsdelivr.net/gh/atomiclabs/cryptocurrency-icons@1a63530be6e374711a8554f31b17e4cb92c25fa5/svg/${symbol.toLowerCase()}.svg`
    const probe = await fetch(cdnUrl, { method: "HEAD" })
    if (probe.ok) return cdnUrl
  } catch {
    // fall through to local
  }

  // 3) Local logo.
  return getCryptoLogo(symbol)
}
