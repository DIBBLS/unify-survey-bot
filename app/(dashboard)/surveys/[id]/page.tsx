import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import QRCode from 'qrcode'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowLeft01Icon, Link01Icon, WhatsappIcon } from '@hugeicons/core-free-icons'
import { createClient } from '@/lib/supabase-server'
import { getSurveyDetail, type QuestionBreakdown } from '@/lib/queries'
import { formatDuration, whatsAppLink } from '@/lib/format'
import { ExportMenu } from '@/components/survey-cells'
import SurveyEditPanel from '@/components/SurveyEditPanel'
import CopyLink from '@/components/v2/CopyLink'

const TYPE_LABEL: Record<string, string> = {
  choice: 'Multiple choice',
  yes_no: 'Yes / No',
  rating: 'Rating 1–5',
  text: 'Text answer',
}

function QuestionCard({ q, n }: { q: QuestionBreakdown; n: number }) {
  const rows = q.breakdown ?? []
  const top = Math.max(0, ...rows.map((r) => r.count))
  return (
    <div className="u-card u-col" style={{ gap: 14 }}>
      <div className="u-row">
        <span className="u-qnum">Q{n}</span>
        <span className="u-small">{TYPE_LABEL[q.type] ?? q.type}</span>
        <span className="u-grow" />
        <b style={{ fontSize: 12 }}>{q.answersCount} response{q.answersCount === 1 ? '' : 's'}</b>
      </div>
      <div style={{ fontWeight: 700, fontSize: 17, letterSpacing: '-0.01em' }}>{q.text}</div>

      {q.answersCount === 0 && <div className="u-small">No answers yet.</div>}

      {q.answersCount > 0 && q.type === 'choice' &&
        [...rows].sort((a, b) => b.count - a.count).map((r, i) => (
          <div key={r.label} className="u-col" style={{ gap: 6 }}>
            <div className="u-row-between">
              <span style={{ fontSize: 14, fontWeight: i === 0 ? 600 : 400 }}>{r.label}</span>
              <span style={{ fontSize: 13, fontWeight: 600, color: i === 0 ? 'var(--u-black)' : 'var(--u-muted)' }}>{r.count} · {r.percent}%</span>
            </div>
            <div className={`u-bar is-thick ${i === 0 ? 'is-black' : 'is-grey'}`}><span style={{ width: `${top ? (r.count / top) * 100 : 0}%` }} /></div>
          </div>
        ))}

      {q.answersCount > 0 && q.type === 'rating' && (() => {
        const total = rows.reduce((s, r) => s + r.count, 0)
        const avg = total ? rows.reduce((s, r, i) => s + r.count * (i + 1), 0) / total : 0
        return (
          <div className="u-row" style={{ alignItems: 'flex-end', gap: 20 }}>
            <div>
              <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: '-0.03em' }}>{avg.toFixed(1)}</div>
              <div className="u-small">average out of 5</div>
            </div>
            <div className="u-cols-chart">
              {rows.map((r, i) => (
                <div key={i}>
                  <span className="u-muted">{r.count}</span>
                  <span className={`u-col-bar ${r.count === top && top > 0 ? 'is-top' : ''}`} style={{ height: `${top ? Math.max(4, (r.count / top) * 64) : 4}px` }} />
                  <b>{i + 1}</b>
                </div>
              ))}
            </div>
          </div>
        )
      })()}

      {q.answersCount > 0 && q.type === 'yes_no' && (() => {
        const yes = rows.find((r) => r.label === 'Yes')
        const no = rows.find((r) => r.label === 'No')
        return (
          <>
            <div className="u-yn">
              <div style={{ width: `${Math.max(yes?.percent ?? 0, 12)}%`, background: 'var(--u-black)', color: '#fff' }}>Yes {yes?.percent ?? 0}%</div>
              <div style={{ flex: 1, background: 'var(--u-border)', justifyContent: 'flex-end' }}>No {no?.percent ?? 0}%</div>
            </div>
            <div className="u-row-between u-small"><span>{yes?.count ?? 0} said yes</span><span>{no?.count ?? 0} said no</span></div>
          </>
        )
      })()}

      {q.answersCount > 0 && q.type === 'text' && (
        <div className="u-col" style={{ gap: 8 }}>
          {(q.textAnswers ?? []).slice(0, 6).map((a, i) => <div key={i} className="u-answer">“{a}”</div>)}
          {(q.textAnswers?.length ?? 0) > 6 && <div className="u-small">+ {(q.textAnswers?.length ?? 0) - 6} more in the CSV export</div>}
        </div>
      )}
    </div>
  )
}

