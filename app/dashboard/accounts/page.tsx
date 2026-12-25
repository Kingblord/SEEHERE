"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { PlusCircle, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { db } from "@/lib/firebase"
import { formatCompactCurrency, useUserPreferences } from "@/lib/user-preferences"
import { collection, query, where, getDocs } from "firebase/firestore"
// Import our auth utility
import { getCurrentUser } from "@/lib/auth-utils"

interface Account {
  id: string
  accountType: string
  accountNumber: string
  balance: number
  currency: string
  isActive: boolean
}

export default function AccountsPage() {
  const { currency: preferredCurrency } = useUserPreferences()
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)

  // Replace the useEffect that fetches accounts with this updated version
  useEffect(() => {
    const fetchAccounts = async () => {
      // Get current user (either hardcoded or Firebase)
      const user = getCurrentUser()

      if (!user) {
        setLoading(false)
        return
      }

      try {
        const accountsQuery = query(collection(db, "accounts"), where("userId", "==", user.uid))
        const accountsSnapshot = await getDocs(accountsQuery)
        const accountsList: Account[] = []

        accountsSnapshot.forEach((doc) => {
          const data = doc.data()
          accountsList.push({
            id: doc.id,
            accountType: data.accountType || "checking",
            accountNumber: data.accountNumber || "",
            balance: Number(data.balance) || 0,
            currency: data.currency || "USD",
            isActive: data.isActive !== false,
          })
        })

        setAccounts(accountsList)
      } catch (error) {
        console.error("Error fetching accounts:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchAccounts()
  }, [])

  const formatCurrency = (amount: number, currency: string) => {
    return formatCompactCurrency(amount, preferredCurrency || currency)
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Accounts</h1>
          <p className="text-muted-foreground">Manage your bank accounts and view balances</p>
        </div>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          New Account
        </Button>
      </div>

      <Tabs defaultValue="all" className="space-y-6">
        <TabsList>
          <TabsTrigger value="all">All Accounts</TabsTrigger>
          <TabsTrigger value="checking">Checking</TabsTrigger>
          <TabsTrigger value="savings">Savings</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {accounts.map((account) => (
              <AccountDetailCard key={account.id} account={account} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="checking" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {accounts
              .filter((account) => account.accountType.toLowerCase() === "checking")
              .map((account) => (
                <AccountDetailCard key={account.id} account={account} />
              ))}
          </div>
        </TabsContent>

        <TabsContent value="savings" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {accounts
              .filter((account) => account.accountType.toLowerCase() === "savings")
              .map((account) => (
                <AccountDetailCard key={account.id} account={account} />
              ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function AccountDetailCard({ account }: { account: Account }) {
  const { currency: preferredCurrency } = useUserPreferences()
  const formatCurrency = (amount: number, currency: string) => {
    return formatCompactCurrency(amount, preferredCurrency || currency) // Default to 0 if balance is not set
  }

  const formatAccountNumber = (accountNumber?: string) => {
    const value = typeof accountNumber === "string" ? accountNumber.trim() : ""
    if (!value) return "•••• —"
    return `•••• ${value.slice(-4)}`
  }

  const getAccountTypeLabel = (type?: string) => {
    switch ((type || "").toLowerCase()) {
      case "checking":
        return "Checking Account"
      case "savings":
        return "Savings Account"
      default:
        return type ? type.charAt(0).toUpperCase() + type.slice(1) : "Account"
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{getAccountTypeLabel(account.accountType)}</CardTitle>
        <CardDescription>{formatAccountNumber(account.accountNumber)}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold">{formatCurrency(account.balance, account.currency)}</div>
        <p className="text-xs text-muted-foreground mt-2">Available Balance</p>
      </CardContent>
      <CardFooter className="flex justify-between">
        <Button variant="outline" asChild>
          <Link href={`/dashboard/accounts/${account.id}`}>
            View Details
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
        <Button asChild>
          <Link href={`/dashboard/transfers?from=${account.id}`}>Transfer</Link>
        </Button>
      </CardFooter>
    </Card>
  )
}
