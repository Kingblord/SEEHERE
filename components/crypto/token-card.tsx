"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowDownLeft, ArrowUpRight, RefreshCw } from "lucide-react"

interface TokenData {
  symbol: string
  name: string
  logoUrl: string
  price: number
  balance: number
  address?: string
}

interface TokenCardProps {
  token: TokenData
  onReceive: () => void
  onSend: () => void
  onExchange: () => void
}

export function TokenCard({ token, onReceive, onSend, onExchange }: TokenCardProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount)
  }

  const formatCryptoBalance = (balance: number, symbol: string) => {
    return `${balance.toFixed(8)} ${symbol}`
  }

  const calculateUsdValue = (balance: number, price: number) => {
    return balance * price
  }

  return (
    <Card className="bg-gradient-to-br from-white/90 to-slate-50/50 backdrop-blur-sm border border-slate-200/50 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <img
            src={token.logoUrl || "/placeholder.svg"}
            alt={token.name}
            className="h-8 w-8 rounded-full ring-2 ring-white shadow-sm"
            onError={(e) => {
              e.currentTarget.src = "/placeholder.svg?height=32&width=32&text=" + token.symbol
            }}
          />
          {token.name}
        </CardTitle>
        <div className="text-xs font-medium bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
          {formatCurrency(token.price)}
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">
          {formatCryptoBalance(token.balance, token.symbol)}
        </div>
        <p className="text-xs text-muted-foreground">{formatCurrency(calculateUsdValue(token.balance, token.price))}</p>
      </CardContent>
      <CardFooter className="flex justify-between gap-2">
        <Button variant="outline" size="sm" onClick={onReceive} className="flex-1">
          <ArrowDownLeft className="mr-1 h-4 w-4" />
          Receive
        </Button>
        <Button variant="outline" size="sm" onClick={onSend} className="flex-1">
          <ArrowUpRight className="mr-1 h-4 w-4" />
          Send
        </Button>
        <Button variant="outline" size="sm" onClick={onExchange} className="flex-1">
          <RefreshCw className="mr-1 h-4 w-4" />
          Exchange
        </Button>
      </CardFooter>
    </Card>
  )
}
