'use client'

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { Menu, X } from "lucide-react"
import { Button } from "@/components/ui/button"

export function MainNav() {
  const [menuOpen, setMenuOpen] = useState(false)
  return (
    <div className="flex items-center space-x-4 lg:space-x-6">
      <Link href="/" className="flex items-center space-x-3">
        <Image src="/images/capitalbridgelogo.png" alt="CapitalBridge Bank Logo" width={40} height={40} className="h-10 w-10" />
        <span className="font-black text-xl tracking-wider">CAPITALBRIDGE BANK</span>
      </Link>
      <div className="hidden md:flex items-center space-x-4 lg:space-x-6">
        <Link href="/#features" className="text-sm font-bold transition-colors hover:text-amber-600 tracking-wide">
          FEATURES
        </Link>
        <Link href="/#testimonials" className="text-sm font-bold transition-colors hover:text-amber-600 tracking-wide">
          TESTIMONIALS
        </Link>
        <Link href="/about" className="text-sm font-bold transition-colors hover:text-amber-600 tracking-wide">
          ABOUT
        </Link>
        <Link href="/contact" className="text-sm font-bold transition-colors hover:text-amber-600 tracking-wide">
          CONTACT
        </Link>
      </div>
      <div className="relative md:hidden">
        <Button
          variant="ghost"
          size="icon"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="public-mobile-menu"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
        </Button>
        {menuOpen ? (
          <nav
            id="public-mobile-menu"
            aria-label="Mobile navigation"
            className="absolute right-0 top-12 z-50 min-w-48 rounded-md border border-amber-500 bg-slate-900 p-2 shadow-lg"
          >
            <Link href="/#features" onClick={() => setMenuOpen(false)} className="block rounded px-3 py-2 font-bold text-white hover:bg-slate-800 hover:text-amber-400">
              FEATURES
            </Link>
            <Link href="/#testimonials" onClick={() => setMenuOpen(false)} className="block rounded px-3 py-2 font-bold text-white hover:bg-slate-800 hover:text-amber-400">
              TESTIMONIALS
            </Link>
            <Link href="/about" onClick={() => setMenuOpen(false)} className="block rounded px-3 py-2 font-bold text-white hover:bg-slate-800 hover:text-amber-400">
              ABOUT
            </Link>
            <Link href="/contact" onClick={() => setMenuOpen(false)} className="block rounded px-3 py-2 font-bold text-white hover:bg-slate-800 hover:text-amber-400">
              CONTACT
            </Link>
          </nav>
        ) : null}
      </div>
    </div>
  )
}
