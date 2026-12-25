"use client"

import { useEffect, useState } from "react"
import { useTheme } from "next-themes"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AppSelect } from "@/components/ui/app-shell"
import { Separator } from "@/components/ui/separator"
import { TransactionPinCard } from "@/components/transaction-pin-card"
import { TransferLimitRequestCard } from "@/components/transfer-limit-request-card"
import { db } from "@/lib/firebase"
import { safeGetDoc } from "@/lib/safe-doc"
import { doc, setDoc, serverTimestamp } from "firebase/firestore"
import { getCurrentUser } from "@/lib/auth-utils"

interface UserSettings {
  emailNotifications: boolean
  smsNotifications: boolean
  marketingEmails: boolean
  twoFactorAuth: boolean
  loginAlerts: boolean
  darkMode: boolean
  currency: string
  language: string
  timezone: string
  dateFormat: string
  compactMode: boolean
  showBalances: boolean
}

interface AddressFields {
  address: string
  addressLine2: string
  city: string
  state: string
  zipCode: string
  country: string
}

const defaultSettings: UserSettings = {
  emailNotifications: true,
  smsNotifications: false,
  marketingEmails: false,
  twoFactorAuth: false,
  loginAlerts: true,
  darkMode: false,
  currency: "EUR",
  language: "en",
  timezone: "Europe/Sofia",
  dateFormat: "dd/MM/yyyy",
  compactMode: false,
  showBalances: true,
}

const defaultAddress: AddressFields = {
  address: "",
  addressLine2: "",
  city: "",
  state: "",
  zipCode: "",
  country: "",
}

const currencies = [
  ["EUR", "Euro (€)"],
  ["USD", "US Dollar ($)"],
  ["GBP", "British Pound (£)"],
  ["CHF", "Swiss Franc (CHF)"],
  ["CAD", "Canadian Dollar (CA$)"],
  ["AUD", "Australian Dollar (A$)"],
  ["JPY", "Japanese Yen (¥)"],
] as const

