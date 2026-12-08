import type { Metadata, Viewport } from "next"
import { Instrument_Serif, Inter_Tight, JetBrains_Mono } from "next/font/google"
import "./globals.css"

const sans = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"] })
const mono = JetBrains_Mono({ variable: "--font-jetbrains-mono", subsets: ["latin"] })
const serif = Instrument_Serif({ variable: "--font-instrument-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] })

export const metadata: Metadata = {
  title: { default: "ScaleMatrix AI · Sales", template: "%s · ScaleMatrix AI Sales" },
  description: "Today's leads for every ScaleMatrix AI sales rep: engage, connect, message, follow up.",
  applicationName: "ScaleMatrix AI Sales",
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#07070b" },
    { media: "(prefers-color-scheme: light)", color: "#f7f6fb" },
  ],
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${sans.variable} ${mono.variable} ${serif.variable} font-sans antialiased`}>
        <main className="mx-auto max-w-6xl px-4 py-5 sm:py-6">{children}</main>
      </body>
    </html>
  )
}
