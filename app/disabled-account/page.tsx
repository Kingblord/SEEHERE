"use client"

import Link from "next/link"
import Image from "next/image"
import { AlertTriangle, Mail, Phone, MessageSquare } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useSmartsupp } from "@/hooks/use-smartsupp"
import { useSiteConfig } from "@/lib/site-config"

export default function DisabledAccountPage() {
  const { config: siteConfig } = useSiteConfig()
  const { openChat } = useSmartsupp({
    autoOpen: true,
    delay: 3000,
    context: {
      message:
        "My account has been disabled and I need help reactivating it. Please assist me with the reactivation process.",
      tags: ["disabled-account", "account-reactivation", "urgent"],
      attributes: {
        issue: "disabled-account",
        page: "disabled-account-page",
      },
    },
  })

  return (
    <div className="flex min-h-screen flex-col items-center justify-center relative overflow-hidden">
      {/* Professional background */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-b from-slate-900 via-gray-900 to-black"></div>

        {/* Subtle animated waves */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden">
          <svg className="absolute top-0 w-full" viewBox="0 0 1440 320" xmlns="http://www.w3.org/2000/svg">
            <path
              fill="rgba(30, 41, 59, 0.6)"
              fillOpacity="0.6"
              d="M0,192L48,176C96,160,192,128,288,133.3C384,139,480,181,576,186.7C672,192,768,160,864,154.7C960,149,1056,171,1152,165.3C1248,160,1344,128,1392,112L1440,96L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
            ></path>
          </svg>
        </div>
      </div>

      {/* Header Logo */}
      <Link href="/" className="absolute top-8 left-8 flex items-center space-x-3 z-20">
        <div className="w-12 h-12 bg-gradient-to-r from-amber-500 to-yellow-500 flex items-center justify-center p-2">
          <Image
            src="/images/capitalbridgelogo.png"
            alt="CapitalBridge Bank Logo"
            width={40}
            height={40}
            className="w-full h-full object-contain"
          />
        </div>
        <span className="font-bold text-2xl text-white">CapitalBridge Bank</span>
      </Link>

      {/* Main Content */}
      <div className="relative z-10 w-full max-w-md p-4">
        <Card className="bg-slate-900/80 backdrop-blur-lg border border-slate-700 shadow-xl">
          <CardHeader className="space-y-2 text-center">
            <div className="flex items-center justify-center mb-4">
              <AlertTriangle className="w-12 h-12 text-red-400" />
            </div>
            <CardTitle className="text-2xl font-bold text-white">Account Disabled</CardTitle>
            <CardDescription className="text-gray-300">Your account has been temporarily disabled</CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            <Alert className="bg-red-900/50 border-red-600">
              <AlertTriangle className="h-4 w-4 text-red-400" />
              <AlertDescription className="text-red-200">
                Your CapitalBridge Bank account has been disabled by our security team. This may be due to suspicious activity
                or a security concern.
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-white">To reactivate your account:</h3>

              <div className="space-y-3">
                <div className="flex items-center space-x-3 text-gray-300">
                  <Mail className="w-5 h-5 text-amber-400" />
                  <div>
                    <p className="font-medium">Email Support</p>
                    <p className="text-sm text-gray-400">{siteConfig.contact.email}</p>
                  </div>
                </div>

                <div className="flex items-center space-x-3 text-gray-300">
                  <Phone className="w-5 h-5 text-amber-400" />
                  <div>
                    <p className="font-medium">Call Support</p>
                    <p className="text-sm text-gray-400">{siteConfig.contact.phone}</p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-600">
                <h4 className="font-medium text-white mb-2">What to include in your message:</h4>
                <ul className="text-sm text-gray-300 space-y-1">
                  <li>• Your full name</li>
                  <li>• Account number (if available)</li>
                  <li>• Email address associated with your account</li>
                  <li>• Reason for account reactivation request</li>
                </ul>
              </div>
            </div>

            <div className="flex flex-col space-y-3">
              <Button
                onClick={() =>
                  openChat({
                    message:
                      "My account has been disabled and I need immediate assistance with reactivation. What documents or information do you need from me?",
                    tags: ["disabled-account", "urgent", "reactivation"],
                    attributes: {
                      issue: "disabled-account",
                      urgency: "high",
                    },
                  })
                }
                className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-black font-medium"
              >
                <MessageSquare className="w-4 h-4 mr-2" />
                Get Immediate Help
              </Button>

              <Button asChild variant="outline" className="w-full border-slate-600 text-white hover:bg-slate-800">
                <Link href="/">Return to Homepage</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
