import nodemailer from "nodemailer"
import { generateEmailTemplate } from "./email-service"

// Create transporter using environment variables
const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number.parseInt(process.env.EMAIL_PORT || "587"),
    secure: process.env.EMAIL_SECURE === "true", // true for 465, false for other ports
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  })
}

// Test email connection
export async function testEmailConnection() {
  try {
    const transporter = createTransporter()
    await transporter.verify()
    return { success: true, message: "Email connection successful!" }
  } catch (error) {
    console.error("Email connection failed:", error)
    return {
      success: false,
      message: `Email connection failed: ${error instanceof Error ? error.message : "Unknown error"}`,
    }
  }
}

// Send test email
export async function sendTestEmail(to: string, subject: string, content: string) {
  try {
    const transporter = createTransporter()

    const mailOptions = {
      from: `"CapitalBridge Bank" <${process.env.EMAIL_USER}>`,
      to: to,
      subject: subject,
      html: content,
    }

    const result = await transporter.sendMail(mailOptions)
    return {
      success: true,
      message: "Test email sent successfully!",
      messageId: result.messageId,
    }
  } catch (error) {
    console.error("Failed to send test email:", error)
    return {
      success: false,
      message: `Failed to send email: ${error instanceof Error ? error.message : "Unknown error"}`,
    }
  }
}

// Send login alert email
export async function sendLoginAlertEmail(to: string, userData: any) {
  try {
    const transporter = createTransporter()
    const htmlContent = generateEmailTemplate("login_alert", {
      timestampFormatted: new Date().toLocaleString("en-US", {
        dateStyle: "full",
        timeStyle: "short",
      }),
      userAgent: userData.userAgent || "Unknown Device",
    })

    const mailOptions = {
      from: `"CapitalBridge Bank Security" <${process.env.EMAIL_USER}>`,
      to: to,
      subject: "🔐 New Login Alert - CapitalBridge Bank",
      html: htmlContent,
    }

    const result = await transporter.sendMail(mailOptions)
    return { success: true, messageId: result.messageId }
  } catch (error) {
    console.error("Failed to send login alert:", error)
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" }
  }
}

// Send transaction alert email
export async function sendTransactionAlertEmail(to: string, transactionData: any) {
  try {
    const transporter = createTransporter()
    const htmlContent = generateEmailTemplate("transaction_alert", {
      ...transactionData,
      amountFormatted: new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(transactionData.amount),
      timestampFormatted: transactionData.timestamp.toLocaleString("en-US", {
        dateStyle: "full",
        timeStyle: "short",
      }),
    })

    const mailOptions = {
      from: `"CapitalBridge Bank Alerts" <${process.env.EMAIL_USER}>`,
      to: to,
      subject: `💳 Transaction Alert - ${transactionData.type.toUpperCase()}`,
      html: htmlContent,
    }

    const result = await transporter.sendMail(mailOptions)
    return { success: true, messageId: result.messageId }
  } catch (error) {
    console.error("Failed to send transaction alert:", error)
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" }
  }
}

// Send account disabled notification
export async function sendAccountDisabledEmail(to: string, reason?: string) {
  try {
    const transporter = createTransporter()
    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px;">
        <div style="background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.1);">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center;">
            <h1>🔒 Account Security Notice</h1>
            <p>CapitalBridge Bank Security Team</p>
          </div>
          <div style="padding: 30px;">
            <h2>Your Account Has Been Temporarily Disabled</h2>
            <p>For security reasons, your CapitalBridge Bank account has been temporarily disabled.</p>
            ${reason ? `<div style="background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 5px; padding: 15px; margin: 20px 0;"><strong>Reason:</strong> ${reason}</div>` : ""}
            <p><strong>What to do next:</strong></p>
            <ul>
              <li>Contact our support team immediately</li>
              <li>Provide your account details for verification</li>
              <li>Follow the reactivation process</li>
            </ul>
            <div style="text-align: center; margin: 30px 0;">
              <a href="mailto:${process.env.SUPPORT_EMAIL}" style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px;">Contact Support</a>
            </div>
            <p><strong>Support Contact:</strong></p>
            <p>Email: ${process.env.SUPPORT_EMAIL}<br>Phone: 1-800-CAPITAL-BRIDGE</p>
          </div>
          <div style="background: #f8f9fa; padding: 20px; text-align: center; color: #666;">
            <p>© 2024 CapitalBridge Bank. All rights reserved.</p>
            <p>This is an automated security notification.</p>
          </div>
        </div>
      </div>
    `

    const mailOptions = {
      from: `"CapitalBridge Bank Security" <${process.env.EMAIL_USER}>`,
      to: to,
      subject: "🔒 Important: Your CapitalBridge Bank Account Has Been Disabled",
      html: htmlContent,
    }

    const result = await transporter.sendMail(mailOptions)
    return { success: true, messageId: result.messageId }
  } catch (error) {
    console.error("Failed to send account disabled email:", error)
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" }
  }
}
