"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { AppModal } from "@/components/ui/app-shell"
import { SiteConfigCard } from "@/components/admin/site-config-card"
import { ActionFeesCard } from "@/components/admin/action-fees-card"
import { AccountMaintenanceCard } from "@/components/admin/account-maintenance-card"
import { SupportedTokensCard } from "@/components/admin/supported-tokens-card"
import { AccountTiersCard } from "@/components/admin/account-tiers-card"
import {
  Banknote,
  Bell,
  Check,
  Globe,
  Lock,
  Settings,
  Shield,
  SwitchCamera,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react"

interface SystemSettings {
  registrationEnabled: boolean
  kycRequired: boolean
  maintenanceMode: boolean
  cryptoEnabled: boolean
  defaultCurrency: string
  supportEmail: string
  supportPhone: string
  maxTransferLimit: number
  minTransferLimit: number
  maxLoginAttempts: number
  sessionTimeout: number
}

const DEFAULT_SETTINGS: SystemSettings = {
  registrationEnabled: true,
  kycRequired: true,
  maintenanceMode: false,
  cryptoEnabled: true,
  defaultCurrency: "USD",
  supportEmail: "",
  supportPhone: "",
  maxTransferLimit: 50000,
  minTransferLimit: 1,
  maxLoginAttempts: 5,
  sessionTimeout: 30,
}

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true)
  const [settings, setSettings] = useState<SystemSettings>({ ...DEFAULT_SETTINGS })
  const [originalSettings, setOriginalSettings] = useState<SystemSettings>({ ...DEFAULT_SETTINGS })
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [saveMessage, setSaveMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [resetDialogOpen, setResetDialogOpen] = useState(false)
  const [hasChanges, setHasChanges] = useState(false)
  const [editingCurrency, setEditingCurrency] = useState(false)

  const SETTINGS_DOC_ID = "adminSettings"

  useEffect(() => {
    let active = true

    async function fetchSettings() {
      setLoading(true)
      try {
        const { getDoc, doc } = await import("firebase/firestore")
        const { db } = await import("@/lib/firebase")

        const settingsSnap = await getDoc(doc(db, "settings", SETTINGS_DOC_ID))

        if (!active) return

        if (settingsSnap.exists()) {
          const data = settingsSnap.data()
          const merged: SystemSettings = {
            registrationEnabled:
              data.registrationEnabled !== undefined ? data.registrationEnabled : DEFAULT_SETTINGS.registrationEnabled,
            kycRequired:
              data.kycRequired !== undefined ? data.kycRequired : DEFAULT_SETTINGS.kycRequired,
            maintenanceMode:
              data.maintenanceMode !== undefined ? data.maintenanceMode : DEFAULT_SETTINGS.maintenanceMode,
            cryptoEnabled:
              data.cryptoEnabled !== undefined ? data.cryptoEnabled : DEFAULT_SETTINGS.cryptoEnabled,
            defaultCurrency: data.defaultCurrency || DEFAULT_SETTINGS.defaultCurrency,
            supportEmail: data.supportEmail || DEFAULT_SETTINGS.supportEmail,
            supportPhone: data.supportPhone || DEFAULT_SETTINGS.supportPhone,
            maxTransferLimit:
              data.maxTransferLimit !== undefined
                ? Number(data.maxTransferLimit)
                : DEFAULT_SETTINGS.maxTransferLimit,
            minTransferLimit:
              data.minTransferLimit !== undefined
                ? Number(data.minTransferLimit)
                : DEFAULT_SETTINGS.minTransferLimit,
            maxLoginAttempts:
              data.maxLoginAttempts !== undefined
                ? Number(data.maxLoginAttempts)
                : DEFAULT_SETTINGS.maxLoginAttempts,
            sessionTimeout:
              data.sessionTimeout !== undefined
                ? Number(data.sessionTimeout)
                : DEFAULT_SETTINGS.sessionTimeout,
          }
          setSettings(merged)
          setOriginalSettings({ ...merged })
        } else {
          setSettings({ ...DEFAULT_SETTINGS })
          setOriginalSettings({ ...DEFAULT_SETTINGS })
        }
      } catch (error) {
        console.error("Error fetching settings:", error)
        setSaveMessage({ type: "error", text: "Failed to load settings." })
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchSettings()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    setHasSettingsChanged()
  }, [settings])

  function setHasSettingsChanged() {
    const changed =
      settings.registrationEnabled !== originalSettings.registrationEnabled ||
      settings.kycRequired !== originalSettings.kycRequired ||
      settings.maintenanceMode !== originalSettings.maintenanceMode ||
      settings.cryptoEnabled !== originalSettings.cryptoEnabled ||
      settings.defaultCurrency !== originalSettings.defaultCurrency ||
      settings.supportEmail !== originalSettings.supportEmail ||
      settings.supportPhone !== originalSettings.supportPhone ||
      settings.maxTransferLimit !== originalSettings.maxTransferLimit ||
      settings.minTransferLimit !== originalSettings.minTransferLimit ||
      settings.maxLoginAttempts !== originalSettings.maxLoginAttempts ||
      settings.sessionTimeout !== originalSettings.sessionTimeout
    setHasChanges(changed)
  }

  async function saveSettings() {
    setSaving(true)
    setSaveMessage(null)
    try {
      const { setDoc, doc } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")

      await setDoc(doc(db, "settings", SETTINGS_DOC_ID), {
        registrationEnabled: settings.registrationEnabled,
        kycRequired: settings.kycRequired,
        maintenanceMode: settings.maintenanceMode,
        cryptoEnabled: settings.cryptoEnabled,
        defaultCurrency: settings.defaultCurrency,
        supportEmail: settings.supportEmail,
        supportPhone: settings.supportPhone,
        maxTransferLimit: Number(settings.maxTransferLimit),
        minTransferLimit: Number(settings.minTransferLimit),
        maxLoginAttempts: Number(settings.maxLoginAttempts),
        sessionTimeout: Number(settings.sessionTimeout),
        updatedAt: new Date(),
      })

      setOriginalSettings({ ...settings })
      setHasChanges(false)
      setSaveMessage({ type: "success", text: "Settings saved successfully." })
    } catch (error) {
      console.error("Error saving settings:", error)
      setSaveMessage({ type: "error", text: "Failed to save settings." })
    } finally {
      setSaving(false)
    }
  }

  async function confirmReset() {
    setResetting(true)
    setSaveMessage(null)
    try {
      const { setDoc, doc } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")

      await setDoc(doc(db, "settings", SETTINGS_DOC_ID), {
        ...DEFAULT_SETTINGS,
        updatedAt: new Date(),
      })

      setSettings({ ...DEFAULT_SETTINGS })
      setOriginalSettings({ ...DEFAULT_SETTINGS })
      setHasChanges(false)
      setSaveMessage({ type: "success", text: "Settings reset to defaults." })
      setResetDialogOpen(false)
    } catch (error) {
      console.error("Error resetting settings:", error)
      setSaveMessage({ type: "error", text: "Failed to reset settings." })
    } finally {
      setResetting(false)
    }
  }

  function handleResetClick() {
    setSaveMessage(null)
    setResetDialogOpen(true)
  }

  function updateSetting<K extends keyof SystemSettings>(key: K, value: SystemSettings[K]) {
    setSettings((prev) => ({ ...prev, [key]: value }))
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-amber-500 border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 md:text-3xl">System Settings</h1>
          <p className="mt-1 text-sm text-slate-400">
            Configure global system settings and preferences.
          </p>
        </div>
        <Button
          onClick={handleResetClick}
          variant="outline"
          className="border-red-500/40 text-red-300 hover:bg-red-500/10"
        >
          <XCircle className="mr-2 h-4 w-4" />
          Reset to Defaults
        </Button>
      </div>

      {saveMessage && (
        <div
          className={`rounded-lg border p-3 text-sm ${
            saveMessage.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/40 bg-red-500/10 text-red-300"
          }`}
        >
          {saveMessage.text}
        </div>
      )}

      {/* General Settings */}
      <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg font-semibold text-slate-100">
            <Globe className="h-5 w-5 text-amber-400" />
            General Settings
          </CardTitle>
          <CardDescription className="text-slate-400">
            Basic system-wide configuration options.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Default Currency</p>
              <div className="flex items-center gap-2">
                <Input
                  type="text"
                  value={settings.defaultCurrency}
                  onChange={(e) => updateSetting("defaultCurrency", e.target.value.toUpperCase())}
                  placeholder="USD"
                  className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
                />
              </div>
              <p className="text-xs text-slate-500">ISO 4217 currency code (e.g. USD, EUR, GBP)</p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Support Email</p>
              <Input
                type="email"
                value={settings.supportEmail}
                onChange={(e) => updateSetting("supportEmail", e.target.value)}
                placeholder="support@bank.com"
                className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
              />
              <p className="text-xs text-slate-500">Primary support email address</p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Support Phone</p>
              <Input
                type="text"
                value={settings.supportPhone}
                onChange={(e) => updateSetting("supportPhone", e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
              />
              <p className="text-xs text-slate-500">Primary support phone number</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Feature Toggles */}
      <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg font-semibold text-slate-100">
            <SwitchCamera className="h-5 w-5 text-amber-400" />
            Feature Toggles
          </CardTitle>
          <CardDescription className="text-slate-400">
            Enable or disable system features.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            <label className="flex items-center gap-4 rounded-lg border border-slate-700/50 bg-slate-800/40 p-4 cursor-pointer transition hover:border-slate-600">
              <Checkbox
                checked={settings.registrationEnabled}
                onCheckedChange={(checked) => updateSetting("registrationEnabled", checked === true)}
                className="accent-amber-500"
              />
              <div>
                <p className="font-medium text-slate-200 text-sm">User Registration</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Allow new users to create accounts. Disable to prevent new sign-ups.
                </p>
              </div>
            </label>

            <label className="flex items-center gap-4 rounded-lg border border-slate-700/50 bg-slate-800/40 p-4 cursor-pointer transition hover:border-slate-600">
              <Checkbox
                checked={settings.kycRequired}
                onCheckedChange={(checked) => updateSetting("kycRequired", checked === true)}
                className="accent-amber-500"
              />
              <div>
                <p className="font-medium text-slate-200 text-sm">KYC Verification Required</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Require identity verification (KYC) before users can access banking features.
                </p>
              </div>
            </label>

            <label className="flex items-center gap-4 rounded-lg border border-slate-700/50 bg-slate-800/40 p-4 cursor-pointer transition hover:border-slate-600">
              <Checkbox
                checked={settings.cryptoEnabled}
                onCheckedChange={(checked) => updateSetting("cryptoEnabled", checked === true)}
                className="accent-amber-500"
              />
              <div>
                <p className="font-medium text-slate-200 text-sm">Cryptocurrency Services</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enable or disable cryptocurrency wallet and trading features.
                </p>
              </div>
            </label>

            <label className="flex items-center gap-4 rounded-lg border border-slate-700/50 bg-slate-800/40 p-4 cursor-pointer transition hover:border-slate-600">
              <Checkbox
                checked={settings.maintenanceMode}
                onCheckedChange={(checked) => updateSetting("maintenanceMode", checked === true)}
                className="accent-amber-500"
              />
              <div>
                <p className="font-medium text-slate-200 text-sm">Maintenance Mode</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enable maintenance mode to temporarily disable user access to the system.
                </p>
              </div>
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Transfer Limits */}
      <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg font-semibold text-slate-100">
            <Banknote className="h-5 w-5 text-amber-400" />
            Transfer Limits
          </CardTitle>
          <CardDescription className="text-slate-400">
            Configure minimum and maximum transfer limits.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Minimum Transfer Limit</p>
              <div className="flex items-center gap-2">
                <span className="text-slate-400 text-sm">{settings.defaultCurrency}</span>
                <Input
                  type="number"
                  value={String(settings.minTransferLimit)}
                  onChange={(e) => updateSetting("minTransferLimit", Number(e.target.value) || 0)}
                  min={0}
                  className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
                />
              </div>
              <p className="text-xs text-slate-500">Minimum amount allowed for a single transfer</p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Maximum Transfer Limit</p>
              <div className="flex items-center gap-2">
                <span className="text-slate-400 text-sm">{settings.defaultCurrency}</span>
                <Input
                  type="number"
                  value={String(settings.maxTransferLimit)}
                  onChange={(e) => updateSetting("maxTransferLimit", Number(e.target.value) || 0)}
                  min={0}
                  className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
                />
              </div>
              <p className="text-xs text-slate-500">Maximum amount allowed for a single transfer</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Security Settings */}
      <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg font-semibold text-slate-100">
            <Shield className="h-5 w-5 text-amber-400" />
            Security Settings
          </CardTitle>
          <CardDescription className="text-slate-400">
            Configure security parameters and session limits.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Max Login Attempts</p>
              <Input
                type="number"
                value={String(settings.maxLoginAttempts)}
                onChange={(e) => updateSetting("maxLoginAttempts", Number(e.target.value) || 1)}
                min={1}
                className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
              />
              <p className="text-xs text-slate-500">
                Maximum failed login attempts before account lockout
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Session Timeout (minutes)</p>
              <Input
                type="number"
                value={String(settings.sessionTimeout)}
                onChange={(e) => updateSetting("sessionTimeout", Number(e.target.value) || 5)}
                min={1}
                className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
              />
              <p className="text-xs text-slate-500">Session idle timeout in minutes</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Website & contact details */}
      <SiteConfigCard />

      {/* Per-action fees */}
      <ActionFeesCard />

      {/* Account number maintenance */}
      <AccountMaintenanceCard />

            {/* Supported tokens */}
            <SupportedTokensCard />

                        {/* Account tiers & limits */}
                        <AccountTiersCard />

      {/* Save bar */}
      <div
        className={`sticky bottom-0 rounded-lg border bg-gradient-to-br from-slate-800/90 to-slate-900/90 p-4 ${
          hasChanges ? "border-amber-500/40" : "border-slate-700/50"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {hasChanges ? (
              <p className="flex items-center gap-2 text-sm text-amber-300">
                <Bell className="h-4 w-4" />
                You have unsaved changes
              </p>
            ) : (
              <p className="text-sm text-slate-500">All settings are saved</p>
            )}
          </div>
          <Button
            onClick={saveSettings}
            disabled={saving || !hasChanges}
            className="bg-amber-600 hover:bg-amber-500 text-white"
          >
            {saving ? (
              <>
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2" />
                Saving...
              </>
            ) : (
              <>
                <Check className="mr-2 h-4 w-4" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Reset Confirmation Dialog */}
      <AppModal
        open={resetDialogOpen}
        onOpenChange={setResetDialogOpen}
        size="xs"
        className="bg-slate-900 border-slate-700"
        title={<span className="text-slate-100">Reset Settings</span>}
        description={
          <span className="text-slate-400">
            This will reset all system settings to their default values. This action cannot be undone.
          </span>
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setResetDialogOpen(false)}
              className="border-slate-700 text-slate-400 hover:bg-slate-800"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmReset}
              disabled={resetting}
              variant="outline"
              className="border-red-500/40 text-red-300 hover:bg-red-500/10"
            >
              {resetting ? "Resetting..." : "Reset to Defaults"}
            </Button>
          </>
        }
      >
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4">
          <p className="flex items-center gap-2 text-sm text-red-300">
            <XCircle className="h-4 w-4" />
            <span className="font-medium">Warning:</span> This will reset all settings to factory defaults.
          </p>
        </div>
      </AppModal>
    </div>
  )
}