export default async function SurveyResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ published?: string; tab?: string }>
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { id } = await params
  const { published, tab = 'summary' } = await searchParams
  const survey = await getSurveyDetail(supabase, user.id, id)
  if (!survey) notFound()

  const link = whatsAppLink(survey.id)
  const qrSvg = await QRCode.toString(link, { type: 'svg', margin: 1, color: { dark: '#0a0a0a', light: '#ffffff' } })
  const isLive = survey.status === 'active'
  const statusLabel = isLive ? 'Live' : survey.status === 'draft' ? 'Draft' : 'Closed'

  // Drop-off: how many people answered each question, as a share of people who started
  const started = survey.attempts
  const funnel = survey.questions.map((q, i) => ({ label: `Q${i + 1}`, pct: started ? Math.round((q.answersCount / started) * 100) : 0 }))
  let worst = -1
  let worstDrop = 0
  funnel.forEach((f, i) => {
    const prev = i === 0 ? 100 : funnel[i - 1].pct
    if (prev - f.pct > worstDrop) { worstDrop = prev - f.pct; worst = i }
  })

  const share = (
    <div className={published ? 'u-card-dark u-col' : 'u-card u-col'} style={{ gap: 16 }}>
      {published && <span className="u-eyebrow is-green">You’re live</span>}
      {published && <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2 }}>{survey.title} is collecting answers.</div>}
      {!published && <h3 className="u-h3">Share this survey</h3>}
      <div className="u-row" style={{ alignItems: 'flex-start', gap: 20 }}>
        <div className="u-qr" style={{ width: 132, flexShrink: 0, background: '#fff', padding: 8, borderRadius: 12 }} dangerouslySetInnerHTML={{ __html: qrSvg }} />
        <div className="u-col u-grow" style={{ gap: 10 }}>
          <div className="u-row" style={{ gap: 8, padding: '8px 10px', borderRadius: 12, background: published ? 'var(--u-ink2)' : 'var(--u-surface2)', border: `1px solid ${published ? 'var(--u-ink3)' : 'var(--u-border)'}` }}>
            <HugeiconsIcon icon={Link01Icon} size={15} />
            <span style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{link.replace('https://', '')}</span>
          </div>
          <div className="u-row u-wrap" style={{ gap: 8 }}>
            <CopyLink text={link} />
            <a className={`u-btn u-btn-sm ${published ? 'u-btn-outline-dark' : 'u-btn-ghost'}`} target="_blank" rel="noreferrer"
              href={`https://wa.me/?text=${encodeURIComponent(`Please take a minute to answer "${survey.title}" on WhatsApp: ${link}`)}`}>
              <HugeiconsIcon icon={WhatsappIcon} size={15} /> Share to WhatsApp
            </a>
          </div>
          <div className="u-small" style={{ color: published ? 'rgba(255,255,255,.6)' : undefined }}>
            Scanning the QR code or tapping the link opens WhatsApp with the survey ready to start.
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="u-col animate-in" style={{ gap: 20 }}>
      <div className="u-row-between u-wrap">
        <div className="u-row" style={{ alignItems: 'flex-start' }}>
          <Link href="/surveys" className="u-icon-btn" aria-label="Back to surveys"><HugeiconsIcon icon={ArrowLeft01Icon} size={17} /></Link>
          <div>
            <span className={`u-badge ${isLive ? 'is-live' : ''}`}>{statusLabel}</span>
            <h1 className="u-h1" style={{ marginTop: 6 }}>{survey.title}</h1>
          </div>
        </div>
        <div className="u-row">
          <ExportMenu surveyId={survey.id} />
        </div>
      </div>

      {(published || isLive) && share}

      <div className="u-seg" style={{ alignSelf: 'flex-start' }}>
        <Link href={`/surveys/${survey.id}`} className={tab !== 'people' && tab !== 'edit' ? 'is-active' : ''}>Summary</Link>
        <Link href={`/surveys/${survey.id}?tab=people`} className={tab === 'people' ? 'is-active' : ''}>People</Link>
        <Link href={`/surveys/${survey.id}?tab=edit`} className={tab === 'edit' ? 'is-active' : ''}>Edit</Link>
      </div>

      {tab === 'edit' && (
        <div className="u-card">
          <SurveyEditPanel surveyId={survey.id} initialTitle={survey.title} initialDescription={survey.description} initialStatus={survey.status} />
        </div>
      )}

      {tab === 'people' && (
        <div className="u-card u-card-flush">
          {survey.responses.length === 0 ? (
            <div style={{ padding: 24 }} className="u-small">No one has answered yet. Share the link to start collecting answers.</div>
          ) : (
            survey.responses.map((r) => (
              <div key={r.id} className="u-list-row">
                <div className="u-grow" style={{ fontWeight: 600, fontSize: 14 }}>{r.phone}</div>
                <span className="u-small">{r.time}</span>
                <span className={`u-badge ${r.completed ? 'is-live' : ''}`}>{r.completed ? 'Finished' : 'Stopped'}</span>
              </div>
            ))
          )}
        </div>
      )}

      {tab !== 'people' && tab !== 'edit' && (
        <>
          <div className="u-grid-4">
            <div className="u-stat is-dark"><span className="u-stat-v">{survey.attempts}</span><span className="u-stat-l">started</span></div>
            <div className="u-stat"><span className="u-stat-v">{survey.completed}</span><span className="u-stat-l">finished</span></div>
            <div className="u-stat"><span className="u-stat-v">{survey.completionRate}%</span><span className="u-stat-l">finish rate</span></div>
            <div className="u-stat"><span className="u-stat-v">{survey.avgSeconds != null ? formatDuration(survey.avgSeconds) : '—'}</span><span className="u-stat-l">average time</span></div>
          </div>

          <div className="u-split">
            <div className="u-col" style={{ gap: 16 }}>
              {survey.questions.map((q, i) => <QuestionCard key={q.id} q={q} n={i + 1} />)}
              {survey.questions.length === 0 && <div className="u-card u-small">This survey has no questions.</div>}
            </div>
            {started > 0 && (
              <div className="u-card u-col" style={{ gap: 12 }}>
                <h3 className="u-h3">Where people stop</h3>
                {funnel.map((f, i) => (
                  <div key={f.label} className="u-row" style={{ gap: 10 }}>
                    <span className="u-small" style={{ width: 28, fontWeight: 600 }}>{f.label}</span>
                    <div className={`u-bar is-thick ${i === worst && worstDrop >= 10 ? 'is-amber' : 'is-black'}`}><span style={{ width: `${f.pct}%` }} /></div>
                    <b style={{ fontSize: 12, width: 36, textAlign: 'right' }}>{f.pct}%</b>
                  </div>
                ))}
                {worst >= 0 && worstDrop >= 10 && (
                  <div className="u-warn">{worstDrop}% of people stop at {funnel[worst].label}. Try making it shorter or easier to answer.</div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
