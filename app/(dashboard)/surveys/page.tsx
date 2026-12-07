import Link from 'next/link'
import { redirect } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import { PieChartIcon, Search01Icon } from '@hugeicons/core-free-icons'
import { createClient } from '@/lib/supabase-server'
import { getSurveysWithStats, type SurveyWithStats } from '@/lib/queries'
import { whatsAppLink, timeAgo } from '@/lib/format'
import CopyLink from '@/components/v2/CopyLink'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Live' },
  { key: 'draft', label: 'Drafts' },
  { key: 'closed', label: 'Closed' },
]

function StatusBadge({ status }: { status: string }) {
  const label = status === 'active' ? 'Live' : status === 'draft' ? 'Draft' : 'Closed'
  return <span className={`u-badge ${status === 'active' ? 'is-live' : ''}`}>{label}</span>
}

export default async function SurveysPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; view?: string }>
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { status = 'all', q = '', view } = await searchParams
  let all: SurveyWithStats[] = []
  let loadError: string | null = null
  try {
    all = await getSurveysWithStats(supabase, user.id)
  } catch (e: any) {
    loadError = e?.message ?? 'Could not load surveys'
  }

  const counts: Record<string, number> = {
    all: all.length,
    active: all.filter((s) => s.status === 'active').length,
    draft: all.filter((s) => s.status === 'draft').length,
    closed: all.filter((s) => s.status === 'closed').length,
  }
  const term = q.trim().toLowerCase()
  const shown = all
    .filter((s) => status === 'all' || s.status === status)
    .filter((s) => !term || s.title.toLowerCase().includes(term))

  return (
    <div className="u-col animate-in" style={{ gap: 20 }}>
      <div>
        <h1 className="u-h1">{view === 'results' ? 'Results' : 'Surveys'}</h1>
        <p className="u-sub">
          {view === 'results' ? 'Pick a survey to see its answers.' : `${counts.all} surveys · ${counts.active} collecting answers`}
        </p>
      </div>

      <div className="u-row u-wrap">
        <form action="/surveys" className="u-row" style={{ flex: '1 1 260px', maxWidth: 380, gap: 10, background: 'var(--u-card)', border: '1px solid var(--u-border)', borderRadius: 12, padding: '0 14px', height: 44 }}>
          <HugeiconsIcon icon={Search01Icon} size={16} color="var(--u-muted)" />
          {status !== 'all' && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={q} placeholder="Search your surveys" style={{ border: 0, outline: 'none', flex: 1, font: '400 14px var(--u-font)', background: 'transparent' }} />
        </form>
        <div className="u-seg" style={{ overflowX: 'auto', maxWidth: '100%' }}>
          {FILTERS.map((f) => (
            <Link key={f.key} href={f.key === 'all' ? '/surveys' : `/surveys?status=${f.key}`} className={status === f.key ? 'is-active' : ''}>
              {f.label} <span className="u-count">{counts[f.key]}</span>
            </Link>
          ))}
        </div>
      </div>

      {loadError && <div className="u-warn">Couldn’t load surveys: {loadError}</div>}

      {shown.length === 0 && !loadError ? (
        <div className="u-card u-col" style={{ alignItems: 'center', textAlign: 'center', padding: 40 }}>
          <h3 className="u-h3">{all.length === 0 ? 'No surveys yet' : 'Nothing matches'}</h3>
          <p className="u-sub">{all.length === 0 ? 'Your first one takes about three minutes.' : 'Try another filter or search.'}</p>
          {all.length === 0 && <Link href="/surveys/new" className="u-btn u-btn-amber">Create a survey</Link>}
        </div>
      ) : (
        <div className="u-grid-3">
          {shown.map((s) => (
            <div key={s.id} className="u-card u-col" style={{ gap: 14 }}>
              <div className="u-row-between">
                <StatusBadge status={s.status} />
                <span className="u-small u-subtle">{timeAgo(s.createdAt)}</span>
              </div>
              <Link href={`/surveys/${s.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                <div style={{ fontWeight: 700, fontSize: 18, letterSpacing: '-0.01em' }}>{s.title}</div>
                <div className="u-small" style={{ marginTop: 4 }}>{s.completed} response{s.completed === 1 ? "" : "s"} · {s.questionsCount} questions</div>
              </Link>
              <div className="u-row">
                <div className="u-bar"><span style={{ width: `${s.completionRate}%` }} /></div>
                <b style={{ fontSize: 12 }}>{s.attempts ? `${s.completionRate}%` : '—'}</b>
              </div>
              <div className="u-row">
                {s.status === 'active' ? (
                  <CopyLink text={whatsAppLink(s.id)} label="Share" className="u-btn u-btn-ghost u-btn-sm u-grow" />
                ) : null}
                <Link href={`/surveys/${s.id}`} className="u-btn u-btn-ghost u-btn-sm u-grow">
                  <HugeiconsIcon icon={PieChartIcon} size={15} /> Results
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
