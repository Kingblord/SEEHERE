"use client"

import Link from "next/link"
import { ArrowRight, Eye, EyeOff, TrendingUp, TrendingDown } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { formatCompactCurrency, useUserPreferences } from "@/lib/user-preferences"

interface Account {
  id: string
  accountType: string
  accountNumber: string
  balance: number
  currency: string
  isActive?: boolean
}

interface AccountCardProps {
  account: Account
}

export function AccountCard({ account }: AccountCardProps) {
  const [showBalance, setShowBalance] = useState(true)
  const { currency: preferredCurrency } = useUserPreferences()

  const formatCurrency = (amount: number, currency: string) => {
    return formatCompactCurrency(amount, preferredCurrency || currency)
  }

  const formatAccountNumber = (accountNumber?: string) => {
    const value = typeof accountNumber === "string" ? accountNumber.trim() : ""
    if (!value) return "•••• —"
    return `•••• ${value.slice(-4)}`
  }

  const getAccountTypeInfo = (type?: string) => {
    switch ((type || "").toLowerCase()) {
      case "checking":
        return {
          label: "Checking Account",
          color: "bg-gradient-to-r from-blue-500 to-cyan-500",
          textColor: "text-blue-700 dark:text-blue-400",
          bgColor: "from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20",
        }
      case "savings":
        return {
          label: "Savings Account",
          color: "bg-gradient-to-r from-emerald-500 to-green-500",
          textColor: "text-emerald-700 dark:text-emerald-400",
          bgColor: "from-emerald-50 to-green-50 dark:from-emerald-900/20 dark:to-green-900/20",
        }
      default:
        return {
          label: type ? type.charAt(0).toUpperCase() + type.slice(1) : "Account",
          color: "bg-gradient-to-r from-slate-500 to-gray-500",
          textColor: "text-slate-700 dark:text-slate-400",
          bgColor: "from-slate-50 to-gray-50 dark:from-slate-900/20 dark:to-gray-900/20",
        }
    }
  }

  const accountInfo = getAccountTypeInfo(account.accountType)
  const isPositiveBalance = (account.balance || 0) >= 0

  return (
    <Card className="enhanced-card hover:shadow-xl transition-all duration-500 group animate-fade-in-scale overflow-hidden">
      <div className={`h-2 ${accountInfo.color}`}></div>

      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-xl ${accountInfo.color} flex items-center justify-center shadow-lg`}>
              <div className="w-6 h-6 bg-white/20 rounded-lg flex items-center justify-center">
                <div className="w-3 h-3 bg-white rounded-sm"></div>
              </div>
            </div>
            <div>
              <h3 className={`font-bold text-lg ${accountInfo.textColor}`}>{accountInfo.label}</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                {formatAccountNumber(account.accountNumber)}
              </p>
            </div>
          </div>
          <Badge
            variant="secondary"
            className={
              account.isActive === false
                ? "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400 border-0 font-semibold"
                : `bg-gradient-to-r ${accountInfo.bgColor} ${accountInfo.textColor} border-0 font-semibold`
            }
          >
            {account.isActive === false ? "Inactive" : "Active"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="pb-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Available Balance</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowBalance(!showBalance)}
              className="h-8 w-8 p-0 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              {showBalance ? <EyeOff className="h-4 w-4 text-slate-500" /> : <Eye className="h-4 w-4 text-slate-500" />}
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <div className="text-3xl font-black text-slate-800 dark:text-white">
              {showBalance ? formatCurrency(account.balance, account.currency) : "••••••"}
            </div>
            {isPositiveBalance ? (
              <TrendingUp className="h-5 w-5 text-emerald-500" />
            ) : (
              <TrendingDown className="h-5 w-5 text-red-500" />
            )}
          </div>

          <div className={`h-1 rounded-full bg-gradient-to-r ${accountInfo.color} opacity-30`} />
        </div>
      </CardContent>

      <CardFooter className="pt-0 flex gap-2">
        <Button
          variant="outline"
          asChild
          className="flex-1 rounded-xl border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold group-hover:border-amber-300 dark:group-hover:border-amber-600 transition-all duration-300"
        >
          <Link href={`/dashboard/accounts/${account.id}`}>
            View Details
            <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </Button>
        <Button asChild className="flex-1 btn-primary rounded-xl font-bold">
          <Link href={`/dashboard/transfers?from=${account.id}`}>Transfer</Link>
        </Button>
      </CardFooter>
    </Card>
  )
}
