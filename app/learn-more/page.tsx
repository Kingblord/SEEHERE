import Link from "next/link"
import { CheckCircle2 } from "lucide-react"
import { PublicPageShell } from "@/components/public-page-shell"

const benefits = ["Manage checking, savings, and investment accounts in one secure workspace.", "Move money quickly with clear confirmation and transaction history.", "Monitor balances, statements, notifications, and support from any device.", "Keep control of your preferences, display currency, and security settings."]

export default function LearnMorePage() {
  return <PublicPageShell eyebrow="CAPITALBRIDGE PLATFORM" title="Banking built around your decisions" intro="Everything you need to understand, manage, and move your money with confidence.">
    <div className="grid gap-8 md:grid-cols-2">
      <div><h2 className="text-2xl font-bold text-slate-900 dark:text-white">Your financial command center</h2><p className="mt-3 leading-7 text-slate-600 dark:text-slate-300">CapitalBridge Bank brings everyday banking tools together in a focused, transparent experience. Sign in to see your live accounts and personalized dashboard.</p><Link href="/register" className="mt-6 inline-flex rounded-lg bg-amber-500 px-5 py-3 font-bold text-black hover:bg-amber-400">Open an account</Link></div>
      <ul className="space-y-4">{benefits.map((benefit) => <li key={benefit} className="flex gap-3 text-slate-700 dark:text-slate-200"><CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-emerald-500" />{benefit}</li>)}</ul>
    </div>
  </PublicPageShell>
}
