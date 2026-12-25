"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { db } from "@/lib/firebase"
import { collection, addDoc, query, where, orderBy, onSnapshot, serverTimestamp, getDocs } from "firebase/firestore"
import { useSearchParams } from "next/navigation"
// Import our auth utility
import { getCurrentUser } from "@/lib/auth-utils"

interface Message {
  id: string
  text: string
  sender: "user" | "agent"
  timestamp: Date
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState("")
  const [loading, setLoading] = useState(true)
  const [agentTyping, setAgentTyping] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const searchParams = useSearchParams()
  const frozenTransferId = searchParams.get("transferId")
  const [frozenTransferDetails, setFrozenTransferDetails] = useState<any>(null)

  // Replace the useEffect that fetches messages with this updated version
  useEffect(() => {
    const fetchMessages = async () => {
      // Get current user (either hardcoded or Firebase)
      const user = getCurrentUser()
      if (!user) return

      // Check if there's a frozen transfer ID in the URL
      if (frozenTransferId) {
        try {
          const transferDoc = await getDocs(query(collection(db, "transactions"), where("id", "==", frozenTransferId)))

          if (!transferDoc.empty) {
            const transferData = transferDoc.docs[0].data()
            setFrozenTransferDetails(transferData)
          }
        } catch (error) {
          console.error("Error fetching frozen transfer:", error)
        }
      }

      // Set up messages listener
      const messagesQuery = query(
        collection(db, "supportMessages"),
        where("userId", "==", user.uid),
        orderBy("timestamp", "asc"),
      )

      const unsubscribe = onSnapshot(messagesQuery, (snapshot) => {
        const messagesList: Message[] = []
        snapshot.forEach((doc) => {
          const data = doc.data()
          messagesList.push({
            id: doc.id,
            text: data.text,
            sender: data.sender,
            timestamp: data.timestamp?.toDate() || new Date(),
          })
        })

        setMessages(messagesList)
        setLoading(false)

        // Add welcome message if no messages
        if (messagesList.length === 0) {
          setTimeout(() => {
            handleAgentMessage("Welcome to CapitalBridge Bank support! How can I help you today?")
          }, 1000)
        }
      })

      return () => unsubscribe()
    }

    fetchMessages()
  }, [frozenTransferId])

  useEffect(() => {
    // Scroll to bottom when messages change
    scrollToBottom()
  }, [messages])

