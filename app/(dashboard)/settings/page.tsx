import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import { WhatsappIcon, Tick01Icon } from '@hugeicons/core-free-icons'
import { createClient } from '@/lib/supabase-server'
import CopyLink from '@/components/v2/CopyLink'
import SignOutButton from '@/components/v2/SignOutButton'

function isConfigured(name: string) {
  const value = process.env[name]
  return Boolean(value && !value.startsWith('placeholder') && !value.startsWith('your-'))
}

export default async function SettingsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const headersList = await headers()
  const host = headersList.get('host') ?? 'your-project.vercel.app'
  const protocol = host.startsWith('localhost') ? 'http' : 'https'
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || `${protocol}://${host}`
  const webhookUrl = `${siteUrl}/api/webhook`
  const number = process.env.WHATSAPP_NUMBER || ''

  const checks = [
    ['Supabase URL', 'NEXT_PUBLIC_SUPABASE_URL'],
    ['Supabase public key', 'NEXT_PUBLIC_SUPABASE_ANON_KEY'],
    ['Supabase secret key', 'SUPABASE_SERVICE_ROLE_KEY'],
    ['WhatsApp phone number ID', 'WHATSAPP_PHONE_NUMBER_ID'],
    ['WhatsApp access token', 'WHATSAPP_ACCESS_TOKEN'],
    ['WhatsApp app secret', 'WHATSAPP_APP_SECRET'],
    ['WhatsApp verify token', 'WHATSAPP_VERIFY_TOKEN'],
    ['Public WhatsApp number', 'WHATSAPP_NUMBER'],
  ]
  const allSet = checks.every(([, env]) => isConfigured(env))
  const name = user.user_metadata?.full_name || user.email?.split('@')[0] || 'You'

  return (
    <div className="u-col animate-in" style={{ gap: 20 }}>
      <h1 className="u-h1">Settings</h1>

      <div className="u-split">
        <div className="u-col" style={{ gap: 16 }}>
          <div className="u-card u-col" style={{ gap: 16 }}>
            <h3 className="u-h3">Profile</h3>
            <div className="u-row" style={{ gap: 16 }}>
              <span className="u-logo-tile" style={{ width: 56, height: 56, borderRadius: '50%', fontSize: 22 }}>{name[0]?.toUpperCase()}</span>
              <div>
                <div style={{ fontWeight: 600, fontSize: 16 }}>{name}</div>
                <div className="u-small">{user.email}</div>
              </div>
            </div>
          </div>

          <div className="u-card u-card-flush">
            <SignOutButton />
          </div>

          <details className="u-card">
            <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 16, listStyle: 'none' }} className="u-row-between">
              <span>Platform setup <span className="u-small" style={{ fontWeight: 400 }}>(for the Unify team)</span></span>
              <span className={`u-badge ${allSet ? 'is-live' : ''}`}>{allSet ? 'All set' : 'Needs attention'}</span>
            </summary>
            <div className="u-col" style={{ gap: 10, marginTop: 16 }}>
              <p className="u-small" style={{ margin: 0 }}>These are environment variables on the server. Their values are never shown here.</p>
              {checks.map(([label, env]) => {
                const ok = isConfigured(env)
                return (
                  <div key={env} className="u-row-between" style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--u-surface2)' }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{label}</div>
                      <div style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--u-muted)' }}>{env}</div>
                    </div>
                    <span className={`u-badge ${ok ? 'is-live' : ''}`}>{ok ? 'Set' : 'Missing'}</span>
                  </div>
                )
              })}
              <div className="u-label" style={{ marginTop: 6 }}>Webhook URL for Meta</div>
              <div className="u-row" style={{ gap: 8 }}>
                <code style={{ flex: 1, fontSize: 12, padding: '10px 12px', borderRadius: 12, background: 'var(--u-surface2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{webhookUrl}</code>
                <CopyLink text={webhookUrl} label="Copy" className="u-btn u-btn-ghost u-btn-sm" />
              </div>
            </div>
          </details>
        </div>

        <div className="u-card-dark u-col" style={{ gap: 12 }}>
          <div className="u-row">
            <span className="u-type-icon" style={{ background: 'var(--u-ink3)' }}><HugeiconsIcon icon={WhatsappIcon} size={20} /></span>
            <div className="u-grow">
              <div style={{ fontWeight: 600 }}>WhatsApp is handled for you</div>
              <div style={{ fontSize: 12, opacity: 0.55 }}>{number ? `Unify Survey · +${number}` : 'Unify Survey business number'}</div>
            </div>
            <span className="u-type-icon" style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--u-green)', color: 'var(--u-black)' }}>
              <HugeiconsIcon icon={Tick01Icon} size={12} strokeWidth={3} />
            </span>
          </div>
          <div style={{ fontSize: 13, opacity: 0.7, lineHeight: 1.5 }}>
            Every survey gets its own link and QR code. Nothing to connect, and no Meta account needed.
          </div>
        </div>
      </div>
    </div>
  )
}
