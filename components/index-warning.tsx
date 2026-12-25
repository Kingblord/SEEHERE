"use client"

import { useState } from "react"
import { AlertCircle } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

export function IndexWarning() {
  const [dismissed, setDismissed] = useState(true)

  if (dismissed) {
    return null
  }

  return (
    <Alert className="mb-6">
      <AlertCircle className="h-4 w-4" />
      <div className="flex-1">
        <AlertTitle>Firestore Indexes Required</AlertTitle>
        <AlertDescription>
          <p className="mb-2">
            Some features may not work correctly until Firestore indexes are created. If you're the administrator of
            this Firebase project, please create the required indexes in the Firebase console.
          </p>
          <p className="text-sm text-muted-foreground">
            You can find the required index links in the browser console when errors occur.
          </p>
        </AlertDescription>
      </div>
      <Button variant="outline" size="sm" onClick={() => setDismissed(true)}>
        Dismiss
      </Button>
    </Alert>
  )
}
