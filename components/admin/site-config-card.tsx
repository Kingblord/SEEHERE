"use client"

import { useEffect, useMemo, useState } from "react"
import { doc, serverTimestamp, setDoc } from "firebase/firestore"
import { Building2, Check, Loader2, MapPin, Phone, Plus, RotateCcw, Trash2 } from "lucide-react"

import { db } from "@/lib/firebase"
import {
  DEFAULT_SITE_CONFIG,
  SITE_CONFIG_DOC,
  mergeSiteConfig,
  useSiteConfig,
  type SiteBranch,
  type SiteConfig,
  type SiteRegulator,
} from "@/lib/site-config"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

const inputClass =
  "bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"

const labelClass = "text-sm font-medium text-slate-300"
const hintClass = "text-xs text-slate-500"

type Field = {
  label: string
  value: string
  placeholder?: string
  hint?: string
  onChange: (value: string) => void
}

function FieldGrid({ fields }: { fields: Field[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {fields.map((field) => (
        <div className="space-y-2" key={field.label}>
          <p className={labelClass}>{field.label}</p>
          <Input
            value={field.value}
            placeholder={field.placeholder}
            onChange={(event) => field.onChange(event.target.value)}
            className={inputClass}
          />
          {field.hint ? <p className={hintClass}>{field.hint}</p> : null}
        </div>
      ))}
    </div>
  )
}

export function SiteConfigCard() {
  const { config, source } = useSiteConfig()
  const [draft, setDraft] = useState<SiteConfig>(config)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  // Re-sync whenever the live document changes underneath us.
  useEffect(() => {
    setDraft(config)
  }, [config])

  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(config),
    [draft, config],
  )

  const patch = <K extends keyof SiteConfig>(key: K, value: SiteConfig[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }))

  const patchNested = <K extends "contact" | "headquarters" | "depositGuarantee">(
    key: K,
    field: keyof SiteConfig[K],
    value: string,
  ) =>
    setDraft((prev) => ({ ...prev, [key]: { ...prev[key], [field]: value } }))

  const updateRegulator = (index: number, field: keyof SiteRegulator, value: string) =>
    setDraft((prev) => ({
      ...prev,
      regulators: prev.regulators.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }))

  const updateBranch = (index: number, field: keyof SiteBranch, value: string) =>
    setDraft((prev) => ({
      ...prev,
      branches: prev.branches.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }))

  const addRegulator = () =>
    setDraft((prev) => ({ ...prev, regulators: [...prev.regulators, { name: "", website: "" }] }))

  const removeRegulator = (index: number) =>
    setDraft((prev) => ({ ...prev, regulators: prev.regulators.filter((_, i) => i !== index) }))

  const addBranch = () =>
    setDraft((prev) => ({
      ...prev,
      branches: [...prev.branches, { name: "", address: "", phone: "", hours: prev.hours }],
    }))

  const removeBranch = (index: number) =>
    setDraft((prev) => ({ ...prev, branches: prev.branches.filter((_, i) => i !== index) }))

  const handleSave = async () => {
    setSaving(true)
    setMessage(null)
    try {
      await setDoc(
        doc(db, "settings", SITE_CONFIG_DOC),
        { ...draft, updatedAt: serverTimestamp() },
        { merge: true },
      )
      setMessage({ type: "success", text: "Website and contact details saved." })
    } catch (error) {
      console.error("Failed to save site config:", error)
      setMessage({ type: "error", text: "Could not save. Check your permissions and try again." })
    } finally {
      setSaving(false)
    }
  }

  const handleResetDraft = () => {
    setDraft(mergeSiteConfig(DEFAULT_SITE_CONFIG as unknown as Record<string, any>))
    setMessage(null)
  }

  return (
    <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg font-semibold text-slate-100">
          <Building2 className="h-5 w-5 text-amber-400" />
          Website &amp; Contact Details
        </CardTitle>
        <CardDescription className="text-slate-400">
          These values are shown on the public landing page, footer, contact page and receipts.
          {source === "default" ? " Currently using built-in defaults." : " Currently live from the database."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        {/* Contact */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-200">Contact channels</h3>
          </div>
          <FieldGrid
            fields={[
              {
                label: "Public phone",
                value: draft.contact.phone,
                placeholder: "+31 20 000 0000",
                onChange: (value) => patchNested("contact", "phone", value),
              },
              {
                label: "Public email",
                value: draft.contact.email,
                placeholder: "info@bank.com",
                onChange: (value) => patchNested("contact", "email", value),
              },
              {
                label: "Support email",
                value: draft.contact.support,
                placeholder: "support@bank.com",
                onChange: (value) => patchNested("contact", "support", value),
              },
              {
                label: "WhatsApp number",
                value: draft.contact.whatsapp,
                placeholder: "Optional",
                hint: "Leave empty to hide the WhatsApp card.",
                onChange: (value) => patchNested("contact", "whatsapp", value),
              },
            ]}
          />
        </section>

        {/* Headquarters */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-200">Head office</h3>
          </div>
          <FieldGrid
            fields={[
              {
                label: "Street address",
                value: draft.headquarters.address,
                onChange: (value) => patchNested("headquarters", "address", value),
              },
              {
                label: "Postal code",
                value: draft.headquarters.postalCode,
                onChange: (value) => patchNested("headquarters", "postalCode", value),
              },
              {
                label: "City",
                value: draft.headquarters.city,
                onChange: (value) => patchNested("headquarters", "city", value),
              },
              {
                label: "Province / Region",
                value: draft.headquarters.province,
                onChange: (value) => patchNested("headquarters", "province", value),
              },
              {
                label: "Country",
                value: draft.headquarters.country,
                onChange: (value) => patchNested("headquarters", "country", value),
              },
              {
                label: "Opening hours",
                value: draft.hours,
                placeholder: "Mon-Fri: 9:00-17:00",
                onChange: (value) => patch("hours", value),
              },
            ]}
          />
        </section>

        {/* Banking identifiers */}
        <section className="space-y-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-200">Banking identifiers</h3>
          <FieldGrid
            fields={[
              {
                label: "SWIFT code",
                value: draft.swiftCode,
                onChange: (value) => patch("swiftCode", value),
              },
              {
                label: "SWIFT BIC",
                value: draft.swiftBic,
                onChange: (value) => patch("swiftBic", value),
              },
              {
                label: "Domestic routing number",
                value: draft.routingDomestic,
                onChange: (value) => patch("routingDomestic", value),
              },
              {
                label: "Deposit guarantee scheme",
                value: draft.depositGuarantee.scheme,
                onChange: (value) => patchNested("depositGuarantee", "scheme", value),
              },
              {
                label: "Guarantee coverage",
                value: draft.depositGuarantee.coverage,
                onChange: (value) => patchNested("depositGuarantee", "coverage", value),
              },
              {
                label: "Guarantee website",
                value: draft.depositGuarantee.website,
                onChange: (value) => patchNested("depositGuarantee", "website", value),
              },
            ]}
          />
        </section>

        {/* Regulators */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-200">Regulators</h3>
            <Button
              type="button"
              variant="outline"
              onClick={addRegulator}
              className="border-slate-700 text-slate-300 hover:bg-slate-800"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add regulator
            </Button>
          </div>
          {draft.regulators.length === 0 ? (
            <p className={hintClass}>No regulators configured.</p>
          ) : (
            <div className="space-y-3">
              {draft.regulators.map((regulator, index) => (
                <div
                  key={`regulator-${index}`}
                  className="grid grid-cols-1 gap-3 rounded-lg border border-slate-700/50 bg-slate-900/40 p-3 md:grid-cols-[1fr_1fr_auto]"
                >
                  <Input
                    value={regulator.name}
                    placeholder="Regulator name"
                    onChange={(event) => updateRegulator(index, "name", event.target.value)}
                    className={inputClass}
                  />
                  <Input
                    value={regulator.website}
                    placeholder="https://regulator.example"
                    onChange={(event) => updateRegulator(index, "website", event.target.value)}
                    className={inputClass}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => removeRegulator(index)}
                    className="border-red-500/40 text-red-300 hover:bg-red-500/10"
                    aria-label={`Remove regulator ${index + 1}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Branches */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-200">Branches</h3>
            <Button
              type="button"
              variant="outline"
              onClick={addBranch}
              className="border-slate-700 text-slate-300 hover:bg-slate-800"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add branch
            </Button>
          </div>
          {draft.branches.length === 0 ? (
            <p className={hintClass}>No branches configured.</p>
          ) : (
            <div className="space-y-3">
              {draft.branches.map((branch, index) => (
                <div
                  key={`branch-${index}`}
                  className="space-y-3 rounded-lg border border-slate-700/50 bg-slate-900/40 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Branch {index + 1}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => removeBranch(index)}
                      className="border-red-500/40 text-red-300 hover:bg-red-500/10"
                      aria-label={`Remove branch ${index + 1}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <Input
                      value={branch.name}
                      placeholder="Branch name"
                      onChange={(event) => updateBranch(index, "name", event.target.value)}
                      className={inputClass}
                    />
                    <Input
                      value={branch.phone}
                      placeholder="Phone"
                      onChange={(event) => updateBranch(index, "phone", event.target.value)}
                      className={inputClass}
                    />
                    <Input
                      value={branch.address}
                      placeholder="Address"
                      onChange={(event) => updateBranch(index, "address", event.target.value)}
                      className={inputClass}
                    />
                    <Input
                      value={branch.hours}
                      placeholder="Hours"
                      onChange={(event) => updateBranch(index, "hours", event.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {message ? (
          <div
            className={`rounded-lg border p-3 text-sm ${
              message.type === "success"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/40 bg-red-500/10 text-red-300"
            }`}
          >
            {message.text}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-700/50 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={handleResetDraft}
            disabled={saving}
            className="border-slate-700 text-slate-300 hover:bg-slate-800"
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Reset draft
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving || !dirty}
            className="bg-amber-600 hover:bg-amber-500 text-white"
          >
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Check className="mr-2 h-4 w-4" />
                Save website details
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export default SiteConfigCard