  useEffect(() => {
    // If we have frozen transfer details, send an automatic message
    if (frozenTransferDetails) {
      const transferAmount = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: frozenTransferDetails.currency || "USD",
      }).format(frozenTransferDetails.amount || 0)

      setTimeout(() => {
        handleSendMessage(
          `I need help with my frozen international transfer (ID: ${frozenTransferId}) for ${transferAmount}.`,
        )
      }, 500)
    }
  }, [frozenTransferDetails])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  // Update the handleSendMessage function to use our auth utility
  const handleSendMessage = async (text = newMessage) => {
    if (!text.trim()) return

    // Get current user (either hardcoded or Firebase)
    const user = getCurrentUser()
    if (!user) return

    try {
      await addDoc(collection(db, "supportMessages"), {
        userId: user.uid,
        text,
        sender: "user",
        timestamp: serverTimestamp(),
        read: false,
      })

      setNewMessage("")

      // Simulate agent typing
      setAgentTyping(true)
      setTimeout(() => {
        setAgentTyping(false)
        handleAgentResponse(text)
      }, 2000)
    } catch (error) {
      console.error("Error sending message:", error)
    }
  }

  // Update the handleAgentMessage function to use our auth utility
  const handleAgentMessage = async (text: string) => {
    // Get current user (either hardcoded or Firebase)
    const user = getCurrentUser()
    if (!user) return

    try {
      await addDoc(collection(db, "supportMessages"), {
        userId: user.uid,
        text,
        sender: "agent",
        timestamp: serverTimestamp(),
        read: false,
      })
    } catch (error) {
      console.error("Error sending agent message:", error)
    }
  }

  const handleAgentResponse = (userMessage: string) => {
    // Simple auto-responses based on keywords
    const lowerMessage = userMessage.toLowerCase()

    if (frozenTransferDetails) {
      handleAgentMessage(
        "I can see you're inquiring about a frozen international transfer. An agent will review your case shortly. " +
          "Please provide any additional information that might help us verify this transfer, such as the recipient's name or the purpose of the transfer.",
      )
      return
    }

    if (
      lowerMessage.includes("frozen") ||
      lowerMessage.includes("transfer") ||
      lowerMessage.includes("international")
    ) {
      handleAgentMessage(
        "I understand you're having an issue with an international transfer. Could you please provide the transfer ID or date of the transfer so I can look into this for you?",
      )
    } else if (lowerMessage.includes("password") || lowerMessage.includes("forgot") || lowerMessage.includes("reset")) {
      handleAgentMessage(
        "To reset your password, please go to the login page and click on 'Forgot password?'. You'll receive an email with instructions to reset your password.",
      )
    } else if (lowerMessage.includes("account") && (lowerMessage.includes("open") || lowerMessage.includes("create"))) {
      handleAgentMessage(
        "To open a new account, please go to the Accounts page in your dashboard and click on 'Open New Account'. Follow the instructions to complete the process.",
      )
    } else if (lowerMessage.includes("fee") || lowerMessage.includes("charge")) {
      handleAgentMessage(
        "Our fee structure is available in the Terms & Conditions section. For international transfers, we charge a flat fee of $25. For more specific information, please let me know which service you're inquiring about.",
      )
    } else {
      handleAgentMessage(
        "Thank you for your message. One of our support agents will respond shortly. Is there anything else I can help you with in the meantime?",
      )
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Live Support Chat</h1>
        <p className="text-muted-foreground">Chat with our support team in real-time</p>
      </div>

      <Card className="flex flex-col h-[calc(100vh-12rem)]">
        <CardHeader>
          <CardTitle>CapitalBridge Bank Support</CardTitle>
          <CardDescription>Our team is here to help you</CardDescription>
        </CardHeader>
        <CardContent className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((message) => (
                <div key={message.id} className={`flex ${message.sender === "user" ? "justify-end" : "justify-start"}`}>
                  <div className="flex items-start gap-2 max-w-[80%]">
                    {message.sender === "agent" && (
                      <Avatar className="h-8 w-8">
                        <AvatarImage src="/images/capitalbridgelogo.png" alt="Agent" />
                        <AvatarFallback>CB</AvatarFallback>
                      </Avatar>
                    )}
                    <div
                      className={`rounded-lg px-4 py-2 ${
                        message.sender === "user" ? "bg-primary text-primary-foreground" : "bg-muted"
                      }`}
                    >
                      <p className="text-sm">{message.text}</p>
                      <p className="text-xs opacity-70 mt-1">
                        {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                    {message.sender === "user" && (
                      <Avatar className="h-8 w-8">
                        <AvatarFallback>You</AvatarFallback>
                      </Avatar>
                    )}
                  </div>
                </div>
              ))}
              {agentTyping && (
                <div className="flex justify-start">
                  <div className="flex items-start gap-2 max-w-[80%]">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src="/images/capitalbridgelogo.png" alt="Agent" />
                      <AvatarFallback>CB</AvatarFallback>
                    </Avatar>
                    <div className="rounded-lg px-4 py-2 bg-muted">
                      <div className="flex space-x-1">
                        <div className="h-2 w-2 rounded-full bg-gray-400 animate-bounce"></div>
                        <div
                          className="h-2 w-2 rounded-full bg-gray-400 animate-bounce"
                          style={{ animationDelay: "0.2s" }}
                        ></div>
                        <div
                          className="h-2 w-2 rounded-full bg-gray-400 animate-bounce"
                          style={{ animationDelay: "0.4s" }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </CardContent>
        <CardFooter className="border-t p-4">
          <form
            className="flex w-full gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              handleSendMessage()
            }}
          >
            <Input
              placeholder="Type your message..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              className="flex-1"
            />
            <Button type="submit" disabled={!newMessage.trim()}>
              Send
            </Button>
          </form>
        </CardFooter>
      </Card>
    </div>
  )
}
