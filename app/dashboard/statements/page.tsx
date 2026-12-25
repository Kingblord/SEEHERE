"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { AppSelect } from "@/components/ui/app-shell"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { FileText, Download, Calendar } from "lucide-react"
import { db } from "@/lib/firebase"
import { collection, query, where, getDocs } from "firebase/firestore"

// Import our auth utility
import { getCurrentUser } from "@/lib/auth-utils"

interface Account {
  id: string
  accountType: string
  accountNumber: string
}

interface Statement {
  id: string
  accountId: string
  month: string
  year: string
  fileName: string
  createdAt: Date
  downloadUrl: string
}

export default function StatementsPage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [statements, setStatements] = useState<Statement[]>([])
  const [selectedAccount, setSelectedAccount] = useState("")
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString())
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const years = Array.from({ length: 5 }, (_, i) => (new Date().getFullYear() - i).toString())
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ]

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
          })
        })

        setAccounts(accountsList)
        if (accountsList.length > 0) {
          setSelectedAccount(accountsList[0].id)
        }
      } catch (error) {
        console.error("Error fetching accounts:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchAccounts()
  }, [])

  useEffect(() => {
    const fetchStatements = async () => {
      if (!selectedAccount) return

      try {
        // Fetch statements from Firestore
        const statementsQuery = query(
          collection(db, "statements"),
          where("accountId", "==", selectedAccount),
          where("year", "==", selectedYear),
        )
        const statementsSnapshot = await getDocs(statementsQuery)
        const statementsList: Statement[] = []

        statementsSnapshot.forEach((doc) => {
          const data = doc.data()
          statementsList.push({
            id: doc.id,
            accountId: data.accountId,
            month: data.month,
            year: data.year,
            fileName: data.fileName,
            createdAt: data.createdAt?.toDate() || new Date(),
            downloadUrl: data.downloadUrl || "#",
          })
        })

        setStatements(statementsList)
      } catch (error) {
        console.error("Error fetching statements:", error)
        setStatements([])
      }
    }

    fetchStatements()
  }, [selectedAccount, selectedYear])

  // Update the generateStatement function to use our auth utility
  const generateStatement = async () => {
    setGenerating(true)
    setError("")
    setSuccess("")

    try {
      // Get current user (either hardcoded or Firebase)
      const user = getCurrentUser()
      if (!user) throw new Error("User not authenticated")

      // In a real implementation, this would generate a PDF statement
      // and save it to Firestore with a download URL
      await new Promise((resolve) => setTimeout(resolve, 2000))

      const currentMonth = new Date().getMonth()
      const currentMonthName = months[currentMonth]

      setSuccess(
        `Statement generation initiated for ${currentMonthName} ${selectedYear}. You will be notified when it's ready.`,
      )
    } catch (error) {
      console.error("Error generating statement:", error)
      setError("Failed to generate statement. Please try again.")
    } finally {
      setGenerating(false)
    }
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

  const formatAccountNumber = (accountNumber?: string) => {
    const value = typeof accountNumber === "string" ? accountNumber.trim() : ""
    if (!value) return "•••• —"
    return `•••• ${value.slice(-4)}`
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
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Account Statements</h1>
        <p className="text-muted-foreground">View and download your account statements</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {success && (
        <Alert className="bg-green-50 text-green-800 border-green-200">
          <AlertDescription>{success}</AlertDescription>
        </Alert>
      )}

      {accounts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-16 w-16 text-slate-400 mb-4" />
            <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-300 mb-2">No Accounts Found</h3>
            <p className="text-slate-500 dark:text-slate-400 text-center">
              You need to have at least one account to generate statements.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Generate Statement</CardTitle>
              <CardDescription>Create a new statement for your account</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="account">Account</Label>
                  <AppSelect
                    value={selectedAccount}
                    onValueChange={setSelectedAccount}
                    triggerId="account"
                    placeholder="Select account"
                    options={accounts.map((account) => ({
                      value: account.id,
                      label: `${getAccountTypeLabel(account.accountType)} (${formatAccountNumber(account.accountNumber)})`,
                    }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="year">Year</Label>
                  <AppSelect
                    value={selectedYear}
                    onValueChange={setSelectedYear}
                    triggerId="year"
                    placeholder="Select year"
                    options={years.map((year) => ({ value: year, label: year }))}
                  />
                </div>
                <div className="flex items-end">
                  <Button onClick={generateStatement} disabled={generating || !selectedAccount}>
                    {generating ? "Generating..." : "Generate Statement"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Available Statements</CardTitle>
              <CardDescription>Download your account statements</CardDescription>
            </CardHeader>
            <CardContent>
              {statements.length === 0 ? (
                <div className="text-center py-6">
                  <FileText className="mx-auto h-12 w-12 text-muted-foreground opacity-50" />
                  <p className="mt-2 text-muted-foreground">
                    No statements available for the selected account and year
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">Generate a statement to get started</p>
                </div>
              ) : (
                <div className="rounded-md border">
                  <div className="relative w-full overflow-auto">
                    <table className="w-full caption-bottom text-sm">
                      <thead className="[&_tr]:border-b">
                        <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                          <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                            Statement
                          </th>
                          <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Date</th>
                          <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody className="[&_tr:last-child]:border-0">
                        {statements.map((statement) => (
                          <tr
                            key={statement.id}
                            className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted"
                          >
                            <td className="p-4 align-middle">
                              <div className="flex items-center gap-2">
                                <FileText className="h-4 w-4 text-muted-foreground" />
                                <span>
                                  {statement.month} {statement.year} Statement
                                </span>
                              </div>
                            </td>
                            <td className="p-4 align-middle">
                              <div className="flex items-center gap-2">
                                <Calendar className="h-4 w-4 text-muted-foreground" />
                                <span>
                                  {new Date(statement.createdAt).toLocaleDateString("en-US", {
                                    month: "long",
                                    day: "numeric",
                                    year: "numeric",
                                  })}
                                </span>
                              </div>
                            </td>
                            <td className="p-4 align-middle text-right">
                              <Button variant="outline" size="sm" asChild>
                                <a href={statement.downloadUrl} download={statement.fileName}>
                                  <Download className="mr-2 h-4 w-4" />
                                  Download
                                </a>
                              </Button>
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
        </>
      )}
    </div>
  )
}
