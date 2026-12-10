import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './styles.css'

const title = 'WellDent Dental Care'
const description =
  'Patients can book and manage dental visits with automatic confirmation, while clinic administrators coordinate schedules, care teams, services, reviews, and reports.'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title,
  description,
  robots: { follow: false, index: false },
  icons: { icon: '/favicon.svg' },
  openGraph: { title, description },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-zinc-950 antialiased">
        <div id="root" tabIndex={-1}>
          {children}
        </div>
      </body>
    </html>
  )
}
