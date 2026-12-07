'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  DashboardSquare01Icon,
  Task01Icon,
  Add01Icon,
  PieChartIcon,
  Settings01Icon,
  Logout01Icon,
} from '@hugeicons/core-free-icons'
import { createClient } from '@/lib/supabase'
import Logo from './Logo'

const NAV = [
  { href: '/dashboard', label: 'Home', icon: DashboardSquare01Icon },
  { href: '/surveys', label: 'Surveys', icon: Task01Icon },
  { href: '/surveys?view=results', label: 'Results', icon: PieChartIcon, match: '/surveys/' },
  { href: '/settings', label: 'Settings', icon: Settings01Icon },
]

function isActive(pathname: string, href: string, match?: string) {
  if (match) return pathname.startsWith(match) && pathname !== '/surveys/new'
  if (href === '/surveys') return pathname === '/surveys' || pathname === '/surveys/new'
  return pathname.startsWith(href)
}

export default function AppShell({ userEmail, children }: { userEmail: string | null; children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const initial = (userEmail?.[0] ?? 'U').toUpperCase()

  const signOut = async () => {
    try {
      await createClient().auth.signOut()
    } finally {
      router.push('/login')
    }
  }

  return (
    <div className="u-app">
      <div className="u-shell">
        <aside className="u-sidebar">
          <div className="u-logo"><Logo /></div>
          <Link href="/surveys/new" className="u-btn u-btn-amber u-btn-block">
            <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} /> New survey
          </Link>
          <div style={{ height: 10 }} />
          {NAV.map((n) => (
            <Link key={n.label} href={n.href} className={`u-nav ${isActive(pathname, n.href, n.match) ? 'is-active' : ''}`}>
              <HugeiconsIcon icon={n.icon} size={18} strokeWidth={1.8} /> {n.label}
            </Link>
          ))}
          <div className="u-sidebar-spacer" />
          <div className="u-row" style={{ padding: '10px 8px 0' }}>
            <div className="u-logo-tile" style={{ borderRadius: '50%', width: 34, height: 34 }}>{initial}</div>
            <div className="u-grow">
              <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {userEmail ?? 'Signed in'}
              </div>
              <button onClick={signOut} className="u-link" style={{ color: 'var(--u-muted)', fontWeight: 500, fontSize: 12 }}>
                Sign out
              </button>
            </div>
            <button onClick={signOut} className="u-x" aria-label="Sign out">
              <HugeiconsIcon icon={Logout01Icon} size={16} />
            </button>
          </div>
        </aside>

        <main className="u-main">
          <div className="u-main-inner">
            <div className="u-mobile-top">
              <Logo size={16} />
              <Link href="/settings" className="u-logo-tile" style={{ borderRadius: '50%', width: 36, height: 36, textDecoration: 'none' }}>
                {initial}
              </Link>
            </div>
            {children}
          </div>
        </main>
      </div>

      <nav className="u-tabbar" aria-label="Main">
        {[NAV[0], NAV[1]].map((n) => (
          <Link key={n.label} href={n.href} className={`u-tab ${isActive(pathname, n.href, n.match) ? 'is-active' : ''}`} aria-label={n.label}>
            <HugeiconsIcon icon={n.icon} size={22} strokeWidth={1.8} />
            <span className="u-tab-dot" />
          </Link>
        ))}
        <Link href="/surveys/new" className="u-tab-new" aria-label="New survey">
          <HugeiconsIcon icon={Add01Icon} size={22} strokeWidth={2.2} />
        </Link>
        {[NAV[2], NAV[3]].map((n) => (
          <Link key={n.label} href={n.href} className={`u-tab ${isActive(pathname, n.href, n.match) ? 'is-active' : ''}`} aria-label={n.label}>
            <HugeiconsIcon icon={n.icon} size={22} strokeWidth={1.8} />
            <span className="u-tab-dot" />
          </Link>
        ))}
      </nav>
    </div>
  )
}
