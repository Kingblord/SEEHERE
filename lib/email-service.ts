import { db } from "@/lib/firebase"
import { addDoc, collection, serverTimestamp } from "firebase/firestore"

interface LoginAlert {
  email: string
  userId: string
  timestamp: Date
  userAgent?: string
  ipAddress?: string
}

interface TransactionAlert {
  type: string
  token: string
  amount: number
  timestamp: Date
  status: string
  fee?: number
  feeToken?: string
  toAddress?: string
  fromAddress?: string
}

// Send login alert email
export async function sendLoginAlert(email: string, userId: string, loginData: Partial<LoginAlert> = {}) {
  try {
    // Queue email in Firestore for processing
    await addDoc(collection(db, "emailQueue"), {
      type: "login_alert",
      to: email,
      userId: userId,
      subject: "New Login to Your CapitalBridge Bank Account",
      template: "login_alert",
      data: {
        timestamp: new Date(),
        userAgent: navigator?.userAgent || "Unknown",
        ...loginData,
      },
      status: "pending",
      createdAt: serverTimestamp(),
    })
  } catch (error) {
    console.error("Error queuing login alert:", error)
    // Don't throw error to prevent login failure
  }
}

// Send crypto transaction alert email
export async function sendCryptoTransactionAlert(email: string, userId: string, transactionData: TransactionAlert) {
  try {
    // Queue email in Firestore for processing
    await addDoc(collection(db, "emailQueue"), {
      type: "crypto_transaction_alert",
      to: email,
      userId: userId,
      subject: `Crypto Transaction Alert - ${transactionData.type.toUpperCase()} ${transactionData.token}`,
      template: "crypto_transaction_alert",
      data: {
        ...transactionData,
        amountFormatted: transactionData.amount.toLocaleString("en-US", {
          maximumFractionDigits: 8,
        }),
        timestampFormatted: transactionData.timestamp.toLocaleString("en-US", {
          dateStyle: "full",
          timeStyle: "short",
        }),
      },
      status: "pending",
      createdAt: serverTimestamp(),
    })
  } catch (error) {
    console.error("Error queuing crypto transaction alert:", error)
    // Don't throw error to prevent transaction failure
  }
}

// Send regular transaction alert email
export async function sendTransactionAlert(email: string, userId: string, transactionData: any) {
  try {
    // Queue email in Firestore for processing
    await addDoc(collection(db, "emailQueue"), {
      type: "transaction_alert",
      to: email,
      userId: userId,
      subject: `Transaction Alert - ${transactionData.type.toUpperCase()}`,
      template: "transaction_alert",
      data: {
        ...transactionData,
        amountFormatted: new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: "USD",
        }).format(transactionData.amount),
        timestampFormatted: transactionData.timestamp.toLocaleString("en-US", {
          dateStyle: "full",
          timeStyle: "short",
        }),
      },
      status: "pending",
      createdAt: serverTimestamp(),
    })
  } catch (error) {
    console.error("Error queuing transaction alert:", error)
    // Don't throw error to prevent transaction failure
  }
}

// Generate HTML email template
export function generateEmailTemplate(type: string, data: any): string {
  const baseStyle = `
    <style>
      body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); }
      .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.1); }
      .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; }
      .content { padding: 30px; }
      .footer { background: #f8f9fa; padding: 20px; text-align: center; color: #666; }
      .alert-box { background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 5px; padding: 15px; margin: 20px 0; }
      .button { display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 10px 0; }
    </style>
  `

  switch (type) {
    case "login_alert":
      return `
        ${baseStyle}
        <div class="container">
          <div class="header">
            <h1>🔐 Login Alert</h1>
            <p>CapitalBridge Bank Security Notification</p>
          </div>
          <div class="content">
            <h2>New Login Detected</h2>
            <p>We detected a new login to your CapitalBridge Bank account:</p>
            <div class="alert-box">
              <strong>Time:</strong> ${data.timestampFormatted}<br>
              <strong>Device:</strong> ${data.userAgent || "Unknown"}<br>
              <strong>Status:</strong> Successful
            </div>
            <p>If this wasn't you, please contact support immediately.</p>
            <a href="#" class="button">Contact Support</a>
          </div>
          <div class="footer">
            <p>© 2024 CapitalBridge Bank. All rights reserved.</p>
            <p>This is an automated security notification.</p>
          </div>
        </div>
      `

    case "crypto_transaction_alert":
      return `
        ${baseStyle}
        <div class="container">
          <div class="header">
            <h1>₿ Crypto Transaction Alert</h1>
            <p>CapitalBridge Bank Crypto Wallet</p>
          </div>
          <div class="content">
            <h2>${data.type.toUpperCase()} Transaction Completed</h2>
            <div class="alert-box">
              <strong>Token:</strong> ${data.token}<br>
              <strong>Amount:</strong> ${data.amountFormatted} ${data.token}<br>
              <strong>Time:</strong> ${data.timestampFormatted}<br>
              <strong>Status:</strong> ${data.status}<br>
              ${data.fee ? `<strong>Fee:</strong> ${data.fee.toFixed(8)} ${data.feeToken}<br>` : ""}
              ${data.toAddress ? `<strong>To:</strong> ${data.toAddress.substring(0, 10)}...<br>` : ""}
            </div>
            <p>Your crypto transaction has been processed successfully.</p>
          </div>
          <div class="footer">
            <p>© 2024 CapitalBridge Bank. All rights reserved.</p>
            <p>This is an automated transaction notification.</p>
          </div>
        </div>
      `

    default:
      return `
        ${baseStyle}
        <div class="container">
          <div class="header">
            <h1>CapitalBridge Bank Notification</h1>
          </div>
          <div class="content">
            <p>You have a new notification from CapitalBridge Bank.</p>
          </div>
          <div class="footer">
            <p>© 2024 CapitalBridge Bank. All rights reserved.</p>
          </div>
        </div>
      `
  }
}