export default function SettingsPage() {
  const { setTheme } = useTheme()
  const [settings, setSettings] = useState<UserSettings>(defaultSettings)
  const [address, setAddress] = useState<AddressFields>(defaultAddress)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    const fetchUserSettings = async () => {
      const user = getCurrentUser()
      if (!user) {
        setLoading(false)
        return
      }

      try {
        const userSnapshot = await safeGetDoc(doc(db, "users", user.uid), "users")
        const userData = userSnapshot.exists() ? userSnapshot.data()! : {}
        const savedSettings = userData.settings
        if (savedSettings) {
          const mergedSettings = { ...defaultSettings, ...savedSettings }
          setSettings(mergedSettings)
          setTheme(mergedSettings.darkMode ? "dark" : "light")
        }
        setAddress({
          address: userData.address || "",
          addressLine2: userData.addressLine2 || "",
          city: userData.city || "",
          state: userData.state || "",
          zipCode: userData.zipCode || "",
          country: userData.country || "",
        })
      } catch (fetchError) {
        console.error("Error fetching user settings:", fetchError)
        setError("We could not load your saved settings.")
      } finally {
        setLoading(false)
      }
    }

    fetchUserSettings()
  }, [setTheme])

  const handleToggle = (setting: keyof UserSettings) => {
    setSettings((previous) => ({ ...previous, [setting]: !previous[setting] }))
  }

  const updateSetting = <K extends keyof UserSettings>(setting: K, value: UserSettings[K]) => {
    setSettings((previous) => ({ ...previous, [setting]: value }))
  }

  const saveSettings = async () => {
    setSaving(true)
    setError("")
    setSuccess("")

    try {
      const user = getCurrentUser()
      if (!user) throw new Error("User not authenticated")

      await setDoc(
        doc(db, "users", user.uid),
        {
          settings,
          address: address.address,
          addressLine2: address.addressLine2,
          city: address.city,
          state: address.state,
          zipCode: address.zipCode,
          country: address.country,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      )
      setTheme(settings.darkMode ? "dark" : "light")
      window.dispatchEvent(new Event("user-settings-updated"))
      setSuccess("Your settings were saved successfully.")
    } catch (saveError) {
      console.error("Error saving settings:", saveError)
      setError("Failed to save settings. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="flex h-full items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Manage your account preferences, display, and security.</p>
      </div>

      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      {success && <Alert className="border-green-200 bg-green-50 text-green-800"><AlertDescription>{success}</AlertDescription></Alert>}

      <div className="grid gap-6">
        <Card>
          <CardHeader><CardTitle>Regional preferences</CardTitle><CardDescription>Choose how amounts, dates, and times appear across your banking experience.</CardDescription></CardHeader>
          <CardContent className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2"><Label>Preferred currency</Label><AppSelect value={settings.currency} onValueChange={(value) => updateSetting("currency", value)} options={currencies.map(([value, label]) => ({ value, label }))} /><p className="text-xs text-muted-foreground">Used for dashboard totals and converted balances.</p></div>
            <div className="space-y-2"><Label>Language</Label><AppSelect value={settings.language} onValueChange={(value) => updateSetting("language", value)} options={[{ value: "en", label: "English" }, { value: "bg", label: "Български" }]} /></div>
            <div className="space-y-2"><Label>Time zone</Label><AppSelect value={settings.timezone} onValueChange={(value) => updateSetting("timezone", value)} options={[{ value: "Europe/Sofia", label: "Sofia (EET)" }, { value: "Europe/London", label: "London (GMT)" }, { value: "America/New_York", label: "New York (ET)" }, { value: "America/Los_Angeles", label: "Los Angeles (PT)" }, { value: "Asia/Tokyo", label: "Tokyo (JST)" }]} /></div>
            <div className="space-y-2"><Label>Date format</Label><AppSelect value={settings.dateFormat} onValueChange={(value) => updateSetting("dateFormat", value)} options={[{ value: "dd/MM/yyyy", label: "31/12/2026" }, { value: "MM/dd/yyyy", label: "12/31/2026" }, { value: "yyyy-MM-dd", label: "2026-12-31" }]} /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Notifications</CardTitle><CardDescription>Choose which account updates you receive.</CardDescription></CardHeader>
          <CardContent className="space-y-4">{[["emailNotifications", "Email notifications", "Receive account activity and service updates by email."], ["smsNotifications", "SMS notifications", "Receive important alerts by text message."], ["marketingEmails", "Offers and product updates", "Receive promotional emails and new product announcements."], ["loginAlerts", "Login alerts", "Get notified when a new sign-in is detected."]].map(([key, title, description]) => <div key={key} className="flex items-center justify-between gap-4"><div className="space-y-0.5"><Label htmlFor={key}>{title}</Label><p className="text-sm text-muted-foreground">{description}</p></div><Switch id={key} checked={settings[key as keyof UserSettings] as boolean} onCheckedChange={() => handleToggle(key as keyof UserSettings)} /></div>)}</CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Appearance and privacy</CardTitle><CardDescription>Personalize your dashboard and control sensitive information.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4"><div><Label htmlFor="dark-mode">Dark mode</Label><p className="text-sm text-muted-foreground">Use a darker color theme in low-light environments.</p></div><Switch id="dark-mode" checked={settings.darkMode} onCheckedChange={() => handleToggle("darkMode")} /></div>
            <Separator />
            <div className="flex items-center justify-between gap-4"><div><Label htmlFor="compact-mode">Compact layout</Label><p className="text-sm text-muted-foreground">Fit more transactions and account details on screen.</p></div><Switch id="compact-mode" checked={settings.compactMode} onCheckedChange={() => handleToggle("compactMode")} /></div>
            <div className="flex items-center justify-between gap-4"><div><Label htmlFor="show-balances">Show balances</Label><p className="text-sm text-muted-foreground">Hide account balances when you are using the dashboard.</p></div><Switch id="show-balances" checked={settings.showBalances} onCheckedChange={() => handleToggle("showBalances")} /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Address</CardTitle><CardDescription>Update your residential address for card delivery and account correspondence.</CardDescription></CardHeader>
          <CardContent className="grid gap-5 md:grid-cols-2">
            <div className="md:col-span-2 space-y-2">
              <Label htmlFor="address">Address line 1</Label>
              <input
                id="address"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                value={address.address}
                onChange={(e) => setAddress((p) => ({ ...p, address: e.target.value }))}
                placeholder="123 Main Street"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="addressLine2">Address line 2 (optional)</Label>
              <input
                id="addressLine2"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                value={address.addressLine2}
                onChange={(e) => setAddress((p) => ({ ...p, addressLine2: e.target.value }))}
                placeholder="Apt, Suite, Unit"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="city">City</Label>
              <input
                id="city"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                value={address.city}
                onChange={(e) => setAddress((p) => ({ ...p, city: e.target.value }))}
                placeholder="Sofia"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="state">State / Province</Label>
              <input
                id="state"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                value={address.state}
                onChange={(e) => setAddress((p) => ({ ...p, state: e.target.value }))}
                placeholder="Sofia City"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="zipCode">ZIP / Postal code</Label>
              <input
                id="zipCode"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                value={address.zipCode}
                onChange={(e) => setAddress((p) => ({ ...p, zipCode: e.target.value }))}
                placeholder="1000"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="country">Country</Label>
              <input
                id="country"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                value={address.country}
                onChange={(e) => setAddress((p) => ({ ...p, country: e.target.value }))}
                placeholder="Bulgaria"
              />
            </div>
          </CardContent>
        </Card>

        <TransactionPinCard />

                <TransferLimitRequestCard />

                <Card>
          <CardHeader><CardTitle>Security</CardTitle><CardDescription>Protect your account and stay informed about access.</CardDescription></CardHeader>
          <CardContent className="space-y-4"><div className="flex items-center justify-between gap-4"><div><Label htmlFor="two-factor-auth">Two-factor authentication</Label><p className="text-sm text-muted-foreground">Add an extra verification step when signing in.</p></div><Switch id="two-factor-auth" checked={settings.twoFactorAuth} onCheckedChange={() => handleToggle("twoFactorAuth")} /></div><p className="text-xs text-muted-foreground">Two-factor enrollment will be required the next time you sign in after enabling it.</p></CardContent>
        </Card>

        <Button onClick={saveSettings} disabled={saving} className="w-fit">{saving ? "Saving..." : "Save settings"}</Button>
      </div>
    </div>
  )
}
