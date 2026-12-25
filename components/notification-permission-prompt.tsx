"use client"

import { useState, useEffect } from "react"
import { Bell } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { areNotificationsSupported, requestNotificationPermission } from "@/lib/notifications"

export function NotificationPermissionPrompt() {
  const [showPrompt, setShowPrompt] = useState(false)
  const [isSupported, setIsSupported] = useState(false)

  useEffect(() => {
    // Check if notifications are supported
    const supported = areNotificationsSupported()
    setIsSupported(supported)

    if (supported) {
      // Only show the prompt if permission is not granted or denied
      if (Notification.permission === "default") {
        setShowPrompt(true)
      }
    }
  }, [])

  const handleRequestPermission = async () => {
    const granted = await requestNotificationPermission()
    if (granted) {
      setShowPrompt(false)
    }
  }

  const handleDismiss = () => {
    setShowPrompt(false)
    // Store in localStorage to avoid showing the prompt again in this session
    localStorage.setItem("notification-prompt-dismissed", "true")
  }

  if (!showPrompt || !isSupported) {
    return null
  }

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Enable Notifications
        </CardTitle>
        <CardDescription>
          Get real-time alerts about your account activity, security updates, and important announcements.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          CapitalBridge Bank would like to send you notifications to keep you informed about your account. You can change this
          setting at any time in your browser settings.
        </p>
      </CardContent>
      <CardFooter className="flex justify-between">
        <Button variant="outline" onClick={handleDismiss}>
          Not Now
        </Button>
        <Button onClick={handleRequestPermission}>Enable Notifications</Button>
      </CardFooter>
    </Card>
  )
}
