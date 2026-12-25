"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft, Copy, CreditCard, Download, ArrowUpRight, ArrowDownLeft } from "lucide-react"
import { db } from "@/lib/firebase"
import { safeGetDoc } from "@/lib/safe-doc"
import { doc, collection, query, where, orderBy, getDocs, limit } from "firebase/firestore"
import { formatCompactCurrency, useUserPreferences } from "@/lib/user-preferences"
import { getCurrentUser } from "@/lib/auth-utils"
import { generateIBAN, formatIBAN, generateBIC, generateSortCode } from "@/lib/account-utils"
import { getKycStatus, type KycStatus } from "@/lib/access-control"

interface Transaction {
  id: string
  type: string
  amount: number
  currency: string
  description: string
  date: Date
  status: string
}

/**
 * The account holder is the person, so real names always win over the login email.
 * Order: firstName + lastName → name stored on the account → profile display fields.
 */
function resolveAccountHolderName(
  accountData: Record<string, any> | null,
  userData: Record<string, any> | null,
  authDisplayName?: string,
): string {
  const firstLast = `${userData?.firstName || ""} ${userData?.lastName || ""}`.trim()
  if (firstLast) return firstLast

  const accountHolder = String(
    accountData?.holderName || accountData?.accountHolderName || accountData?.name || "",
  ).trim()
  if (accountHolder && !accountHolder.includes("@")) return accountHolder

  for (const candidate of [userData?.displayName, userData?.name, userData?.fullName, authDisplayName]) {
    const value = typeof candidate === "string" ? candidate.trim() : ""
    if (value && !value.includes("@")) return value
  }

  return "Account holder"
}

/**
 * An account can only read as "Active" once identity verification is approved,
 * regardless of the stored isActive flag.
 */
function resolveAccountStatus(isActive: boolean | undefined, kycStatus: KycStatus) {
  if (isActive === false) {
    return {
      label: "Inactive",
      className: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300",
    }
  }
  if (kycStatus === "approved") {
    return {
      label: "Active",
      className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
    }
  }
  if (kycStatus === "rejected") {
    return {
      label: "Verification failed",
      className: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300",
    }
  }
  return {
    label: "Pending verification",
    className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-300",
  }
}

