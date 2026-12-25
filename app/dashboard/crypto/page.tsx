"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { PlusCircle, Wallet, RefreshCw } from "lucide-react"
import { db } from "@/lib/firebase"
import { safeGetDoc } from "@/lib/safe-doc"
import { doc, collection, query, where, getDocs } from "firebase/firestore"
import { TokenCard } from "@/components/crypto/token-card"
import { CreateWalletDialog } from "@/components/crypto/create-wallet-dialog"
import { ReceiveDialog } from "@/components/crypto/receive-dialog"
import { SendDialog } from "@/components/crypto/send-dialog"
import ExchangeDialog from "@/components/crypto/exchange-dialog"
import { useSupportedTokens, getTokenUsdPrice } from "@/lib/crypto/crypto-tokens"
import type { ActionFee } from "@/lib/action-fees"
import { useFirebase } from "@/lib/firebase-context"
import { getCryptoLogo, preloadCryptoLogos } from "@/lib/crypto/crypto-logos"

// Import our auth utility
import { getCurrentUser } from "@/lib/auth-utils"

interface TokenData {
  symbol: string
  name: string
  logoUrl: string
  price: number
  balance: number
  address?: string
}

interface CryptoTransaction {
  id: string
  type: string
  token: string
  amount: number
  date: Date
  status: string
  description: string
  feeAmount?: number
  feeToken?: string
}

