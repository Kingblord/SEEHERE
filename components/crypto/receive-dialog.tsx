"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { AppModal } from "@/components/ui/app-shell"
import { Copy } from "lucide-react"

interface TokenData {
  symbol: string
  name: string
  logoUrl: string
  price: number
  balance: number
  address?: string
}

interface ReceiveDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  token: TokenData
}

export function ReceiveDialog({ open, onOpenChange, token }: ReceiveDialogProps) {
  const [copied, setCopied] = useState(false)

  const handleCopyAddress = () => {
    if (token.address) {
      navigator.clipboard.writeText(token.address)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={
        <span className="flex items-center gap-2 text-lg font-semibold">
          <img src={token.logoUrl || "/placeholder.svg"} alt={token.name} className="h-6 w-6" />
          Receive {token.name}
        </span>
      }
      description={`Share your ${token.symbol} address to receive funds. Only send ${token.symbol} to this address.`}
      footer={<Button onClick={() => onOpenChange(false)}>Close</Button>}
    >
        <div className="flex flex-col items-center justify-center py-4">
          <div className="mt-4 w-full">
            <div className="flex items-center justify-between rounded-md border p-4">
              <div className="truncate text-sm font-mono">{token.address}</div>
              <Button variant="ghost" size="sm" onClick={handleCopyAddress}>
                <Copy className="h-4 w-4" />
                <span className="sr-only">Copy address</span>
              </Button>
            </div>
            {copied && <p className="text-xs text-green-600 mt-1">Address copied to clipboard!</p>}
          </div>
        </div>
    </AppModal>
  )
}
