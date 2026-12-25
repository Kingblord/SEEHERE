"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Copy, CheckCircle, AlertCircle } from "lucide-react"

export function EnvSetupGuide() {
  const [copied, setCopied] = useState<string | null>(null)
  const [envValues, setEnvValues] = useState({
    NEXT_PUBLIC_FIREBASE_API_KEY: "",
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: "",
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "",
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "",
    NEXT_PUBLIC_FIREBASE_APP_ID: "",
    NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: "",
  })

  const handleChange = (key: string, value: string) => {
    setEnvValues((prev) => ({ ...prev, [key]: value }))
  }

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    setCopied(label)
    setTimeout(() => setCopied(null), 2000)
  }

  const generateEnvFile = () => {
    const envContent = Object.entries(envValues)
      .map(([key, value]) => `${key}=${value}`)
      .join("\n")

    copyToClipboard(envContent, "env")
  }

  return (
    <Card className="w-full max-w-4xl mx-auto bg-slate-900 border-amber-600/30 text-white">
      <CardHeader className="bg-gradient-to-r from-slate-900 to-slate-800 border-b border-amber-600/20">
        <CardTitle className="text-2xl font-bold text-amber-500">CAPITALBRIDGE BANK ENVIRONMENT SETUP</CardTitle>
        <CardDescription className="text-slate-300">
          Configure your Firebase environment variables for CapitalBridge Bank
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-6 pb-2">
        <Alert className="mb-6 bg-amber-500/10 border-amber-500/30 text-amber-300">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Important</AlertTitle>
          <AlertDescription>
            These environment variables are required for CapitalBridge Bank to function properly. Add them to your .env.local
            file or your hosting platform's environment variables.
          </AlertDescription>
        </Alert>

        <div className="space-y-4">
          {Object.keys(envValues).map((key) => (
            <div key={key} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
              <label htmlFor={key} className="font-mono text-sm text-slate-300">
                {key}
              </label>
              <Input
                id={key}
                value={envValues[key as keyof typeof envValues]}
                onChange={(e) => handleChange(key, e.target.value)}
                className="col-span-2 bg-slate-800 border-slate-700 text-white"
                placeholder={`Enter your ${key}`}
              />
            </div>
          ))}
        </div>
      </CardContent>
      <CardFooter className="flex flex-col sm:flex-row gap-4 pt-6 border-t border-amber-600/20">
        <Button
          onClick={generateEnvFile}
          className="w-full sm:w-auto bg-amber-600 hover:bg-amber-700 text-black font-bold"
        >
          {copied === "env" ? (
            <>
              <CheckCircle className="mr-2 h-4 w-4" /> Copied to Clipboard
            </>
          ) : (
            <>
              <Copy className="mr-2 h-4 w-4" /> Copy as .env Format
            </>
          )}
        </Button>
        <Button
          variant="outline"
          className="w-full sm:w-auto border-amber-600/50 text-amber-500 hover:bg-amber-900/20"
          onClick={() => {
            window.open("https://console.firebase.google.com/", "_blank")
          }}
        >
          Open Firebase Console
        </Button>
      </CardFooter>
    </Card>
  )
}
