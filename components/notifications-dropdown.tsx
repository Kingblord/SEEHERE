"use client"

import { useState, useEffect } from "react"
import { Bell } from "lucide-react"
import { AppDropdown, AppDropdownItem } from "@/components/ui/app-shell"
import { Button } from "@/components/ui/button"
import { db } from "@/lib/firebase"
import { collection, query, where, limit, updateDoc, doc, onSnapshot } from "firebase/firestore"
import { showNotification } from "@/lib/notifications"
import { getCurrentUser } from "@/lib/auth-utils"

interface Notification {
  id: string
  title: string
  message: string
  date: Date
  read: boolean
  type: "info" | "warning" | "success" | "error"
}

function toNotificationDate(value: unknown): Date {
  if (!value) return new Date()
  if (value instanceof Date) return value
  if (typeof value === "object" && value !== null && "toDate" in value) {
    try {
      return (value as { toDate: () => Date }).toDate()
    } catch {
      return new Date()
    }
  }
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed
  }
  return new Date()
}

export function NotificationsDropdown() {  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const user = getCurrentUser()
    if (!user) {
      setLoading(false)
      return
    }

    let unsubscribe: () => void

    // Start with a simple query that doesn't require an index
    const simpleQuery = query(collection(db, "notifications"), where("userId", "==", user.uid), limit(10))

    try {
      unsubscribe = onSnapshot(
        simpleQuery,
        (snapshot) => {
          const notificationsList: Notification[] = []
          let newNotificationsCount = 0

          snapshot.docChanges().forEach((change) => {
            if (change.type === "added") {
              const data = change.doc.data()
              const isNew = data.read === false

              // Show browser notification for new notifications
              if (isNew && Notification.permission === "granted") {
                showNotification(data.title, {
                  body: data.message,
                  tag: change.doc.id,
                })
              }

              if (isNew) {
                newNotificationsCount++
              }
            }
          })

          snapshot.forEach((doc) => {
            const data = doc.data()
            notificationsList.push({
              id: doc.id,
              title: data.title,
              message: data.message,
              date: toNotificationDate(data.date),
              read: data.read || false,
              type: data.type || "info",
            })
          })

          // Sort manually by date (newest first) since we can't use orderBy without an index
          notificationsList.sort((a, b) => b.date.getTime() - a.date.getTime())

          setNotifications(notificationsList)
          setUnreadCount(notificationsList.filter((n) => !n.read).length)
          setLoading(false)
        },
        (error) => {
          console.error("Error in notifications listener:", error)
          // Set empty notifications and stop loading on any error
          setNotifications([])
          setUnreadCount(0)
          setLoading(false)
        },
      )
    } catch (error) {
      console.error("Error setting up notifications listener:", error)
      setNotifications([])
      setUnreadCount(0)
      setLoading(false)
    }

    return () => {
      if (unsubscribe) {
        unsubscribe()
      }
    }
  }, [])

  const markAllAsRead = async () => {
    const user = getCurrentUser()
    if (user && notifications.length > 0) {
      try {
        // Update all unread notifications to read
        const unreadNotifications = notifications.filter((n) => !n.read)

        for (const notification of unreadNotifications) {
          await updateDoc(doc(db, "notifications", notification.id), {
            read: true,
          })
        }

        // Update local state
        setNotifications(notifications.map((n) => ({ ...n, read: true })))
        setUnreadCount(0)
      } catch (error) {
        console.error("Error marking notifications as read:", error)
      }
    }
  }

  const formatDate = (date: Date) => {
    const now = new Date()
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60))

    if (diffInHours < 24) {
      return `${diffInHours} hour${diffInHours !== 1 ? "s" : ""} ago`
    } else {
      const diffInDays = Math.floor(diffInHours / 24)
      return `${diffInDays} day${diffInDays !== 1 ? "s" : ""} ago`
    }
  }

  const getNotificationColor = (type: string) => {
    switch (type) {
      case "info":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300"
      case "warning":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300"
      case "success":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300"
      case "error":
        return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300"
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300"
    }
  }

  return (
    <AppDropdown
      align="end"
      contentClassName="w-80 p-0"
      trigger={
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-0 right-0 h-4 w-4 rounded-full bg-red-500 text-[10px] font-medium text-white flex items-center justify-center">
              {unreadCount}
            </span>
          )}
          <span className="sr-only">Notifications</span>
        </Button>
      }
    >
      <div className="flex items-center justify-between p-4 border-b">
        <h3 className="font-medium">Notifications</h3>
        {unreadCount > 0 && (
          <Button variant="ghost" size="sm" className="text-xs" onClick={markAllAsRead}>
            Mark all as read
          </Button>
        )}
      </div>
      <div className="max-h-[300px] overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center p-4">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-4 text-center text-sm text-muted-foreground">No notifications</div>
        ) : (
          notifications.map((notification) => (
            <AppDropdownItem key={notification.id} className="gap-0 p-0 focus:bg-transparent">
              <div className={`w-full p-4 border-b text-sm ${!notification.read ? "bg-muted/50" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{notification.title}</p>
                    <p className="text-muted-foreground mt-1">{notification.message}</p>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs ${getNotificationColor(notification.type)}`}>
                    {notification.type}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-2">{formatDate(notification.date)}</p>
              </div>
            </AppDropdownItem>
          ))
        )}
      </div>
      {notifications.length > 0 && (
        <div className="p-2 border-t">
          <Button variant="outline" size="sm" className="w-full">
            View all notifications
          </Button>
        </div>
      )}
    </AppDropdown>
  )
}
