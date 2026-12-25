"use client"

import type React from "react"
import { Button, type ButtonProps } from "@/components/ui/button"
import { MessageSquareText } from "lucide-react"
import { smartsuppService } from "@/lib/smartsupp-service"

interface SupportButtonProps extends ButtonProps {
  message?: string
  tags?: string[]
  attributes?: Record<string, any>
  children: React.ReactNode
}

export function SupportButton({
  message = "I need help with my account",
  tags = [],
  attributes = {},
  children,
  ...props
}: SupportButtonProps) {
  const handleClick = () => {
    if (typeof window === "undefined") {
      return
    }

    // Open the chat with context (visitor name/email, tags, attributes, pre-filled message)
    smartsuppService.openChat({ message, tags, attributes })

    // Send the message once the widget has had time to open
    if (message) {
      setTimeout(() => {
        smartsuppService.sendMessage(message)
      }, 1000)
    }
  }

  return (
    <Button onClick={handleClick} {...props}>
      <MessageSquareText className="mr-2 h-4 w-4" />
      {children}
    </Button>
  )
}
