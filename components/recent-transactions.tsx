"use client"

import { useEffect, useState } from "react"
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Clock } from "lucide-react"
import { db } from "@/lib/firebase"
import { collection, query, where, orderBy, limit, getDocs } from "firebase/firestore"
import { formatCompactCurrency, useUserPreferences } from "@/lib/user-preferences"
import { getCurrentUser } from "@/lib/auth-utils"
import { ReceiptModal, buildReceiptFromTransaction } from "@/components/receipts/receipt-shell"

interface Transaction {
  id: string
  type: string
  amount: number
  currency: string
  description: string
  date: Date | null
  status: string
  reference?: string
  senderName?: string
  senderAccountNumber?: string
  fromAccountNumber?: string
  accountNumber?: string
  userName?: string
  userEmail?: string
  recipientName?: string
  recipientAccount?: string
  fundedByAdmin?: boolean
}

const INCOMING_TYPES = new Set(["deposit", "credit", "funding"])
const PENDING_TYPES = new Set(["pending", "processing"])

function toDate(value: unknown): Date | null {
  if (!value) return null
  if (value instanceof Date) return value
  if (typeof value === "object" && value !== null && "toDate" in value) {
    try {
      return (value as { toDate: () => Date }).toDate()
    } catch {
      return null
    }
  }
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }
  return null
}

function mapTransactionDoc(docId: string, data: Record<string, unknown>): Transaction {
  const type = String(data.type || "transaction").toLowerCase()
  const senderName = (data.senderName as string | undefined)?.trim()
  const isIncoming = INCOMING_TYPES.has(type)
  const rawDescription = (data.description as string | undefined)?.trim()

  return {
    id: docId,
    type,
    amount: Number(data.amount) || 0,
    currency: (data.currency as string) || "USD",
    description:
      rawDescription ||
      (isIncoming
        ? `Received from ${senderName || "external sender"}`
        : type === "withdrawal"
          ? "Transfer out"
          : "Transaction"),
    date: toDate(data.date) || toDate(data.createdAt),
    status: String(data.status || "completed").toLowerCase(),
    reference: (data.reference as string | undefined) || undefined,
    senderName,
    senderAccountNumber: data.senderAccountNumber as string | undefined,
    fromAccountNumber: data.fromAccountNumber as string | undefined,
    accountNumber: data.accountNumber as string | undefined,
    userName: data.userName as string | undefined,
    userEmail: data.userEmail as string | undefined,
    recipientName: data.recipientName as string | undefined,
    recipientAccount: data.recipientAccount as string | undefined,
    fundedByAdmin: Boolean(data.fundedByAdmin || data.adminFunding),
  }
}

export function RecentTransactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Transaction | null>(null)
  const { currency: preferredCurrency } = useUserPreferences()

  useEffect(() => {
    let active = true

    const fetchTransactions = async () => {
      const user = getCurrentUser()
      if (!user) {
        if (active) setLoading(false)
        return
      }

      try {
        const transactionsQuery = query(
          collection(db, "transactions"),
          where("userId", "==", user.uid),
          orderBy("date", "desc"),
          limit(12),
        )

        try {
          const snapshot = await getDocs(transactionsQuery)
          if (!active) return
          setTransactions(snapshot.docs.map((entry) => mapTransactionDoc(entry.id, entry.data())))
        } catch (indexError) {
          if ((indexError as { code?: string }).code !== "failed-precondition") throw indexError

          console.log("Falling back to simpler transactions query without ordering")
          const simpleQuery = query(collection(db, "transactions"), where("userId", "==", user.uid), limit(25))
          const snapshot = await getDocs(simpleQuery)
          if (!active) return
          const list = snapshot.docs.map((entry) => mapTransactionDoc(entry.id, entry.data()))
          list.sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0))
          setTransactions(list)
        }
      } catch (error) {
        console.error("Error fetching transactions:", error)
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchTransactions()
    return () => {
      active = false
    }
  }, [])

  const formatCurrency = (amount: number, currency: string) => {
    return formatCompactCurrency(amount, preferredCurrency || currency)
  }

  const formatDate = (date: Date | null) => {
    if (!date) return "Date unavailable"
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date)
  }

  const recent = transactions.slice(0, 5)

  if (loading) {
    return (
      <div className="flex h-[200px] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
      </div>
    )
  }

  if (recent.length === 0) {
    return (
      <div className="py-6 text-center">
        <p className="text-muted-foreground">No recent transactions</p>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-1">
        {recent.map((transaction) => {
          const isPending = PENDING_TYPES.has(transaction.status)
          const isCredit = INCOMING_TYPES.has(transaction.type)

          return (
            <button
              key={transaction.id}
              type="button"
              onClick={() => setSelected(transaction)}
              className="-mx-2 flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div
                className={`rounded-full p-2 ${
                  isPending
                    ? "bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-400"
                    : isCredit
                      ? "bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-400"
                      : "bg-red-100 text-red-600 dark:bg-red-900 dark:text-red-400"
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
              <div className="min-w-0 flex-1 space-y-1">
                <p className="truncate text-sm font-medium leading-none">
                  {transaction.description}
                  {isPending && (
                    <span className="ml-2 text-xs font-medium text-blue-600">Transaction in Progress</span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">{formatDate(transaction.date)}</p>
              </div>
              <div
                className={`shrink-0 text-sm font-medium ${
                  isCredit && !isPending
                    ? "text-green-600 dark:text-green-400"
                    : isPending
                      ? "text-blue-600 dark:text-blue-400"
                      : "text-foreground"
                }`}
              >
                {isCredit ? "+" : "-"}
                {formatCurrency(transaction.amount, transaction.currency)}
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
            </button>
          )
        })}
      </div>

      {selected ? (
        <ReceiptModal
          open={!!selected}
          onOpenChange={(open) => {
            if (!open) setSelected(null)
          }}
          {...buildReceiptFromTransaction(selected, {
            recipientFallback: getCurrentUser()?.displayName || "Account holder",
          })}
        />
      ) : null}
    </>
  )
}
