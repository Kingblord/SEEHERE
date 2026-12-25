"use client"

import Link from "next/link"
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react"
import { PublicPageShell } from "@/components/public-page-shell"
import { useSiteConfig } from "@/lib/site-config"

export default function ContactPage() {
  const { config } = useSiteConfig()
  const address = [
    config.headquarters.address,
    `${config.headquarters.postalCode} ${config.headquarters.city}`,
    config.headquarters.country,
  ]
    .filter(Boolean)
    .join(", ")

  return (
    <PublicPageShell
      eyebrow="CONTACT"
      title="We are here to help"
      intro="Get support with your account, transfers, security questions, or general banking enquiries."
    >
      <div className="grid gap-6 sm:grid-cols-2">
        <a
          href={`tel:${config.contact.phone}`}
          className="rounded-xl border border-slate-200 p-6 hover:border-amber-500 dark:border-slate-700"
        >
          <Phone className="h-6 w-6 text-amber-500" />
          <h2 className="mt-4 font-bold text-slate-900 dark:text-white">Call us</h2>
          <p className="mt-2 text-slate-600 dark:text-slate-300">{config.contact.phone}</p>
        </a>

        <a
          href={`mailto:${config.contact.email}`}
          className="rounded-xl border border-slate-200 p-6 hover:border-amber-500 dark:border-slate-700"
        >
          <Mail className="h-6 w-6 text-amber-500" />
          <h2 className="mt-4 font-bold text-slate-900 dark:text-white">Email us</h2>
          <p className="mt-2 text-slate-600 dark:text-slate-300">{config.contact.email}</p>
        </a>

        <a
          href={`mailto:${config.contact.support}`}
          className="rounded-xl border border-slate-200 p-6 hover:border-amber-500 dark:border-slate-700"
        >
          <MessageCircle className="h-6 w-6 text-amber-500" />
          <h2 className="mt-4 font-bold text-slate-900 dark:text-white">Support desk</h2>
          <p className="mt-2 text-slate-600 dark:text-slate-300">{config.contact.support}</p>
        </a>

        <div className="rounded-xl border border-slate-200 p-6 dark:border-slate-700">
          <MapPin className="h-6 w-6 text-amber-500" />
          <h2 className="mt-4 font-bold text-slate-900 dark:text-white">Head office</h2>
          <p className="mt-2 text-slate-600 dark:text-slate-300">{address}</p>
        </div>

        <div className="rounded-xl border border-slate-200 p-6 dark:border-slate-700">
          <Clock className="h-6 w-6 text-amber-500" />
          <h2 className="mt-4 font-bold text-slate-900 dark:text-white">Opening hours</h2>
          <p className="mt-2 text-slate-600 dark:text-slate-300">{config.hours}</p>
        </div>

        {config.branches.length > 0 ? (
          <div className="rounded-xl border border-slate-200 p-6 dark:border-slate-700">
            <MapPin className="h-6 w-6 text-amber-500" />
            <h2 className="mt-4 font-bold text-slate-900 dark:text-white">Branches</h2>
            <ul className="mt-2 space-y-2 text-slate-600 dark:text-slate-300">
              {config.branches.map((branch) => (
                <li key={branch.name}>
                  <span className="font-medium text-slate-900 dark:text-white">{branch.name}</span>
                  {branch.address ? <span className="block text-sm">{branch.address}</span> : null}
                  {branch.phone ? <span className="block text-sm">{branch.phone}</span> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="sm:col-span-2 rounded-xl bg-slate-100 p-6 dark:bg-slate-800">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            For account-specific help, please{" "}
            <Link href="/login" className="font-semibold text-amber-600 hover:underline">
              sign in
            </Link>{" "}
            and use support from your dashboard.
          </p>
        </div>
      </div>
    </PublicPageShell>
  )
}
