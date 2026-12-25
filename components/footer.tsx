"use client"

import Link from "next/link"
import { Building } from "lucide-react"
import { bankInfo } from "@/lib/bank-info"
import { useSiteConfig } from "@/lib/site-config"

export function Footer() {
  const { config } = useSiteConfig()
  const regulators = config.regulators.slice(0, 2)

  return (
    <footer className="w-full border-t-2 border-slate-700 bg-slate-900">
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Building className="h-6 w-6 text-amber-500" />
              <span className="text-lg font-bold text-white">CAPITALBRIDGE BANK</span>
            </div>
            <p className="text-sm text-gray-400">
              {bankInfo.legalName}
              <br />
              {config.headquarters.address}
              <br />
              {config.headquarters.postalCode} {config.headquarters.city}
              <br />
              {config.headquarters.country}
            </p>
            <p className="text-sm text-gray-400">
              {bankInfo.registration.chamberOfCommerce}
              <br />
              {bankInfo.registration.taxId}
            </p>
          </div>

          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-white">Contact</h3>
            <p className="text-sm text-gray-400">
              Telefoon: {config.contact.phone}
              <br />
              E-mail: {config.contact.email}
              <br />
              Support: {config.contact.support}
            </p>
            <p className="text-sm text-gray-400">SWIFT/BIC: {config.swiftCode}</p>
          </div>

          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-white">Links</h3>
            <ul className="space-y-2">
              <li>
                <Link href="/terms" className="text-sm text-gray-400 hover:text-amber-400 hover:underline">
                  Algemene Voorwaarden
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="text-sm text-gray-400 hover:text-amber-400 hover:underline">
                  Privacybeleid
                </Link>
              </li>
              <li>
                <Link href="/security" className="text-sm text-gray-400 hover:text-amber-400 hover:underline">
                  Veiligheid
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-sm text-gray-400 hover:text-amber-400 hover:underline">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-white">Toezichthouders</h3>
            <p className="text-sm text-gray-400">
              Onder toezicht van:
              {regulators.map((regulator) => (
                <span key={regulator.name}>
                  <br />
                  {regulator.name}
                </span>
              ))}
            </p>
            <p className="text-sm text-gray-400">
              {config.depositGuarantee.scheme}
              <br />
              {config.depositGuarantee.coverage}
            </p>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-800 text-center">
          <p className="text-sm font-bold text-gray-400">
            © {new Date().getFullYear()} CAPITALBRIDGE BANK N.A. ALL RIGHTS RESERVED.
          </p>
        </div>
      </div>
    </footer>
  )
}
