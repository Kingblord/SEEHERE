"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { AppModal } from "@/components/ui/app-shell"
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, AlertCircle } from "lucide-react"
import { db } from "@/lib/firebase"
import { doc, updateDoc, addDoc, collection, serverTimestamp } from "firebase/firestore"
import { getCurrentUser } from "@/lib/auth-utils"
import { calculateTransactionFee } from "@/lib/crypto/crypto-api"
import { sendCryptoTransactionAlert } from "@/lib/email-service"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"

interface TokenData {
  symbol: string
  name: string
  logoUrl: string
  price: number
  balance: number
  address?: string
}

interface SendDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  token: TokenData
  tokens: TokenData[]
  onSuccess: () => void
}

const sendFormSchema = z.object({
  address: z.string().min(1, "Wallet address is required"),
  amount: z.string().refine(
    (val) => {
      const num = Number.parseFloat(val)
      return !isNaN(num) && num > 0
    },
    {
      message: "Amount must be a positive number",
    },
  ),
  feeToken: z.enum(["ETH", "BNB"]),
})

export function SendDialog({ open, onOpenChange, token, tokens, onSuccess }: SendDialogProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feeAmount, setFeeAmount] = useState(0)
  const [feeInUsd, setFeeInUsd] = useState(0)
  const [amountInUsd, setAmountInUsd] = useState(0)
  const [insufficientFee, setInsufficientFee] = useState(false)

  const ethToken = tokens.find((t) => t.symbol === "ETH")
  const bnbToken = tokens.find((t) => t.symbol === "BNB")

  const form = useForm<z.infer<typeof sendFormSchema>>({
    resolver: zodResolver(sendFormSchema),
    defaultValues: {
      address: "",
      amount: "",
      feeToken: "ETH",
    },
  })

  const watchAmount = form.watch("amount")
  const watchFeeToken = form.watch("feeToken")

  useEffect(() => {
    const amount = Number.parseFloat(watchAmount) || 0
    const amountUsd = amount * token.price
    setAmountInUsd(amountUsd)

    const fee = calculateTransactionFee(amountUsd)
    setFeeInUsd(fee)

    // Calculate fee in ETH or BNB
    const selectedFeeToken = watchFeeToken === "ETH" ? ethToken : bnbToken
    if (selectedFeeToken) {
      const feeInToken = fee / selectedFeeToken.price
      setFeeAmount(feeInToken)

      // Check if user has enough ETH or BNB for fee
      setInsufficientFee(selectedFeeToken.balance < feeInToken)
    }
  }, [watchAmount, token.price, watchFeeToken, ethToken, bnbToken])

  const onSubmit = async (data: z.infer<typeof sendFormSchema>) => {
    const user = getCurrentUser()
    if (!user) return

    setLoading(true)
    setError(null)

    try {
      const amount = Number.parseFloat(data.amount)

      // Validate amount
      if (isNaN(amount) || amount <= 0) {
        setError("Invalid amount")
        return
      }

      // Check if user has enough balance
      if (amount > token.balance) {
        setError(`Insufficient ${token.symbol} balance`)
        return
      }

      // Check if user has enough ETH or BNB for fee
      const feeToken = data.feeToken === "ETH" ? ethToken : bnbToken
      if (!feeToken || feeToken.balance < feeAmount) {
        setError(`Insufficient ${data.feeToken} for transaction fee`)
        return
      }

      // Update token balance
      const walletRef = doc(db, "cryptoWallets", user.uid)
      const updates: any = {}
      updates[token.symbol.toLowerCase() + ".balance"] = token.balance - amount
      updates[data.feeToken.toLowerCase() + ".balance"] =
        data.feeToken === "ETH" ? ethToken!.balance - feeAmount : bnbToken!.balance - feeAmount

      await updateDoc(walletRef, updates)

      // Add transaction record
      await addDoc(collection(db, "cryptoTransactions"), {
        userId: user.uid,
        type: "send",
        token: token.symbol,
        amount: amount,
        toAddress: data.address,
        date: serverTimestamp(),
        status: "completed",
        description: `Sent ${amount} ${token.symbol} to ${data.address.substring(0, 8)}...`,
        feeAmount: feeAmount,
        feeToken: data.feeToken,
        amountInUsd: amountInUsd,
        feeInUsd: feeInUsd,
      })

      // Send email alert
      try {
        if (user.email) {
          await sendCryptoTransactionAlert(user.email, user.uid, {
            type: "send",
            token: token.symbol,
            amount: amount,
            timestamp: new Date(),
            status: "completed",
            fee: feeAmount,
            feeToken: data.feeToken,
            toAddress: data.address,
          })
        }
      } catch (emailError) {
        console.error("Error sending transaction alert:", emailError)
        // Don't fail the transaction if email fails
      }

      onSuccess()
      onOpenChange(false)
    } catch (error) {
      console.error("Error sending crypto:", error)
      setError("Failed to send. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={
        <span className="flex items-center text-lg font-semibold">
          <img src={token.logoUrl || "/placeholder.svg"} alt={token.name} className="h-6 w-6 mr-2" />
          Send {token.name}
        </span>
      }
      description={`Send ${token.symbol} to an external wallet address. Transaction fees will be paid in ETH or BNB.`}
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} type="button">
            Cancel
          </Button>
          <Button type="submit" form="send-crypto-form" disabled={loading || insufficientFee}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {loading ? "Sending..." : "Send"}
          </Button>
        </>
      }
    >
        <Form {...form}>
          <form id="send-crypto-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Recipient Address</FormLabel>
                  <FormControl>
                    <Input placeholder={`Enter ${token.symbol} address`} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Amount</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input type="number" step="any" placeholder="0.00" {...field} />
                      <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                        <span className="text-sm text-muted-foreground">{token.symbol}</span>
                      </div>
                    </div>
                  </FormControl>
                  <FormDescription>
                    Available: {token.balance.toFixed(8)} {token.symbol} (${(token.balance * token.price).toFixed(2)})
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="feeToken"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Pay Fee With</FormLabel>
                  <FormControl>
                    <RadioGroup
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      className="flex flex-col space-y-1"
                    >
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="ETH" id="eth" />
                        <Label htmlFor="eth" className="flex items-center">
                          <img src="/images/crypto/eth.png" alt="ETH" className="h-4 w-4 mr-2" />
                          ETH ({ethToken?.balance.toFixed(6) || "0.000000"})
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="BNB" id="bnb" />
                        <Label htmlFor="bnb" className="flex items-center">
                          <img src="/images/crypto/bnb.png" alt="BNB" className="h-4 w-4 mr-2" />
                          BNB ({bnbToken?.balance.toFixed(6) || "0.000000"})
                        </Label>
                      </div>
                    </RadioGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {watchAmount && (
              <div className="rounded-md bg-muted p-4">
                <div className="flex justify-between text-sm">
                  <span>Amount:</span>
                  <span>
                    {Number.parseFloat(watchAmount).toFixed(8)} {token.symbol} (${amountInUsd.toFixed(2)})
                  </span>
                </div>
                <div className="flex justify-between text-sm mt-1">
                  <span>Network Fee:</span>
                  <span>
                    {feeAmount.toFixed(8)} {watchFeeToken} (${feeInUsd.toFixed(2)})
                  </span>
                </div>
                <div className="border-t border-border mt-2 pt-2 flex justify-between font-medium">
                  <span>Total:</span>
                  <span>${(amountInUsd + feeInUsd).toFixed(2)}</span>
                </div>
              </div>
            )}

            {insufficientFee && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Insufficient {watchFeeToken} balance to pay transaction fee. Please deposit {watchFeeToken} to
                  continue.
                </AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

          </form>
        </Form>
    </AppModal>
  )
}
