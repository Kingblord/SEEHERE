"use client"

import { useEffect, useCallback } from "react"
import { smartsuppService } from "@/lib/smartsupp-service"
import { auth } from "@/lib/firebase"

interface UseSmartsuppOptions {
  autoOpen?: boolean
  context?: {
    message?: string
    tags?: string[]
    attributes?: Record<string, any>
  }
  delay?: number
}

export function useSmartsupp(options: UseSmartsuppOptions = {}) {
  const { autoOpen = false, context, delay = 0 } = options

  const openChat = useCallback(
    async (customContext?: {
      message?: string
      tags?: string[]
      attributes?: Record<string, any>
    }) => {
      const user = auth.currentUser
      const userInfo = user
        ? {
            name: user.displayName || "User",
            email: user.email || "",
          }
        : undefined

      const finalContext = {
        userInfo,
        ...context,
        ...customContext,
      }

      await smartsuppService.openChat(finalContext)
    },
    [context],
  )

  const closeChat = useCallback(async () => {
    await smartsuppService.closeChat()
  }, [])

  const hideWidget = useCallback(async () => {
    await smartsuppService.hideWidget()
  }, [])

  const showWidget = useCallback(async () => {
    await smartsuppService.showWidget()
  }, [])

  useEffect(() => {
    if (autoOpen) {
      const timer = setTimeout(() => {
        openChat()
      }, delay)

      return () => clearTimeout(timer)
    }
  }, [autoOpen, delay, openChat])

  return {
    openChat,
    closeChat,
    hideWidget,
    showWidget,
  }
}
