import type React from "react"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import Script from "next/script"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { UserPreferencesProvider } from "@/lib/user-preferences"
import { SiteConfigProvider } from "@/lib/site-config"
import { SupportedTokensProvider } from "@/lib/crypto/crypto-tokens"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "CapitalBridge Bank — Payments without the hassle",
  description: "Make payments without the hassle. CapitalBridge brings payment options together so you can focus on what matters.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <UserPreferencesProvider>
                      <SiteConfigProvider>
                        <SupportedTokensProvider>{children}</SupportedTokensProvider>
                      </SiteConfigProvider>
                    </UserPreferencesProvider>
        </ThemeProvider>

        {/* Smartsupp Live Chat Script */}
        <Script
                  id="smartsupp-script"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
                      var _smartsupp = _smartsupp || {};
                      _smartsupp.key = '0324f53ccc4c49a6a136cdca7865b1aae7eb74d8';
                      window.smartsupp||(function(d) {
                        var s,c,o=smartsupp=function(){ o._.push(arguments)};o._=[];
                        s=d.getElementsByTagName('script')[0];c=d.createElement('script');
                        c.type='text/javascript';c.charset='utf-8';c.async=true;
                        c.src='https://www.smartsuppchat.com/loader.js?';s.parentNode.insertBefore(c,s);
                      })(document);
            `,
          }}
        />

                <noscript>
                  <a href="https://www.smartsupp.com" target="_blank">Powered by Smartsupp</a>
                </noscript>
      </body>
    </html>
  )
}
