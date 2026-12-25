"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { AppModal } from "@/components/ui/app-shell"
import { Loader2 } from "lucide-react"
import { db } from "@/lib/firebase"
import { doc, setDoc, serverTimestamp } from "firebase/firestore"
import { getCurrentUser } from "@/lib/auth-utils"
import { generateWalletAddress } from "@/lib/crypto/crypto-api"
import { useSupportedTokens } from "@/lib/crypto/crypto-tokens"

interface CreateWalletDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function CreateWalletDialog({ open, onOpenChange, onSuccess }: CreateWalletDialogProps) {
  const [loading, setLoading] = useState(false)
  const { tokens: supportedTokenList } = useSupportedTokens()

  const enabledTokens = supportedTokenList.filter((t) => t.enabled)

  const handleCreateWallet = async () => {
    const user = getCurrentUser()
    if (!user) return

    setLoading(true)

    try {
      // Generate wallet addresses dynamically for each enabled token
      const tokenFields: Record<string, { balance: number; address: string }> = {}
      for (const token of enabledTokens) {
        tokenFields[token.symbol.toLowerCase()] = {
          balance: 0,
          address: generateWalletAddress(token.symbol, token.chain),
        }
      }

      // Create wallet document in Firestore
      await setDoc(doc(db, "cryptoWallets", user.uid), {
        userId: user.uid,
        createdAt: serverTimestamp(),
        ...tokenFields,
      })

      onSuccess()
    } catch (error) {
      console.error("Error creating wallet:", error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title="Create Crypto Wallet"
      description={`Create a secure wallet to manage your cryptocurrencies. This will generate addresses for ${
        enabledTokens.length ? enabledTokens.map((t) => t.symbol).join(", ") : "all supported tokens"
      }.`}
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreateWallet} disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {loading ? "Creating..." : "Create Wallet"}
          </Button>
        </>
      }
    >
        <div className="space-y-4 py-4">
          <div className="rounded-md bg-amber-50 p-4 dark:bg-amber-900/20">
            <div className="flex">
              <div className="ml-3">
                <h3 className="text-sm font-medium text-amber-800 dark:text-amber-400">Important Information</h3>
                <div className="mt-2 text-sm text-amber-700 dark:text-amber-500">
                  <ul className="list-disc space-y-1 pl-5">
                    <li>Your wallet will be created with zero balance</li>
                    <li>You can receive funds immediately after creation</li>
                    <li>All transactions are recorded on the blockchain</li>
                    <li>Keep your wallet secure and never share your private keys</li>
                    <li>ETH or BNB is required to pay transaction fees</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
    </AppModal>
  )
}