export default function AccountDetailsPage() {
  const params = useParams<{ id: string }>()
  const rawId = params?.id
  const accountId = Array.isArray(rawId) ? (rawId[0] ?? "") : (rawId ?? "")
  const [account, setAccount] = useState<any>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [holderName, setHolderName] = useState("Account holder")
  const [kycStatus, setKycStatus] = useState<KycStatus>("unverified")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const router = useRouter()
  const { currency: preferredCurrency } = useUserPreferences()
  const accountStatus = resolveAccountStatus(account?.isActive, kycStatus)

  useEffect(() => {
    if (!accountId) return

    const fetchAccountData = async () => {
      try {
        const user = getCurrentUser()
        if (!user) {
          router.push("/login")
          return
        }

        const accountSnapshot = await safeGetDoc(doc(db, "accounts", accountId), "accounts")
        if (!accountSnapshot.exists()) {
          setError("Account not found")
          setLoading(false)
          return
        }

        // Check if the account belongs to the current user
        const accountData = accountSnapshot.data()!
        if (accountData.userId && accountData.userId !== user.uid) {
          setError("You don't have permission to view this account")
          setLoading(false)
          return
        }

        setAccount({
          id: accountSnapshot.id,
          ...accountData,
        })

        // Holder name and KYC state live on the user document, not the account.
        try {
          const userSnapshot = await safeGetDoc(doc(db, "users", user.uid), "users")
          const userData = userSnapshot.exists() ? userSnapshot.data() ?? null : null
          setHolderName(resolveAccountHolderName(accountData, userData, user.displayName))
          setKycStatus(getKycStatus(userData))
        } catch (holderError) {
          console.error("Error fetching account holder:", holderError)
          setHolderName(resolveAccountHolderName(accountData, null, user.displayName))
        }

        // Fetch recent transactions for this account
        try {
          const transactionsQuery = query(
            collection(db, "transactions"),
            where("accountId", "==", accountId),
            orderBy("date", "desc"),
            limit(10),
          )

          const transactionsSnapshot = await getDocs(transactionsQuery)
          const transactionsList: Transaction[] = []

          transactionsSnapshot.forEach((doc) => {
            const data = doc.data()
            transactionsList.push({
              id: doc.id,
              type: data.type,
              amount: data.amount,
              currency: data.currency,
              description: data.description,
              date: data.date?.toDate() || new Date(),
              status: data.status,
            })
          })

          setTransactions(transactionsList)
        } catch (error) {
          console.error("Error fetching transactions:", error)
          // Fallback to simpler query without ordering
          const simpleQuery = query(collection(db, "transactions"), where("accountId", "==", accountId), limit(10))

          const simpleSnapshot = await getDocs(simpleQuery)
          const transactionsList: Transaction[] = []

          simpleSnapshot.forEach((doc) => {
            const data = doc.data()
            transactionsList.push({
              id: doc.id,
              type: data.type,
              amount: data.amount,
              currency: data.currency,
              description: data.description,
              date: data.date?.toDate() || new Date(),
              status: data.status,
            })
          })

          // Sort manually
          transactionsList.sort((a, b) => b.date.getTime() - a.date.getTime())
          setTransactions(transactionsList)
        }

        setLoading(false)
      } catch (error) {
        console.error("Error fetching account data:", error)
        setError("Failed to load account data")
        setLoading(false)
      }
    }

    fetchAccountData()
  }, [accountId, router])

  const formatCurrency = (amount: number, currency: string) => {
    return formatCompactCurrency(amount, preferredCurrency || currency)
  }

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date)
  }

  const getAccountTypeLabel = (type: string) => {
    switch (type?.toLowerCase()) {
      case "checking":
        return "Checking Account"
      case "savings":
        return "Savings Account"
      default:
        return type?.charAt(0).toUpperCase() + type?.slice(1) || "Unknown Account Type"
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        alert("Copied to clipboard!")
      })
      .catch((err) => {
        console.error("Failed to copy text: ", err)
      })
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col gap-4 items-center justify-center py-12">
        <h2 className="text-2xl font-bold">{error}</h2>
        <Button asChild>
          <Link href="/dashboard/accounts">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Accounts
          </Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Button variant="outline" size="sm" asChild className="mb-2">
            <Link href="/dashboard/accounts">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Accounts
            </Link>
          </Button>
          <h1 className="text-3xl font-bold tracking-tight">{getAccountTypeLabel(account?.accountType)}</h1>
          <p className="text-muted-foreground">Account details and transaction history</p>
        </div>
        <div className="flex gap-2">
          <Button asChild>
            <Link href={`/dashboard/transfers?from=${account?.id}`}>Transfer Money</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/dashboard/statements?account=${account?.id}`}>
              <Download className="mr-2 h-4 w-4" />
              Statements
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Account Information</CardTitle>
            <CardDescription>Details about your account</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">Account Name</span>
              <div className="flex items-center gap-2">
                <span className="text-lg font-medium">{getAccountTypeLabel(account?.accountType)}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => copyToClipboard(getAccountTypeLabel(account?.accountType))}
                >
                  <Copy className="h-3 w-3" />
                  <span className="sr-only">Copy account name</span>
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">Account Number</span>
              <div className="flex items-center gap-2">
                <span className="text-lg font-medium">{account?.accountNumber}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => copyToClipboard(account?.accountNumber)}
                >
                  <Copy className="h-3 w-3" />
                  <span className="sr-only">Copy account number</span>
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">IBAN</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm break-all">
                  {account
                    ? account.iban || formatIBAN(generateIBAN(account.accountNumber || account.id))
                    : "—"}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 shrink-0"
                  onClick={() =>
                    account &&
                    copyToClipboard(account.iban || formatIBAN(generateIBAN(account.accountNumber || account.id)))
                  }
                >
                  <Copy className="h-3 w-3" />
                  <span className="sr-only">Copy IBAN</span>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-sm text-muted-foreground">BIC / SWIFT</span>
                <span className="font-mono text-sm">
                  {account ? account.bic || generateBIC() : "—"}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-sm text-muted-foreground">Sort Code</span>
                <span className="font-mono text-sm">
                  {account ? account.sortCode || generateSortCode() : "—"}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">Current Balance</span>
              <span className="text-2xl font-bold">
                {formatCurrency(account?.balance || 0, account?.currency || "USD")}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">Currency</span>
              <span className="text-lg">{account?.currency || "USD"}</span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">Status</span>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${accountStatus.className}`}
              >
                {accountStatus.label}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">Account Created</span>
              <span className="text-lg">
                {account?.createdAt ? formatDate(account.createdAt.toDate()) : "Not available"}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Account Summary</CardTitle>
            <CardDescription>Overview of your account activity</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="rounded-full bg-primary/10 p-2">
                  <CreditCard className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium">Available Balance</p>
                  <p className="text-2xl font-bold">
                    {formatCurrency(account?.balance || 0, account?.currency || "USD")}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4">
              <div className="rounded-lg border p-3">
                <div className="flex flex-col gap-1">
                  <span className="text-sm text-muted-foreground">Account Type</span>
                  <span className="text-lg font-medium">{getAccountTypeLabel(account?.accountType)}</span>
                </div>
              </div>

              <div className="rounded-lg border p-3">
                <div className="flex flex-col gap-1">
                  <span className="text-sm text-muted-foreground">Interest Rate</span>
                  <span className="text-lg font-medium">
                    {account?.accountType?.toLowerCase() === "savings" ? "1.00%" : "0.10%"}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-4">
              <h3 className="mb-2 text-sm font-medium">Quick Actions</h3>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" asChild className="justify-start">
                  <Link href={`/dashboard/transfers?from=${account?.id}`}>
                    <ArrowUpRight className="mr-2 h-4 w-4" />
                    Transfer
                  </Link>
                </Button>
                <Button variant="outline" asChild className="justify-start">
                  <Link href="/dashboard/statements">
                    <Download className="mr-2 h-4 w-4" />
                    Statement
                  </Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="transactions" className="w-full">
        <TabsList>
          <TabsTrigger value="transactions">Recent Transactions</TabsTrigger>
          <TabsTrigger value="details">Account Details</TabsTrigger>
        </TabsList>
        <TabsContent value="transactions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Transactions</CardTitle>
              <CardDescription>Your recent account activity</CardDescription>
            </CardHeader>
            <CardContent>
              {transactions.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-muted-foreground">No recent transactions</p>
                </div>
              ) : (
                <div className="rounded-md border">
                  <div className="relative w-full overflow-auto">
                    <table className="w-full caption-bottom text-sm">
                      <thead className="[&_tr]:border-b">
                        <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                          <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Type</th>
                          <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                            Description
                          </th>
                          <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Date</th>
                          <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody className="[&_tr:last-child]:border-0">
                        {transactions.map((transaction) => (
                          <tr
                            key={transaction.id}
                            className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted"
                          >
                            <td className="p-4 align-middle">
                              <div
                                className={`inline-flex items-center justify-center rounded-full p-1 ${
                                  transaction.type === "deposit"
                                    ? "bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-400"
                                    : "bg-red-100 text-red-600 dark:bg-red-900 dark:text-red-400"
                                }`}
                              >
                                {transaction.type === "deposit" ? (
                                  <ArrowDownLeft className="h-4 w-4" />
                                ) : (
                                  <ArrowUpRight className="h-4 w-4" />
                                )}
                              </div>
                            </td>
                            <td className="p-4 align-middle">{transaction.description}</td>
                            <td className="p-4 align-middle">{formatDate(transaction.date)}</td>
                            <td
                              className={`p-4 align-middle text-right font-medium ${
                                transaction.type === "deposit" ? "text-green-600 dark:text-green-400" : ""
                              }`}
                            >
                              {transaction.type === "deposit" ? "+" : "-"}
                              {formatCurrency(transaction.amount, transaction.currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="details">
          <Card>
            <CardHeader>
              <CardTitle>Additional Account Details</CardTitle>
              <CardDescription>Detailed information about your account</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Account Holder</p>
                  <p className="font-medium">{holderName}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Account Type</p>
                  <p className="font-medium">{getAccountTypeLabel(account?.accountType)}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Account Number</p>
                  <p className="font-medium">{account?.accountNumber}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Routing Number</p>
                  <p className="font-medium">021000021</p>
                </div>

                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">SWIFT/BIC Code</p>
                  <p className="font-medium">ALPHAUS33XXX</p>
                </div>

                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">IBAN</p>
                  <p className="font-medium">US45 ALPH 2100 0021 9012 3456 78</p>
                </div>

                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Bank Address</p>
                  <p className="font-medium">270 Park Avenue, New York, NY 10017</p>
                </div>

                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Account Status</p>
                  <p
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${accountStatus.className}`}
                  >
                    {accountStatus.label}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
