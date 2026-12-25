"use client"

import type React from "react"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { AppSelect } from "@/components/ui/app-shell"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { db } from "@/lib/firebase"
import { addDoc, collection, serverTimestamp } from "firebase/firestore"
import { MessageSquare } from "lucide-react"
import { ImageUpload } from "@/components/ui/image-upload"

// Import our auth utility
import { getCurrentUser } from "@/lib/auth-utils"
import { useSiteConfig } from "@/lib/site-config"

export default function SupportPage() {
  const [subject, setSubject] = useState("")
  const [category, setCategory] = useState("")
  const [message, setMessage] = useState("")
  const [attachments, setAttachments] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState("")
  const [error, setError] = useState("")
  const { config: siteConfig } = useSiteConfig()

  // Update the handleSubmit function to use our auth utility
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess("")
    if (!category) return setError("Please select a category.")
    setLoading(true)

    try {
      // Get current user (either hardcoded or Firebase)
      const user = getCurrentUser()
      if (!user) throw new Error("User not authenticated")

      await addDoc(collection(db, "supportTickets"), {
        userId: user.uid,
        userEmail: user.email,
        subject,
        category,
        message,
        attachments,
        status: "open",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })

      setSuccess("Support ticket submitted successfully. We'll get back to you soon.")
      setSubject("")
      setCategory("")
      setMessage("")
      setAttachments([])
    } catch (error) {
      console.error("Error submitting support ticket:", error)
      setError("Failed to submit support ticket. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Help & Support</h1>
        <p className="text-muted-foreground">Get help with your CapitalBridge Bank account</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Contact Support</CardTitle>
              <CardDescription>Submit a support ticket and we'll get back to you</CardDescription>
            </CardHeader>
            <CardContent>
              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {success && (
                <Alert className="mb-4 bg-green-50 text-green-800 border-green-200">
                  <AlertDescription>{success}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="subject">Subject</Label>
                  <Input id="subject" value={subject} onChange={(e) => setSubject(e.target.value)} required />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="category">Category</Label>
                  <AppSelect
                    value={category}
                    onValueChange={setCategory}
                    triggerId="category"
                    placeholder="Select category"
                    options={[
                      { value: "account", label: "Account Issues" },
                      { value: "transfer", label: "Transfer Problems" },
                      { value: "login", label: "Login & Security" },
                      { value: "app", label: "App & Website" },
                      { value: "crypto", label: "Cryptocurrency" },
                      { value: "other", label: "Other" },
                    ]}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="message">Message</Label>
                  <Textarea
                    id="message"
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    required
                  />
                </div>

                <ImageUpload
                  multiple
                  values={attachments}
                  onValuesChange={setAttachments}
                  folder="support-tickets"
                  label="Attachments (optional)"
                  hint="Screenshots or documents that help us understand the issue"
                />

                <Button type="submit" disabled={loading}>
                  {loading ? "Submitting..." : "Submit Ticket"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                Live Support Chat
              </CardTitle>
              <CardDescription>Chat with our support team in real-time</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>
                Need immediate assistance? Connect with our support team through our live chat for real-time help with
                your questions or issues.
              </p>
              <Button asChild>
                <Link href="/dashboard/support/chat">Start Live Chat</Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Frequently Asked Questions</CardTitle>
              <CardDescription>Find answers to common questions</CardDescription>
            </CardHeader>
            <CardContent>
              <Accordion type="single" collapsible className="w-full">
                <AccordionItem value="item-1">
                  <AccordionTrigger>How do I reset my password?</AccordionTrigger>
                  <AccordionContent>
                    You can reset your password by clicking on the "Forgot password?" link on the login page. You'll
                    receive an email with instructions to reset your password.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="item-2">
                  <AccordionTrigger>How do I transfer money between accounts?</AccordionTrigger>
                  <AccordionContent>
                    To transfer money between your accounts, go to the Transfers page from the dashboard menu. Select
                    the source account, destination account, enter the amount, and click "Transfer Money".
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="item-3">
                  <AccordionTrigger>How do I update my contact information?</AccordionTrigger>
                  <AccordionContent>
                    You can update your contact information by going to the Profile page from the dashboard menu. Edit
                    your information and click "Update Profile".
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="item-4">
                  <AccordionTrigger>Is my information secure?</AccordionTrigger>
                  <AccordionContent>
                    Yes, CapitalBridge Bank uses bank-grade encryption and security measures to protect your information. We
                    also offer two-factor authentication for added security.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="item-5">
                  <AccordionTrigger>How do I view my account statements?</AccordionTrigger>
                  <AccordionContent>
                    You can view and download your account statements by going to the Statements page from the dashboard
                    menu. Select the account and year, then click on the statement you want to download.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="item-6">
                  <AccordionTrigger>How do I exchange cryptocurrencies?</AccordionTrigger>
                  <AccordionContent>
                    To exchange cryptocurrencies, go to the Crypto page from the dashboard menu. Select the token you
                    want to exchange, click on "Exchange", and follow the instructions to complete the transaction.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Contact Information</CardTitle>
              <CardDescription>Other ways to reach us</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h3 className="font-medium">Customer Service</h3>
                <p className="text-sm text-muted-foreground">1-800-CAPITAL-BRIDGE</p>
                <p className="text-sm text-muted-foreground">Available 24/7</p>
              </div>
              <div>
                <h3 className="font-medium">Email</h3>
                <p className="text-sm text-muted-foreground">{siteConfig.contact.email}</p>
              </div>
              <div>
                <h3 className="font-medium">Mailing Address</h3>
                <p className="text-sm text-muted-foreground">
                  CapitalBridge Bank Customer Service
                  <br />
                  P.O. Box 12345
                  <br />
                  New York, NY 10001
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
