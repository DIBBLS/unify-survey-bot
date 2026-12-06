import './globals.css'
import './v2.css'
import type { Metadata } from 'next'
import Script from 'next/script'
import SmoothScroll from '@/components/smooth-scroll'

export const metadata: Metadata = {
  title: 'Unify Survey — surveys that live inside WhatsApp',
  description: 'Build a survey in minutes. People answer one question at a time, right in WhatsApp.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    // suppressHydrationWarning: the blocking theme script below sets
    // data-theme before hydration, so the client DOM legitimately differs
    // from SSR HTML on this attribute.
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Playfair+Display:wght@700&display=swap"
        />
        <Script
          id="theme"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        <SmoothScroll />
        {children}
      </body>
    </html>
  )
}
