"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { doc, onSnapshot } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { bankInfo } from "@/lib/bank-info"

export const SITE_CONFIG_DOC = "siteConfig"

export interface SiteRegulator {
  name: string
  website: string
}

export interface SiteBranch {
  name: string
  address: string
  phone: string
  hours: string
}

export interface SiteConfig {
  contact: {
    phone: string
    email: string
    support: string
    whatsapp: string
  }
  headquarters: {
    address: string
    postalCode: string
    city: string
    province: string
    country: string
  }
  hours: string
  swiftCode: string
  swiftBic: string
  routingDomestic: string
  depositGuarantee: {
    scheme: string
    coverage: string
    website: string
  }
  regulators: SiteRegulator[]
  branches: SiteBranch[]
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  contact: {
    phone: bankInfo.contact.phone,
    email: bankInfo.contact.email,
    support: bankInfo.contact.support,
    whatsapp: "",
  },
  headquarters: { ...bankInfo.headquarters },
  hours: "Mon-Fri: 9:00-17:00",
  swiftCode: bankInfo.swift.code,
  swiftBic: bankInfo.swift.bic,
  routingDomestic: bankInfo.routing.domestic,
  depositGuarantee: { ...bankInfo.depositGuarantee },
  regulators: bankInfo.regulators.map((r) => ({ ...r })),
  branches: bankInfo.branches.map((b) => ({ ...b })),
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0 ? value : fallback
}

function asArray<T>(value: unknown, fallback: T[], mapper: (raw: any) => T): T[] {
  if (!Array.isArray(value)) return fallback
  const mapped = value.filter((item) => item && typeof item === "object").map(mapper)
  return mapped.length > 0 ? mapped : fallback
}

/**
 * Merges a stored document over the defaults so partially-filled configs
 * (or configs written before a field existed) never render blanks.
 */
export function mergeSiteConfig(raw: Record<string, any> | null | undefined): SiteConfig {
  if (!raw) return DEFAULT_SITE_CONFIG
  const d = DEFAULT_SITE_CONFIG
  return {
    contact: {
      phone: asString(raw.contact?.phone, d.contact.phone),
      email: asString(raw.contact?.email, d.contact.email),
      support: asString(raw.contact?.support, d.contact.support),
      whatsapp: typeof raw.contact?.whatsapp === "string" ? raw.contact.whatsapp : d.contact.whatsapp,
    },
    headquarters: {
      address: asString(raw.headquarters?.address, d.headquarters.address),
      postalCode: asString(raw.headquarters?.postalCode, d.headquarters.postalCode),
      city: asString(raw.headquarters?.city, d.headquarters.city),
      province: asString(raw.headquarters?.province, d.headquarters.province),
      country: asString(raw.headquarters?.country, d.headquarters.country),
    },
    hours: asString(raw.hours, d.hours),
    swiftCode: asString(raw.swiftCode, d.swiftCode),
    swiftBic: asString(raw.swiftBic, d.swiftBic),
    routingDomestic: asString(raw.routingDomestic, d.routingDomestic),
    depositGuarantee: {
      scheme: asString(raw.depositGuarantee?.scheme, d.depositGuarantee.scheme),
      coverage: asString(raw.depositGuarantee?.coverage, d.depositGuarantee.coverage),
      website: asString(raw.depositGuarantee?.website, d.depositGuarantee.website),
    },
    regulators: asArray<SiteRegulator>(raw.regulators, d.regulators, (r) => ({
      name: asString(r.name, "Regulator"),
      website: typeof r.website === "string" ? r.website : "",
    })),
    branches: asArray<SiteBranch>(raw.branches, d.branches, (b) => ({
      name: asString(b.name, "Branch"),
      address: asString(b.address, ""),
      phone: asString(b.phone, ""),
      hours: asString(b.hours, d.hours),
    })),
  }
}

interface SiteConfigContextValue {
  config: SiteConfig
  loading: boolean
  source: "firestore" | "default"
}

const SiteConfigContext = createContext<SiteConfigContextValue>({
  config: DEFAULT_SITE_CONFIG,
  loading: false,
  source: "default",
})

/**
 * Live site configuration. Starts from the static defaults so first paint is
 * never blank, then swaps in the Firestore document once it arrives.
 */
export function SiteConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG)
  const [loading, setLoading] = useState(true)
  const [source, setSource] = useState<"firestore" | "default">("default")

  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined

    try {
      unsubscribe = onSnapshot(
        doc(db, "settings", SITE_CONFIG_DOC),
        (snapshot) => {
          if (!active) return
          setConfig(mergeSiteConfig(snapshot.exists() ? (snapshot.data() as Record<string, any>) : null))
          setSource(snapshot.exists() ? "firestore" : "default")
          setLoading(false)
        },
        () => {
          if (!active) return
          setLoading(false)
        },
      )
    } catch {
      setLoading(false)
    }

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  return (
    <SiteConfigContext.Provider value={{ config, loading, source }}>{children}</SiteConfigContext.Provider>
  )
}

export function useSiteConfig() {
  return useContext(SiteConfigContext)
}
