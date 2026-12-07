import Link from 'next/link'
import { redirect } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import { Alert02Icon, Task01Icon, Message01Icon, PieChartIcon } from '@hugeicons/core-free-icons'
import { createClient } from '@/lib/supabase-server'
import { getSurveysWithStats, getAvgCompletionSeconds, getRecentResponseActivity, type SurveyWithStats } from '@/lib/queries'
import { formatDuration } from '@/lib/format'

function StatusBadge({ status }: { status: string }) {
  const label = status === 'active' ? 'Live' : status === 'draft' ? 'Draft' : 'Closed'
  return <span className={`u-badge ${status === 'active' ? 'is-live' : ''}`}>{label}</span>
}

const TEMPLATES = [
  { icon: Task01Icon, title: 'Class feedback', meta: '8 questions · 2 min' },
  { icon: Message01Icon, title: 'Event RSVP', meta: '5 questions · 1 min' },
  { icon: PieChartIcon, title: 'Customer feedback', meta: '7 questions · 2 min' },
]

export default async function DashboardPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  let surveys: SurveyWithStats[] = []
  let loadError = false
  try {
    surveys = await getSurveysWithStats(supabase, user.id)
  } catch {
    loadError = true
  }

  const firstName = (user.user_metadata?.full_name || user.email || 'there').split(/[ @]/)[0]
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  // ── First visit: no surveys yet, so no numbers to show ──
  if (surveys.length === 0) {
    return (
      <div className="u-col animate-in" style={{ gap: 24 }}>
        <div className="u-hide-mobile">
          <h1 className="u-h1">Welcome, {firstName}</h1>
          <p className="u-sub">Let’s get your first survey out.</p>
        </div>
        <div className="u-welcome">
          <div className="u-welcome-text" style={{ maxWidth: 560, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="u-eyebrow is-green">{loadError ? 'Couldn’t load your surveys' : 'No surveys yet'}</span>
            <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2 }}>
              Your first survey is about three minutes away.
            </div>
            <div style={{ fontSize: 14, opacity: 0.6 }}>Tap + to write the questions. We handle WhatsApp, reminders and results.</div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/box-boy.png" alt="" className="u-mascot" />
        </div>

        <div className="u-row-between">
          <h2 className="u-h2">Start from a template</h2>
          <Link href="/surveys/new" className="u-link">Start blank</Link>
        </div>
        <div className="u-grid-3">
          {TEMPLATES.map((t) => (
            <Link key={t.title} href="/surveys/new" className="u-card" style={{ textDecoration: 'none', color: 'inherit', display: 'flex', flexDirection: 'column', gap: 18 }}>
              <span className="u-type-icon"><HugeiconsIcon icon={t.icon} size={19} /></span>
              <div>
                <div style={{ fontWeight: 600, fontSize: 16 }}>{t.title}</div>
                <div className="u-small">{t.meta}</div>
              </div>
            </Link>
          ))}
        </div>

        <div className="u-card">
          <h3 className="u-h3" style={{ marginBottom: 14 }}>How it works</h3>
          <div className="u-grid-3">
            {[
              ['Write your questions', 'Like a form, but shorter is better.'],
              ['Share one link or QR code', 'Status, groups, flyers, slides.'],
              ['Watch answers arrive', 'Live, question by question.'],
            ].map(([a, b], i) => (
              <div key={a} className="u-row" style={{ alignItems: 'flex-start' }}>
                <span className="u-qnum" style={{ borderRadius: '50%', minWidth: 28, height: 28, background: i === 0 ? 'var(--u-black)' : 'var(--u-surface2)', color: i === 0 ? 'var(--u-green)' : 'var(--u-black)' }}>{i + 1}</span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{a}</div>
                  <div className="u-small">{b}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // ── Active account ──
  const ids = surveys.map((s) => s.id)
  const [activity, avgSeconds] = await Promise.all([
    getRecentResponseActivity(supabase, ids, 12).catch(() => []),
    getAvgCompletionSeconds(supabase, ids).catch(() => null),
  ])
  const todayCount = activity.length ? activity[activity.length - 1].count : 0
  const maxDay = Math.max(1, ...activity.map((a) => a.count))
  const totalAnswers = surveys.reduce((s, x) => s + x.completed, 0)
  const totalAttempts = surveys.reduce((s, x) => s + x.attempts, 0)
  const finishRate = totalAttempts ? Math.round((totalAnswers / totalAttempts) * 100) : 0
  const live = surveys.filter((s) => s.status === 'active').length
  const attention = surveys.filter((s) => s.status === 'active' && s.attempts >= 5 && s.completionRate < 60).slice(0, 2)

  return (
    <div className="u-col animate-in" style={{ gap: 20 }}>
      <div className="u-row-between">
        <div>
          <h1 className="u-h1 u-hide-mobile">Home</h1>
          <p className="u-sub u-hide-mobile">{today}</p>
        </div>
        <Link href="/surveys/new" className="u-btn u-btn-amber u-hide-mobile">New survey</Link>
      </div>

      <div className={attention.length ? 'u-split' : ''}>
        <div className="u-card-dark u-col" style={{ gap: 16 }}>
          <div className="u-row-between">
            <span style={{ fontSize: 14, opacity: 0.6 }}>Responses today</span>
            <span className="u-pill-dark">● {live} live</span>
          </div>
          <div className="u-row" style={{ alignItems: 'flex-end', gap: 24 }}>
            <span className="u-big" style={{ fontSize: 64 }}>{todayCount}</span>
            <div className="u-spark u-grow u-hide-mobile">
              {activity.map((a, i) => (
                <span key={a.day} title={`${a.day}: ${a.count}`} className={i === activity.length - 1 ? 'is-today' : ''} style={{ height: `${Math.max(6, (a.count / maxDay) * 100)}%` }} />
              ))}
            </div>
          </div>
          <div className="u-stat-row">
            <div><b style={{ fontSize: 18 }}>{totalAnswers.toLocaleString()}</b><span style={{ fontSize: 12, opacity: 0.5 }}>finished answers</span></div>
            <div><b style={{ fontSize: 18 }}>{finishRate}%</b><span style={{ fontSize: 12, opacity: 0.5 }}>finish rate</span></div>
            <div><b style={{ fontSize: 18 }}>{avgSeconds != null ? formatDuration(avgSeconds) : '—'}</b><span style={{ fontSize: 12, opacity: 0.5 }}>average time</span></div>
          </div>
        </div>

        {attention.length > 0 && (
          <div className="u-card u-col" style={{ gap: 14 }}>
            <h3 className="u-h3">Needs your attention</h3>
            {attention.map((s) => (
              <Link key={s.id} href={`/surveys/${s.id}`} className="u-row" style={{ alignItems: 'flex-start', textDecoration: 'none', color: 'inherit' }}>
                <span className="u-type-icon" style={{ background: 'var(--u-amber-bg)', color: 'var(--u-amber-text)', width: 36, height: 36 }}>
                  <HugeiconsIcon icon={Alert02Icon} size={18} />
                </span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>Many people stop before the end</div>
                  <div className="u-small">{s.title} · only {s.completionRate}% finish. Check where they drop off.</div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="u-row-between">
        <h2 className="u-h2">Your surveys</h2>
        <Link href="/surveys" className="u-link">See all</Link>
      </div>
      <div className="u-card u-card-flush">
        {surveys.slice(0, 6).map((s) => (
          <Link key={s.id} href={`/surveys/${s.id}`} className="u-list-row">
            <div className="u-grow">
              <div style={{ fontWeight: 600, fontSize: 15 }}>{s.title}</div>
              <div className="u-small">{s.completed} response{s.completed === 1 ? "" : "s"} · {s.questionsCount} questions</div>
            </div>
            <span className="u-hide-mobile"><StatusBadge status={s.status} /></span>
            <div className="u-col" style={{ gap: 4, alignItems: 'flex-end', width: 90 }}>
              <b style={{ fontSize: 15 }}>{s.attempts ? `${s.completionRate}%` : '—'}</b>
              <div className="u-bar" style={{ width: 64, flex: 'none' }}><span style={{ width: `${s.completionRate}%` }} /></div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
