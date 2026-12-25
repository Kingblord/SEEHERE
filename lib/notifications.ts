// Function to request notification permission
export async function requestNotificationPermission(): Promise<boolean> {
  // Check if the browser supports notifications
  if (!("Notification" in window)) {
    console.log("This browser does not support desktop notification")
    return false
  }

  // Check if permission is already granted
  if (Notification.permission === "granted") {
    return true
  }

  // Request permission
  try {
    const permission = await Notification.requestPermission()
    return permission === "granted"
  } catch (error) {
    console.error("Error requesting notification permission:", error)
    return false
  }
}

// Function to show a browser notification
export function showNotification(title: string, options?: NotificationOptions): void {
  if (Notification.permission === "granted") {
    try {
      // Create and show the notification
      const notification = new Notification(title, {
        icon: "/images/capitalbridgelogo.png",
        ...options,
      })

      // Optional: Handle notification click
      notification.onclick = () => {
        window.focus()
        notification.close()
      }
    } catch (error) {
      console.error("Error showing notification:", error)
    }
  }
}

// Function to check if notifications are supported
export function areNotificationsSupported(): boolean {
  return "Notification" in window
}
