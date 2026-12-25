import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { MainNav } from "@/components/main-nav"
import { Footer } from "@/components/footer"

type PublicPageShellProps = {
  eyebrow: string
  title: string
  intro: string
  children: React.ReactNode
}

export function PublicPageShell({ eyebrow, title, intro, children }: PublicPageShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-50 w-full border-b border-amber-600/30 bg-slate-900/95 backdrop-blur">
        <div className="container flex h-16 items-center">
          <MainNav />
          <div className="ml-auto flex items-center gap-3">
            <Link href="/login"><Button variant="ghost">Login</Button></Link>
            <Link href="/register"><Button>Register</Button></Link>
          </div>
        </div>
      </header>
      <main className="flex-1">
        <section className="border-b border-slate-200 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 px-4 py-20 text-white dark:border-slate-800">
          <div className="container mx-auto max-w-5xl">
            <p className="mb-4 text-sm font-bold tracking-[0.2em] text-amber-400">{eyebrow}</p>
            <h1 className="max-w-3xl text-4xl font-black tracking-tight sm:text-5xl">{title}</h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">{intro}</p>
          </div>
        </section>
        <section className="container mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-10">
            {children}
          </div>
          <Link href="/" className="mt-8 inline-flex">
            <Button variant="outline"><ArrowLeft className="mr-2 h-4 w-4" />Back to home</Button>
          </Link>
        </section>
      </main>
      <Footer />
    </div>
  )
}
