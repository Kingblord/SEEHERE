"use client"

import { useState, useEffect } from "react"
import { ArrowDownLeft, ArrowUpRight, Search, Clock } from "lucide-react"
import { Input } from "@/components/ui/input"
import { AppSelect } from "@/components/ui/app-shell"
import { db } from "@/lib/firebase"
import { collection, query, where, orderBy, getDocs } from "firebase/firestore"
import { Badge } from "@/components/ui/badge"
import { formatCompactCurrency, useUserPreferences } from "@/lib/user-preferences"
import { ReceiptModal, buildReceiptFromTransaction } from "@/components/receipts/receipt-shell"

// Import our auth utility
import { getCurrentUser } from "@/lib/auth-utils"

interface Transaction {
  id: string
  type: string
  amount: number
  currency: string
  description: string
  date: Date
  status: string
  senderName?: string
  senderAccountNumber?: string
  fromAccountNumber?: string
  accountNumber?: string
  reference?: string
  userName?: string
  userEmail?: string
  recipientName?: string
  recipientAccount?: string
  fundedByAdmin?: boolean
}

function toDate(value: unknown): Date {
  if (!value) return new Date()
  if (value instanceof Date) return value
  if (typeof value === "object" && value !== null) {
    const candidate = value as { toDate?: () => Date }
    if (typeof candidate.toDate === "function") {
      const converted = candidate.toDate()
      if (converted instanceof Date && !Number.isNaN(converted.getTime())) return converted
    }
  }
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) return parsed
  }
  return new Date()
}

