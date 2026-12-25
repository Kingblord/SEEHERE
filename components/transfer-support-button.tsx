"use client"

import type React from "react"

import { Button, type ButtonProps } from "@/components/ui/button"
import { MessageSquare } from "lucide-react"
import { useSmartsupp } from "@/hooks/use-smartsupp"

interface TransferSupportButtonProps extends ButtonProps {
  transferId: string
  transferAmount: number
  transferCurrency: string
  transferDate?: Date | null
  recipientName?: string
  recipientBank?: string
  issue?: string
  children: React.ReactNode
}

export function TransferSupportButton({
  transferId,
  transferAmount,
  transferCurrency,
  transferDate,
  recipientName,
  recipientBank,
  issue = "frozen-transfer",
  children,
  ...props
}: TransferSupportButtonProps) {
  const { openChat } = useSmartsupp()

  const handleClick = () => {
    const formattedAmount = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: transferCurrency,
    }).format(transferAmount)

    const formattedDate = transferDate ? transferDate.toLocaleDateString() : new Date().toLocaleDateString()

    let message = `I need help with my ${issue === "frozen-transfer" ? "frozen " : ""}transfer (ID: ${transferId}) for ${formattedAmount}.`

    if (recipientName && recipientBank) {
      message += ` The transfer was to ${recipientName} at ${recipientBank}.`
    }

    message += ` The transfer was made on ${formattedDate}.`

    openChat({
      message,
      tags: [issue, "transfer-issue", "support-needed"],
      attributes: {
        transferId,
        transferAmount,
        transferCurrency,
        transferDate: transferDate ? transferDate.toISOString() : new Date().toISOString(),
        recipientName,
        recipientBank,
        issue,
      },
    })
  }

  return (
    <Button onClick={handleClick} {...props}>
      <MessageSquare className="mr-2 h-4 w-4" />
      {children}
    </Button>
  )
}
