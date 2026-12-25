"use client"

import type React from "react"
import { useState, useEffect, useCallback } from "react"
import { AppModal, AppSelect } from "@/components/ui/app-shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertCircle, Landmark, Loader2 } from "lucide-react"
import { useToast } from "@/components/ui/use-toast"
import { db } from "@/lib/firebase"
import {
  addDoc,
  collection,
  doc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore"
import { getCurrentUser } from "@/lib/auth-utils"
import { sendCryptoTransactionAlert } from "@/lib/email-service"
import type { ActionFee } from "@/lib/action-fees"

interface TokenData {
  symbol: string
  name: string
  logoUrl: string
  price: number
  balance: number
  address?: string
}

interface ExchangeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  token: TokenData
  tokens: TokenData[]
  onSuccess: () => void
}

/** "To" destination that converts crypto straight to USD in the customer's bank account. */
const BANK_DESTINATION = "BANK_USD"

function formatFeeLabel(fee: ActionFee): string {
  if (fee.chargeInCrypto) return `${fee.amount} ${fee.cryptoToken || "ETH"}`
  return `$${fee.amount.toFixed(2)}`
}

const ExchangeDialog: React.FC<ExchangeDialogProps> = ({ open, onOpenChange, token, tokens, onSuccess }) => {
  const [fromTokenSymbol, setFromTokenSymbol] = useState(token.symbol)
  const [toTokenSymbol, setToTokenSymbol] = useState("")
  const [fromAmount, setFromAmount] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [exchangeFee, setExchangeFee] = useState<ActionFee | null>(null)
  const { toast } = useToast()

  const loadFee = useCallback(async () => {
    try {
      const feeModule = await import("@/lib/action-fees")
      const fees = await feeModule.loadActionFees()
      setExchangeFee(feeModule.getActionFee(fees, "feeExchange"))
    } catch (feeError) {
      console.error("Error loading exchange fee:", feeError)
      setExchangeFee(null)
    }
  }, [])

  useEffect(() => {
    setFromTokenSymbol(token.symbol)
    const defaultTo = tokens.find((t) => t.symbol !== token.symbol)
    setToTokenSymbol(defaultTo ? defaultTo.symbol : "")
    setFromAmount("")
    setError(null)
  }, [token, tokens])

  useEffect(() => {
    if (open) loadFee()
  }, [open, loadFee])

  const fromToken = tokens.find((t) => t.symbol === fromTokenSymbol) || token
  const isSell = toTokenSymbol === BANK_DESTINATION
  const toToken = isSell ? null : tokens.find((t) => t.symbol === toTokenSymbol)

  const amount = Number.parseFloat(fromAmount) || 0
  const feeTokenSymbol = exchangeFee?.chargeInCrypto ? exchangeFee.cryptoToken || "ETH" : null
  const feeTokenBalance = feeTokenSymbol
    ? tokens.find((t) => t.symbol === feeTokenSymbol)?.balance || 0
    : Number.POSITIVE_INFINITY
  const feeAffordable = !exchangeFee || !exchangeFee.chargeInCrypto || feeTokenBalance >= exchangeFee.amount

  const toAmount = isSell
    ? amount * fromToken.price
    : toToken && toToken.price > 0
      ? (amount * fromToken.price) / toToken.price
      : 0

  const handleExchange = async () => {
    const user = getCurrentUser()
    if (!user) return

    if (!fromTokenSymbol || !toTokenSymbol || (!toToken && !isSell)) {
      toast({
        title: "Error",
        description: "Please select a destination.",
        variant: "destructive",
      })
      return
    }

    if (!isSell && fromTokenSymbol === toTokenSymbol) {
      toast({
        title: "Error",
        description: "From and To tokens must be different.",
        variant: "destructive",
      })
      return
    }

    if (isNaN(amount) || amount <= 0) {
      toast({
        title: "Error",
        description: "Please enter a valid amount.",
        variant: "destructive",
      })
      return
    }

    if (amount > fromToken.balance) {
      setError(`Insufficient ${fromToken.symbol} balance`)
      return
    }

    if (exchangeFee && exchangeFee.chargeInCrypto && feeTokenBalance < exchangeFee.amount) {
      setError(
        `You need at least ${exchangeFee.amount} ${exchangeFee.cryptoToken || "ETH"} in your wallet to pay the exchange fee.`,
      )
      return
    }

    setLoading(true)
    setError(null)

    try {
      // Resolve the fiat account up-front when selling to the bank.
      let fiatAccountId: string | null = null
      if (isSell) {
        const accounts = await getDocs(query(collection(db, "accounts"), where("userId", "==", user.uid)))
        if (accounts.empty) {
          setError("No bank account found to credit. Create a bank account first.")
          setLoading(false)
          return
        }
        const primary = accounts.docs.find((entry) => {
          const data = entry.data()
          return typeof data.accountType === "string" && data.accountType.toLowerCase().includes("check")
        })
        fiatAccountId = (primary ?? accounts.docs[0]).id
      }

      // Charge the admin-configured exchange fee first (ETH/BNB or bank balance).
      const routeLabel = isSell ? `${fromTokenSymbol} → USD` : `${fromTokenSymbol} → ${toTokenSymbol}`
      let feeAmountPaid = 0
      let feeTokenPaid = fromTokenSymbol
      if (exchangeFee) {
        const feeModule = await import("@/lib/action-fees")
        const feeResult = exchangeFee.chargeInCrypto
          ? await feeModule.chargeFeeFromCrypto({
              userId: user.uid,
              fee: exchangeFee,
              description: `Crypto exchange fee (${routeLabel})`,
            })
          : await feeModule.chargeFeeFromBalance({
              userId: user.uid,
              fee: exchangeFee,
              description: `Crypto exchange fee (${routeLabel})`,
            })
        if (feeResult.error) {
          setError(feeResult.error)
          setLoading(false)
          return
        }
        feeAmountPaid = exchangeFee.amount
        feeTokenPaid = exchangeFee.chargeInCrypto ? exchangeFee.cryptoToken || "ETH" : exchangeFee.currency
      }

      if (isSell) {
        // Sell to bank: credit the fiat account with the USD equivalent.
        await updateDoc(doc(db, "accounts", fiatAccountId!), { balance: increment(toAmount) })
        await addDoc(collection(db, "transactions"), {
          userId: user.uid,
          accountId: fiatAccountId,
          type: "deposit",
          category: "crypto_conversion",
          amount: toAmount,
          description: `Converted ${amount} ${fromTokenSymbol} to USD ($${toAmount.toFixed(2)})`,
          status: "completed",
          createdAt: serverTimestamp(),
        })
        await addDoc(collection(db, "cryptoTransactions"), {
          userId: user.uid,
          type: "sell",
          token: "USD",
          fromToken: fromTokenSymbol,
          amount: toAmount,
          fromAmount: amount,
          date: serverTimestamp(),
          status: "completed",
          description: `Sold ${amount} ${fromTokenSymbol} for $${toAmount.toFixed(2)}`,
          feeAmount: feeAmountPaid,
          feeToken: feeTokenPaid,
        })
      } else {
        // Crypto to crypto: move balances inside the wallet.
        const walletRef = doc(db, "cryptoWallets", user.uid)
        const updates: { [key: string]: number } = {}
        updates[fromTokenSymbol.toLowerCase() + ".balance"] = fromToken.balance - amount
        updates[toTokenSymbol.toLowerCase() + ".balance"] = toToken!.balance + toAmount
        await updateDoc(walletRef, updates)
        await addDoc(collection(db, "cryptoTransactions"), {
          userId: user.uid,
          type: "exchange",
          token: toTokenSymbol,
          fromToken: fromTokenSymbol,
          amount: toAmount,
          fromAmount: amount,
          date: serverTimestamp(),
          status: "completed",
          description: `Exchanged ${amount} ${fromTokenSymbol} for ${toAmount.toFixed(8)} ${toTokenSymbol}`,
          feeAmount: feeAmountPaid,
          feeToken: feeTokenPaid,
        })
      }

      try {
        if (user.email) {
          await sendCryptoTransactionAlert(user.email, user.uid, {
            type: isSell ? "sell" : "exchange",
            token: routeLabel,
            amount,
            timestamp: new Date(),
            status: "completed",
            fee: feeAmountPaid,
            feeToken: feeTokenPaid,
          })
        }
      } catch (emailError) {
        console.error("Error sending transaction alert:", emailError)
      }

      toast({
        title: "Success",
        description: isSell
          ? `Successfully converted ${amount} ${fromTokenSymbol} to $${toAmount.toFixed(2)}.`
          : `Successfully exchanged ${amount} ${fromTokenSymbol} for ${toAmount.toFixed(8)} ${toTokenSymbol}.`,
      })
      onSuccess()
      onOpenChange(false)
    } catch (exchangeError) {
      console.error("Error exchanging crypto:", exchangeError)
      setError("Failed to exchange. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const destinationOptions = [
    {
      value: BANK_DESTINATION,
      label: "Bank Account (USD)",
      description: "Convert crypto straight to USD",
      icon: <Landmark className="h-4 w-4" />,
    },
    ...tokens.map((t) => ({
      value: t.symbol,
      label: `${t.name} (${t.symbol})`,
    })),
  ]

  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={isSell ? "Sell to Bank" : "Exchange Tokens"}
      description={
        exchangeFee
          ? `A ${formatFeeLabel(exchangeFee)} exchange fee applies, paid from your ${exchangeFee.chargeInCrypto ? exchangeFee.cryptoToken + " wallet" : "bank balance"}.`
          : "Exchange tokens or convert crypto to USD in your bank account."
      }
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} type="button">
            Cancel
          </Button>
          <Button onClick={handleExchange} disabled={loading || !feeAffordable}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {loading ? "Processing..." : isSell ? "Sell to Bank" : "Exchange"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 py-4">
        <div className="grid grid-cols-4 items-center gap-4">
          <Label htmlFor="exchange-from">From</Label>
          <div className="col-span-3">
            <AppSelect
              value={fromTokenSymbol}
              onValueChange={setFromTokenSymbol}
              placeholder="Select"
              options={tokens.map((t) => ({ value: t.symbol, label: `${t.name} (${t.symbol})` }))}
            />
          </div>
        </div>
        <div className="grid grid-cols-4 items-center gap-4">
          <Label htmlFor="exchange-to">To</Label>
          <div className="col-span-3">
            <AppSelect
              value={toTokenSymbol}
              onValueChange={setToTokenSymbol}
              placeholder="Select"
              options={destinationOptions}
            />
          </div>
        </div>
        <div className="grid grid-cols-4 items-center gap-4">
          <Label htmlFor="exchange-amount">Amount</Label>
          <div className="col-span-3">
            <Input
              id="exchange-amount"
              value={fromAmount}
              onChange={(e) => setFromAmount(e.target.value)}
              type="number"
              placeholder="0.00"
            />
          </div>
        </div>

        {amount > 0 && (toToken || isSell) && (
          <div className="rounded-md bg-muted p-4">
            <div className="flex justify-between text-sm">
              <span>You send:</span>
              <span>
                {amount.toFixed(8)} {fromTokenSymbol}
              </span>
            </div>
            {exchangeFee ? (
              <div className="flex justify-between text-sm mt-1">
                <span>Fee ({formatFeeLabel(exchangeFee)}):</span>
                <span>
                  {exchangeFee.chargeInCrypto
                    ? `${exchangeFee.amount} ${exchangeFee.cryptoToken || "ETH"}`
                    : `$${exchangeFee.amount.toFixed(2)}`}
                </span>
              </div>
            ) : (
              <div className="flex justify-between text-sm mt-1">
                <span>Fee:</span>
                <span>No fee configured</span>
              </div>
            )}
            <div className="flex justify-between text-sm mt-1">
              <span>You receive:</span>
              <span>{isSell ? `$${toAmount.toFixed(2)}` : `${toAmount.toFixed(8)} ${toTokenSymbol}`}</span>
            </div>
          </div>
        )}

        {exchangeFee && exchangeFee.chargeInCrypto && feeTokenBalance < exchangeFee.amount && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              You need at least {exchangeFee.amount} {exchangeFee.cryptoToken || "ETH"} in your wallet to pay the exchange
              fee. You currently hold {feeTokenBalance.toFixed(6)} {exchangeFee.cryptoToken || "ETH"}.
            </AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </div>
    </AppModal>
  )
}

export default ExchangeDialog