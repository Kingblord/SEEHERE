"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertTriangle, RefreshCw } from "lucide-react"
import { SupportButton } from "@/components/support-button"
import { smartsuppService } from "@/lib/smartsupp-service"

interface ErrorBoundaryState {
  hasError: boolean
  error?: Error
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Error caught by boundary:", error, errorInfo)

    // Auto-open Smartsupp for critical errors
    setTimeout(() => {
      if (typeof window !== "undefined") {
        smartsuppService.openChat()
      }
    }, 1000)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-red-100 flex items-center justify-center">
                <AlertTriangle className="h-6 w-6 text-red-600" />
              </div>
              <CardTitle className="text-xl">Something went wrong</CardTitle>
              <CardDescription>We encountered an unexpected error. Our support team has been notified.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-sm text-muted-foreground bg-muted p-3 rounded-md">
                <p className="font-medium mb-1">Error Details:</p>
                <p className="font-mono text-xs break-all">{this.state.error?.message || "Unknown error occurred"}</p>
              </div>

              <div className="flex flex-col gap-2">
                <Button onClick={() => window.location.reload()} className="w-full">
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Reload Page
                </Button>

                <SupportButton
                  message={`I encountered a critical error on the CapitalBridge Bank website. Error: ${this.state.error?.message || "Unknown error"}. Please help me resolve this issue.`}
                  tags={["critical-error", "website-error", "urgent"]}
                  attributes={{
                    error: this.state.error?.message || "Unknown error",
                    stack: this.state.error?.stack || "No stack trace",
                    page: window.location.pathname,
                    userAgent: navigator.userAgent,
                    timestamp: new Date().toISOString(),
                  }}
                  variant="outline"
                                    className="w-full"
                                  >
                  Get Immediate Support
                </SupportButton>
              </div>
            </CardContent>
          </Card>
        </div>
      )
    }

    return this.props.children
  }
}