export default function CryptoPage() {
  const { userData } = useFirebase()
  const { tokens: supportedTokenList, prices, refreshPrices } = useSupportedTokens()
  const [hasWallet, setHasWallet] = useState(false)
  const [tokens, setTokens] = useState<TokenData[]>([])
  const [walletData, setWalletData] = useState<Record<string, { balance?: number; address?: string }> | null>(null)
  const [transactions, setTransactions] = useState<CryptoTransaction[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedToken, setSelectedToken] = useState<TokenData | null>(null)
  const [isCreateWalletOpen, setIsCreateWalletOpen] = useState(false)
  const [isReceiveOpen, setIsReceiveOpen] = useState(false)
  const [isSendOpen, setIsSendOpen] = useState(false)
  const [isExchangeOpen, setIsExchangeOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
    const [exchangeFee, setExchangeFee] = useState<ActionFee | null>(null)
    const [feeLoaded, setFeeLoaded] = useState(false)

  // Fetch wallet data and crypto transactions
    useEffect(() => {
      preloadCryptoLogos()
      const fetchWalletAndTransactions = async () => {
        // Get current user (either hardcoded or Firebase)
        const user = getCurrentUser()
        if (!user) {
          setLoading(false)
          return
        }

        try {
          // Check if user has a crypto wallet
          let walletSnapshot
          try {
            walletSnapshot = await safeGetDoc(doc(db, "cryptoWallets", user.uid), "cryptoWallets")
          } catch (walletErr) {
            console.warn("Error fetching crypto wallet, retrying:", walletErr)
            walletSnapshot = null
          }

          if (walletSnapshot?.exists()) {
            setHasWallet(true)
            const wallet = walletSnapshot.data()!
            setWalletData(wallet)

          // Fetch crypto transactions with individual error handling
          const transactionsQuery = query(collection(db, "cryptoTransactions"), where("userId", "==", user.uid))
          let transactionsSnapshot
          try {
            transactionsSnapshot = await getDocs(transactionsQuery)
          } catch (err) {
            console.warn("Error fetching crypto transactions, trying fallback:", err)
            transactionsSnapshot = null
          }

          const transactionsList: CryptoTransaction[] = []

          if (transactionsSnapshot) {
            transactionsSnapshot.forEach((doc) => {
              try {
                const data = doc.data()
                transactionsList.push({
                  id: doc.id,
                  type: data.type || "receive",
                  token: data.token || "BTC",
                  amount: Number(data.amount) || 0,
                  date: data.date?.toDate?.() || data.createdAt?.toDate?.() || new Date(),
                  status: data.status || "completed",
                  description: data.description || "",
                  feeAmount: Number(data.feeAmount) || 0,
                  feeToken: data.feeToken || "",
                })
              } catch (docErr) {
                console.warn("Skipping corrupted crypto transaction document:", doc.id, docErr)
              }
            })
          }

          // Sort transactions by date (newest first)
          transactionsList.sort((a, b) => b.date.getTime() - a.date.getTime())
          setTransactions(transactionsList)
        }
      } catch (error) {
        console.error("Error fetching wallet data:", error)
      } finally {
        setLoading(false)
      }
    }

      fetchWalletAndTransactions()
  }, [])

  // Sync tokens from supported tokens + prices + wallet data
  useEffect(() => {
    if (!supportedTokenList.length) return
    const mapped: TokenData[] = supportedTokenList.map((t) => ({
      symbol: t.symbol,
      name: t.name,
      logoUrl: getCryptoLogo(t.symbol),
      price: getTokenUsdPrice(prices, t.coingeckoId),
      balance: walletData?.[t.symbol.toLowerCase()]?.balance || 0,
      address: walletData?.[t.symbol.toLowerCase()]?.address || "",
    }))
    setTokens(mapped)
  }, [supportedTokenList, prices, walletData])

      // Load the admin-configured exchange fee for the rules card.
      useEffect(() => {
        let mounted = true
        const loadExchangeFee = async () => {
          try {
            const feeModule = await import("@/lib/action-fees")
            const fees = await feeModule.loadActionFees()
            if (!mounted) return
            setExchangeFee(feeModule.getActionFee(fees, "feeExchange"))
          } catch (feeError) {
            console.error("Error loading exchange fee:", feeError)
            if (mounted) setExchangeFee(null)
          } finally {
            if (mounted) setFeeLoaded(true)
          }
        }
        loadExchangeFee()
        return () => {
          mounted = false
        }
      }, [])

  const handleCreateWallet = async () => {
    setIsCreateWalletOpen(true)
  }

  const handleRefreshPrices = async () => {
    setRefreshing(true)
    try {
      await refreshPrices()
    } catch (error) {
      console.error("Error refreshing prices:", error)
    } finally {
      setRefreshing(false)
    }
  }

  const handleReceive = (token: TokenData) => {
    setSelectedToken(token)
    setIsReceiveOpen(true)
  }

  const handleSend = (token: TokenData) => {
    setSelectedToken(token)
    setIsSendOpen(true)
  }

  const handleExchange = (token: TokenData) => {
    setSelectedToken(token)
    setIsExchangeOpen(true)
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    )
  }

  // Check if account is disabled
  if (userData?.isDisabled) {
    return (
      <div className="flex flex-col gap-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Crypto Wallet</h1>
            <p className="text-muted-foreground">Manage your crypto assets</p>
          </div>
        </div>

        <Card className="border-red-500/20 bg-red-500/5">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Wallet className="mr-2 h-5 w-5 text-red-500" />
              Account Disabled
            </CardTitle>
            <CardDescription>Your account has been disabled by an administrator</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="mb-4">
              Your account has been disabled. Please contact support to restore access to your crypto wallet.
            </p>
            <Button onClick={() => (window.location.href = "/dashboard/support")}>Contact Support</Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8 p-8 bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 min-h-screen">
      <div className="flex items-center justify-between p-6 bg-gradient-to-r from-white/80 to-blue-50/80 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Crypto Wallet</h1>
          <p className="text-muted-foreground">Manage your crypto assets</p>
        </div>
        <div className="flex gap-2">
          {hasWallet ? (
            <Button variant="outline" size="sm" onClick={handleRefreshPrices} disabled={refreshing}>
              <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              {refreshing ? "Refreshing..." : "Refresh Prices"}
            </Button>
          ) : (
            <Button onClick={handleCreateWallet}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Create Crypto Wallet
            </Button>
          )}
        </div>
      </div>

      {!hasWallet ? (
        <Card className="border-dashed border-2 border-blue-200 bg-gradient-to-br from-white/90 to-blue-50/50 backdrop-blur-sm shadow-xl">
          <CardHeader>
            <CardTitle>Get Started with Crypto</CardTitle>
            <CardDescription>Create a crypto wallet to start trading digital assets</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center py-8">
            <Wallet className="h-16 w-16 mb-4 text-muted-foreground" />
            <p className="text-center max-w-md mb-4">
                          Create a secure wallet to buy, sell, send, and receive cryptocurrencies. Your wallet will support{" "}
                          {supportedTokenList.filter((t) => t.enabled).map((t) => t.name).join(", ")}.
            </p>
            <Button onClick={handleCreateWallet}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Create Crypto Wallet
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Tabs defaultValue="wallet" className="w-full">
            <TabsList>
              <TabsTrigger value="wallet">My Wallet</TabsTrigger>
              <TabsTrigger value="transactions">Transaction History</TabsTrigger>
            </TabsList>
            <TabsContent value="wallet" className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                {tokens.map((token) => (
                  <TokenCard
                    key={token.symbol}
                    token={token}
                    onReceive={() => handleReceive(token)}
                    onSend={() => handleSend(token)}
                    onExchange={() => handleExchange(token)}
                  />
                ))}
              </div>

              <Card className="bg-gradient-to-br from-white/90 to-amber-50/50 backdrop-blur-sm border border-amber-200/50 shadow-lg">
                <CardHeader>
                  <CardTitle>Crypto Exchange Rules</CardTitle>
                  <CardDescription>Important information about exchanges and fees</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Alert>
                    <AlertDescription>
                      <ul className="list-disc pl-5 space-y-1">
                        <li>
                                        <strong>Exchange Fee:</strong>{" "}
                                        {feeLoaded
                                          ? exchangeFee
                                            ? `${exchangeFee.amount} ${exchangeFee.chargeInCrypto ? exchangeFee.cryptoToken || "ETH" : "USD"} per exchange`
                                            : "No exchange fee currently applies"
                                          : "Loading…"}
                                      </li>
                                      <li>
                                        <strong>Fee Payment:</strong> Exchange fees are paid{" "}
                                        {exchangeFee ? `in ${exchangeFee.cryptoToken || "ETH"}` : "in ETH or BNB"} — you must hold the
                                        required token in your wallet to exchange or sell crypto to your bank account.
                                      </li>
                                      <li>
                                        <strong>Sell to Bank:</strong> Convert crypto straight to USD in your CapitalBridge account from
                                        the Exchange dialog.
                                      </li>
                                      <li>
                                        <strong>Min Exchange Amount:</strong> $250,000
                                      </li>
                                      <li>
                                        <strong>Max Exchange Amount:</strong> $100,000,000 per transaction
                                      </li>
                                    </ul>
                                  </AlertDescription>
                                </Alert>
                              </CardContent>
                            </Card>
            </TabsContent>

            <TabsContent value="transactions" className="space-y-4">
              <Card className="bg-gradient-to-br from-white/90 to-slate-50/50 backdrop-blur-sm border border-slate-200/50 shadow-lg">
                <CardHeader>
                  <CardTitle>Transaction History</CardTitle>
                  <CardDescription>Your recent crypto transactions</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="rounded-md border">
                    <div className="relative w-full overflow-auto">
                      <table className="w-full caption-bottom text-sm">
                        <thead className="[&_tr]:border-b">
                          <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                            <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Type</th>
                            <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                              Token
                            </th>
                            <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Date</th>
                            <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                              Status
                            </th>
                            <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Fee</th>
                            <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">
                              Amount
                            </th>
                          </tr>
                        </thead>
                        <tbody className="[&_tr:last-child]:border-0">
                          {transactions.length === 0 ? (
                            <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                              <td colSpan={6} className="p-4 text-center text-muted-foreground">
                                No transactions found. Start by sending or receiving crypto.
                              </td>
                            </tr>
                          ) : (
                            transactions.map((transaction) => (
                              <tr
                                key={transaction.id}
                                className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted"
                              >
                                <td className="p-4 align-middle capitalize">{transaction.type}</td>
                                <td className="p-4 align-middle">{transaction.token}</td>
                                <td className="p-4 align-middle">
                                  {transaction.date.toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  })}
                                </td>
                                <td className="p-4 align-middle">
                                  <span
                                    className={`rounded-md px-1.5 py-0.5 text-xs font-medium ${
                                      transaction.status === "completed"
                                        ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300"
                                        : transaction.status === "pending"
                                          ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300"
                                          : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300"
                                    }`}
                                  >
                                    {(transaction.status || "completed").charAt(0).toUpperCase() +
                                      (transaction.status || "completed").slice(1)}
                                  </span>
                                </td>
                                <td className="p-4 align-middle">
                                  {(Number(transaction.feeAmount) || 0) > 0
                                    ? `${(Number(transaction.feeAmount) || 0).toFixed(8)} ${transaction.feeToken || "ETH"}`
                                    : "-"}
                                </td>
                                <td className="p-4 align-middle text-right font-medium">
                                  {(Number(transaction.amount) || 0).toLocaleString("en-US", {
                                    maximumFractionDigits: 8,
                                  })}{" "}
                                  {transaction.token}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}

      <CreateWalletDialog
        open={isCreateWalletOpen}
        onOpenChange={setIsCreateWalletOpen}
        onSuccess={() => {
          setHasWallet(true)
          window.location.reload()
        }}
      />

      {selectedToken && (
        <>
          <ReceiveDialog open={isReceiveOpen} onOpenChange={setIsReceiveOpen} token={selectedToken} />

          <SendDialog
            open={isSendOpen}
            onOpenChange={setIsSendOpen}
            token={selectedToken}
            tokens={tokens}
            onSuccess={() => {
              // Refresh token balances after a successful transfer
              window.location.reload()
            }}
          />

          <ExchangeDialog
            open={isExchangeOpen}
            onOpenChange={setIsExchangeOpen}
            token={selectedToken}
            tokens={tokens}
            onSuccess={() => {
              // Refresh token balances after a successful exchange
              window.location.reload()
            }}
          />
        </>
      )}
    </div>
  )
}
