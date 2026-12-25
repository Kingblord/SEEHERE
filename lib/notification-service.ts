import { db } from "@/lib/firebase"
import { collection, addDoc, serverTimestamp } from "firebase/firestore"

interface NotificationData {
  userId: string
  title: string
  message: string
  type: "info" | "warning" | "success" | "error"
}

export async function sendNotification(data: NotificationData): Promise<string> {
  try {
    const notificationRef = await addDoc(collection(db, "notifications"), {
      ...data,
      date: serverTimestamp(),
      read: false,
    })

    return notificationRef.id
  } catch (error) {
    console.error("Error sending notification:", error)
    throw error
  }
}

export async function sendNotificationToMultipleUsers(
  userIds: string[],
  title: string,
  message: string,
  type: "info" | "warning" | "success" | "error" = "info",
): Promise<void> {
  try {
    const promises = userIds.map((userId) =>
      sendNotification({
        userId,
        title,
        message,
        type,
      }),
    )

    await Promise.all(promises)
  } catch (error) {
    console.error("Error sending notifications to multiple users:", error)
    throw error
  }
}