function mapTransactionDoc(docId: string, data: Record<string, unknown>): Transaction {
  return {
    id: docId,
    type: (data.type as string) || "transaction",
    amount: Number(data.amount) || 0,
    currency: (data.currency as string) || "USD",
    description: (data.description as string) || "",
    date: toDate(data.date ?? data.createdAt),
    status: (data.status as string) || "completed",
    senderName: data.senderName as string | undefined,
    senderAccountNumber: data.senderAccountNumber as string | undefined,
    fromAccountNumber: data.fromAccountNumber as string | undefined,
    accountNumber: data.accountNumber as string | undefined,
    reference: data.reference as string | undefined,
    userName: data.userName as string | undefined,
    userEmail: data.userEmail as string | undefined,
    recipientName: data.recipientName as string | undefined,
    recipientAccount: data.recipientAccount as string | undefined,
    fundedByAdmin: Boolean(data.fundedByAdmin || data.adminFunding),
  }
}

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [filterType, setFilterType] = useState("all")
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null)
  const { currency: preferredCurrency } = useUserPreferences()

  // Replace the useEffect that fetches transactions with this updated version
  useEffect(() => {
    const fetchTransactions = async () => {
      // Get current user (either hardcoded or Firebase)
      const user = getCurrentUser()

      if (!user) {
        setLoading(false)
        return
      }

      try {
          // Try with ordered query first
          const transactionsQuery = query(
            collection(db, "transactions"),
            where("userId", "==", user.uid),
            orderBy("date", "desc"),
          )

          try {
            const transactionsSnapshot = await getDocs(transactionsQuery)
            const transactionsList: Transaction[] = []

            transactionsSnapshot.forEach((doc) => {
              transactionsList.push(mapTransactionDoc(doc.id, doc.data()))
            })

            setTransactions(transactionsList)
          } catch (indexError) {
            // If we get an index error, fall back to a simpler query
                      if ((indexError as { code?: string }).code === "failed-precondition") {
              console.log("Falling back to simpler transactions query without ordering")
              const simpleQuery = query(collection(db, "transactions"), where("userId", "==", user.uid))

              const simpleSnapshot = await getDocs(simpleQuery)
              const transactionsList: Transaction[] = []

              simpleSnapshot.forEach((doc) => {
                transactionsList.push(mapTransactionDoc(doc.id, doc.data()))
              })

              // Sort manually since we can't use orderBy
              transactionsList.sort((a, b) => b.date.getTime() - a.date.getTime())
              setTransactions(transactionsList)
            } else {
              throw indexError // Re-throw if it's not an index error
            }
          }
        } catch (error) {
          console.error("Error fetching transactions:", error)
        } finally {
          setLoading(false)
        }
    }

    fetchTransactions()
  }, [])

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

  const filteredTransactions = transactions
    .filter((transaction) => {
      // Filter by type
      if (filterType !== "all" && transaction.type !== filterType) {
        return false
      }

      // Filter by search term
      if (searchTerm && !transaction.description.toLowerCase().includes(searchTerm.toLowerCase())) {
        return false
      }

      return true
    })
    .sort((a, b) => b.date.getTime() - a.date.getTime()) // Sort by date, newest first

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Transactions</h1>
        <p className="text-muted-foreground">View and search your transaction history</p>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search transactions..."
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <AppSelect
          value={filterType}
          onValueChange={setFilterType}
          triggerClassName="w-[180px]"
          placeholder="Filter by type"
          options={[
            { value: "all", label: "All Transactions" },
            { value: "deposit", label: "Deposits" },
            { value: "withdrawal", label: "Withdrawals" },
          ]}
        />
      </div>

      {filteredTransactions.length > 0 ? (
        <div className="grid gap-2 md:hidden">
          {filteredTransactions.map((transaction) => {
            const isCredit = transaction.type === "deposit"
            const isPending = transaction.status === "pending"
            return (
              <button
                key={transaction.id}
                type="button"
                onClick={() => setSelectedTransaction(transaction)}
                className="flex w-full items-center gap-3 rounded-xl border bg-card p-3 text-left transition hover:bg-muted/50 active:scale-[0.995]"
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    isPending
                      ? "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                      : isCredit
                        ? "bg-green-100 text-green-600 dark:bg-green-950 dark:text-green-400"
                        : "bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400"
                  }`}
                >
                  {isPending ? (
                    <Clock className="h-4 w-4" />
                  ) : isCredit ? (
                    <ArrowDownLeft className="h-4 w-4" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{transaction.description || "Transaction"}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatDate(transaction.date)} · {transaction.status}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p
                    className={`text-sm font-semibold ${
                      isPending
                        ? "text-blue-600 dark:text-blue-400"
                        : isCredit
                          ? "text-green-600 dark:text-green-400"
                          : "text-foreground"
                    }`}
                  >
                    {isCredit ? "+" : "-"}
                    {formatCurrency(transaction.amount, transaction.currency)}
                  </p>
                  <p className="text-[10px] text-muted-foreground">View receipt</p>
                </div>
              </button>
            )
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground md:hidden">
          No transactions found
        </div>
      )}

      <div className="hidden rounded-xl border md:block">
        <div className="relative w-full overflow-auto">
          <table className="w-full caption-bottom text-sm">
            <thead className="[&_tr]:border-b">
              <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Type</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Description</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Date</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Status</th>
                <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Amount</th>
              </tr>
            </thead>
            <tbody className="[&_tr:last-child]:border-0">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-muted-foreground">
                    No transactions found
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((transaction) => (
                  <tr
                    key={transaction.id}
                    onClick={() => setSelectedTransaction(transaction)}
                    className="cursor-pointer border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted"
                  >
                    <td className="p-4 align-middle">
                      <div
                        className={`inline-flex items-center justify-center rounded-full p-1 ${
                          transaction.status === "pending"
                            ? "bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-400"
                            : transaction.type === "deposit"
                              ? "bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-400"
                              : "bg-red-100 text-red-600 dark:bg-red-900 dark:text-red-400"
                        }`}
                      >
                        {transaction.status === "pending" ? (
                          <Clock className="h-4 w-4" />
                        ) : transaction.type === "deposit" ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>
                    </td>
                    <td className="p-4 align-middle">{transaction.description}</td>
                    <td className="p-4 align-middle">{formatDate(transaction.date)}</td>
                    <td className="p-4 align-middle">
                      {transaction.status === "pending" ? (
                        <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                          Transaction in Progress
                        </Badge>
                      ) : transaction.status === "completed" ? (
                        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                          Completed
                        </Badge>
                      ) : transaction.status === "frozen" ? (
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                          Frozen
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-gray-50 text-gray-700 border-gray-200">
                          {transaction.status.charAt(0).toUpperCase() + transaction.status.slice(1)}
                        </Badge>
                      )}
                    </td>
                    <td
                      className={`p-4 align-middle text-right font-medium ${
                        transaction.type === "deposit" && transaction.status !== "pending"
                          ? "text-green-600 dark:text-green-400"
                          : transaction.status === "pending"
                            ? "text-blue-600 dark:text-blue-400"
                            : ""
                      }`}
                    >
                      {transaction.type === "deposit" ? "+" : "-"}
                      {formatCurrency(transaction.amount, transaction.currency)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedTransaction ? (
        <ReceiptModal
          open={!!selectedTransaction}
          onOpenChange={(open) => {
            if (!open) setSelectedTransaction(null)
          }}
          {...buildReceiptFromTransaction(selectedTransaction, {
            recipientFallback: getCurrentUser()?.displayName || "Account holder",
          })}
        />
      ) : null}
    </div>
  )
}
