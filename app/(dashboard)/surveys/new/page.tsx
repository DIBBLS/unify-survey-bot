'use client'

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  Add01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  CheckListIcon,
  Delete01Icon,
  Tick01Icon,
  StarIcon,
  TextIcon,
  Message01Icon,
  Clock01Icon,
} from '@hugeicons/core-free-icons'
import { ConfirmDialog } from '@/components/confirm-dialog'

type QType = 'choice' | 'yes_no' | 'rating' | 'text'
interface DraftQuestion {
  id: string
  text: string
  type: QType
  options: string[]
}

const TYPES: { type: QType; label: string; hint: string; icon: any }[] = [
  { type: 'choice', label: 'Multiple choice', hint: 'Tap one answer · up to 10', icon: CheckListIcon },
  { type: 'yes_no', label: 'Yes / No', hint: 'Two tap buttons', icon: Tick01Icon },
  { type: 'rating', label: 'Rating', hint: 'Tap 1 to 5', icon: StarIcon },
  { type: 'text', label: 'Text answer', hint: 'Type a reply', icon: TextIcon },
]
const typeInfo = (t: QType) => TYPES.find((x) => x.type === t)!

const newQuestion = (type: QType = 'choice'): DraftQuestion => ({
  id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  text: '',
  type,
  options: type === 'choice' ? ['', ''] : [],
})

function waRender(q: DraftQuestion) {
  if (q.type === 'yes_no') return { kind: 'buttons' as const, items: ['Yes', 'No'] }
  if (q.type === 'rating') return { kind: 'list' as const, label: 'Choose 1 to 5' }
  if (q.type === 'text') return { kind: 'free' as const }
  const opts = q.options.filter((o) => o.trim())
  if (opts.length <= 3) return { kind: 'buttons' as const, items: opts.length ? opts : ['Option'] }
  if (opts.length <= 10) return { kind: 'list' as const, label: 'Choose an answer' }
  return { kind: 'numbered' as const, items: opts }
}

function hintFor(q: DraftQuestion) {
  const r = waRender(q)
  if (q.type === 'text') return 'People type their own answer.'
  if (r.kind === 'buttons') return `${r.items.length} options, so WhatsApp shows them as tap buttons.`
  if (r.kind === 'list') return q.type === 'rating' ? 'WhatsApp shows a “Choose 1 to 5” list.' : 'More than 3 options, so WhatsApp shows a “Choose an answer” list.'
  return 'More than 10 options, so the bot numbers them and people reply with a number.'
}

function Preview({ title, description, questions, active }: { title: string; description: string; questions: DraftQuestion[]; active: number }) {
  const q = questions[active]
  const total = questions.length
  const mins = Math.max(1, Math.round(total * 0.3))
  const r = q ? waRender(q) : null
  return (
    <div className="wa-phone">
      <div className="wa-head">
        <span className="wa-avatar">U</span>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>Unify Survey</div>
          <div style={{ fontSize: 11, color: 'var(--u-subtle)' }}>Business account</div>
        </div>
      </div>
      <div className="wa-chat">
        <div className="wa-me">START</div>
        <div className="wa-bot">
          <b>{title.trim() || 'Your survey title'}</b>
          {description.trim() && <div style={{ marginTop: 4 }}>{description.trim()}</div>}
          <div style={{ marginTop: 4 }}>This survey has <b>{total} question{total === 1 ? '' : 's'}</b> and takes about {mins} min. Let’s begin!</div>
        </div>
        {q && r && (
          <>
            <div className="wa-bot">
              <div><b>Q{active + 1}/{total}</b> — {q.text.trim() || 'Your question appears here'}</div>
              {r.kind === 'numbered' && (
                <div style={{ marginTop: 6 }}>
                  {r.items.map((o, i) => <div key={i}>{i + 1}. {o}</div>)}
                  <div style={{ fontSize: 11, color: 'var(--u-muted)', marginTop: 4 }}>Reply with a number</div>
                </div>
              )}
              {r.kind === 'free' && <div style={{ fontSize: 11, color: 'var(--u-muted)', marginTop: 4 }}>Type your answer</div>}
              {r.kind === 'list' && <div className="wa-list">☰ {r.label}</div>}
            </div>
            {r.kind === 'buttons' && r.items.map((o, i) => <div key={i} className="wa-btn">{o || `Option ${i + 1}`}</div>)}
          </>
        )}
      </div>
    </div>
  )
}

export default function NewSurveyPage() {
  const router = useRouter()
  const [step, setStep] = useState<0 | 1 | 2>(0)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [questions, setQuestions] = useState<DraftQuestion[]>([newQuestion()])
  const [active, setActive] = useState(0)
  const [typePicker, setTypePicker] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [askingAs, setAskingAs] = useState('')

  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => {
      const u = data.user
      setAskingAs(u?.user_metadata?.full_name || u?.email?.split('@')[0] || '')
    }).catch(() => {})
  }, [])

  const q = questions[active] ?? questions[0]
  const minutes = Math.max(1, Math.round(questions.length * 0.3))
  const dirty = title.trim() !== '' || description.trim() !== '' || questions.some((x) => x.text.trim())

  const update = (patch: Partial<DraftQuestion>) =>
    setQuestions((qs) => qs.map((x, i) => (i === active ? { ...x, ...patch } : x)))

  const setType = (type: QType) => {
    update({ type, options: type === 'choice' ? (q.options.length >= 2 ? q.options : ['', '']) : [] })
  }

  const addQuestion = (type: QType) => {
    setQuestions((qs) => [...qs, newQuestion(type)])
    setActive(questions.length)
    setTypePicker(false)
  }

  const removeQuestion = (i: number) => {
    if (questions.length <= 1) return
    setQuestions((qs) => qs.filter((_, j) => j !== i))
    setActive((a) => Math.max(0, Math.min(a, questions.length - 2)))
  }

  const problems = useMemo(() => {
    const p: string[] = []
    if (!title.trim()) p.push('Give your survey a title.')
    questions.forEach((x, i) => {
      if (!x.text.trim()) p.push(`Question ${i + 1} has no text.`)
      if (x.type === 'choice' && x.options.filter((o) => o.trim()).length < 2) p.push(`Question ${i + 1} needs at least 2 options.`)
    })
    return p
  }, [title, questions])

  const goNext = () => {
    setError(null)
    if (step === 0) {
      if (!title.trim()) return setError('Give your survey a title.')
      setStep(1)
    } else if (step === 1) {
      if (problems.length) return setError(problems[0])
      setStep(2)
    }
  }

  const publish = async () => {
    if (problems.length) return setError(problems[0])
    setPublishing(true)
    setError(null)
    try {
      const res = await fetch('/api/surveys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          questions: questions.map((x) => ({
            text: x.text.trim(),
            type: x.type,
            options: x.type === 'choice' ? x.options.map((o) => o.trim()).filter(Boolean) : [],
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not publish the survey')
      router.push(`/surveys/${data.survey.id}?published=1`)
    } catch (e: any) {
      setError(e.message)
      setPublishing(false)
    }
  }

  return (
    <div className="u-col animate-in" style={{ gap: 20 }}>
      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard this survey?"
        description="What you’ve written so far will be lost."
        confirmLabel="Discard"
        onConfirm={() => router.push('/surveys')}
      />

      {/* Top bar */}
      <div className="u-row-between">
        <div className="u-row">
          <button className="u-icon-btn" onClick={() => (step > 0 ? setStep((s) => (s - 1) as 0 | 1) : dirty ? setDiscardOpen(true) : router.push('/surveys'))} aria-label="Back">
            <HugeiconsIcon icon={step > 0 ? ArrowLeft01Icon : Cancel01Icon} size={17} />
          </button>
          <div className="u-hide-mobile">
            <div style={{ fontWeight: 700 }}>{title.trim() || 'New survey'}</div>
            <div className="u-small">{questions.length} question{questions.length === 1 ? '' : 's'} · about {minutes} min</div>
          </div>
        </div>
        {step < 2 ? (
          <button className="u-btn u-btn-dark u-btn-sm" onClick={goNext}>
            {step === 0 ? 'Next: questions' : 'Next: publish'} <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
          </button>
        ) : (
          <button className="u-btn u-btn-amber u-btn-sm" onClick={publish} disabled={publishing}>
            {publishing ? 'Publishing…' : 'Publish survey'}
          </button>
        )}
      </div>

      <div className="u-steps" style={{ maxWidth: 520 }}>
        {['Details', 'Questions', 'Publish'].map((l, i) => (
          <button key={l} className={`u-step ${i === step ? 'is-active' : i < step ? 'is-done' : ''}`} onClick={() => (i < step ? setStep(i as 0 | 1 | 2) : i === step + 1 ? goNext() : null)}>
            <span>{i < step ? '✓' : i + 1} {l}</span>
          </button>
        ))}
      </div>

      {error && <div className="u-warn">{error}</div>}

      {/* Step 1: details */}
      {step === 0 && (
        <div className="u-split">
          <div className="u-col" style={{ gap: 18 }}>
            <input className="u-doc-title" placeholder="Name your survey" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
            <textarea className="u-doc-intro" rows={3} placeholder="Add a short intro: what it’s for and who will see the answers." value={description} onChange={(e) => setDescription(e.target.value)} />
            <hr className="u-divider" />
            <div className="u-card u-card-flush">
              <div className="u-list-row" style={{ cursor: 'default' }}>
                <div className="u-grow">
                  <div className="u-small u-subtle">Asking as</div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{askingAs || 'Your name'}</div>
                  <div className="u-small">Change it in Settings → Profile.</div>
                </div>
              </div>
              <div className="u-list-row" style={{ cursor: 'default' }}>
                <div className="u-grow">
                  <div className="u-small u-subtle">How people answer</div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>In WhatsApp, one question at a time</div>
                  <div className="u-small">After you publish you get a link and a QR code that open the chat.</div>
                </div>
              </div>
            </div>
          </div>
          <div className="u-hide-mobile"><Preview title={title} description={description} questions={questions} active={0} /></div>
        </div>
      )}

      {/* Step 2: questions */}
      {step === 1 && (
        <div className={`u-builder ${editing ? 'is-editing' : ''}`}>
          <div className="u-col u-list-col" style={{ gap: 8 }}>
            {questions.map((x, i) => (
              <button key={x.id} className={`u-qcard ${i === active ? 'is-active' : ''}`} onClick={() => { setActive(i); setTypePicker(false); setEditing(true) }}>
                <span className="u-qnum">{i + 1}</span>
                <div className="u-grow">
                  <div style={{ fontWeight: 600, fontSize: 13, lineHeight: 1.35 }}>{x.text.trim() || 'Untitled question'}</div>
                  <div className="u-small">{typeInfo(x.type).label}</div>
                </div>
              </button>
            ))}
            <button className="u-add-q" onClick={() => { setTypePicker(true); setEditing(true) }}>
              <span className="u-plus"><HugeiconsIcon icon={Add01Icon} size={13} strokeWidth={2.5} /></span> Add question
            </button>
            <div className="u-row u-small" style={{ gap: 6 }}>
              <HugeiconsIcon icon={Clock01Icon} size={13} /> {questions.length} questions · about {minutes} min
            </div>
          </div>

          <div className="u-col u-editor-col" style={{ gap: 18 }}>
            <div className="u-row-between u-hide-desktop">
              <span style={{ fontWeight: 600 }}>{typePicker ? 'New question' : `Question ${active + 1} of ${questions.length}`}</span>
              <button className="u-link" style={{ fontSize: 14 }} onClick={() => { setEditing(false); setTypePicker(false) }}>Done</button>
            </div>
            {typePicker ? (
              <div className="u-card u-col" style={{ gap: 14 }}>
                <div className="u-row-between">
                  <h3 className="u-h3">Add a question</h3>
                  <button className="u-x" onClick={() => setTypePicker(false)} aria-label="Close"><HugeiconsIcon icon={Cancel01Icon} size={16} /></button>
                </div>
                <div className="u-type-grid">
                  {TYPES.map((t) => (
                    <button key={t.type} className="u-type-card" onClick={() => addQuestion(t.type)}>
                      <span className="u-type-icon"><HugeiconsIcon icon={t.icon} size={18} /></span>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>{t.label}</div>
                        <div className="u-small">{t.hint}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div className="u-row-between u-wrap">
                  <div className="u-seg" style={{ overflowX: 'auto', maxWidth: '100%' }}>
                    {TYPES.map((t) => (
                      <button key={t.type} className={q.type === t.type ? 'is-active' : ''} onClick={() => setType(t.type)}>{t.label}</button>
                    ))}
                  </div>
                  <button className="u-x" onClick={() => removeQuestion(active)} disabled={questions.length <= 1} aria-label="Delete question" title="Delete question">
                    <HugeiconsIcon icon={Delete01Icon} size={18} />
                  </button>
                </div>
                <div className="u-col" style={{ gap: 6 }}>
                  <span className="u-eyebrow">Question {active + 1}</span>
                  <textarea className="u-q-title" rows={2} placeholder="Type your question" value={q.text} onChange={(e) => update({ text: e.target.value })} autoFocus />
                </div>

                {q.type === 'choice' && (
                  <div className="u-col" style={{ gap: 8 }}>
                    <span className="u-eyebrow">Options</span>
                    {q.options.map((o, i) => (
                      <div key={i} className="u-option">
                        <span className="u-radio" />
                        <input
                          value={o}
                          placeholder={`Option ${i + 1}`}
                          onChange={(e) => update({ options: q.options.map((x, j) => (j === i ? e.target.value : x)) })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              update({ options: [...q.options, ''] })
                            }
                          }}
                        />
                        {q.options.length > 2 && (
                          <button className="u-x" onClick={() => update({ options: q.options.filter((_, j) => j !== i) })} aria-label="Remove option">
                            <HugeiconsIcon icon={Cancel01Icon} size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                    <button className="u-link" style={{ alignSelf: 'flex-start', padding: '4px 2px', fontSize: 14 }} onClick={() => update({ options: [...q.options, ''] })}>
                      + Add option
                    </button>
                  </div>
                )}
                {q.type === 'yes_no' && (
                  <div className="u-row">{['Yes', 'No'].map((x) => <div key={x} className="u-option u-grow" style={{ fontWeight: 500 }}>{x}</div>)}</div>
                )}
                {q.type === 'rating' && (
                  <div className="u-row">{[1, 2, 3, 4, 5].map((n) => <div key={n} className="u-option u-grow" style={{ justifyContent: 'center', fontWeight: 700 }}>{n}</div>)}</div>
                )}
                {q.type === 'text' && <div className="u-option" style={{ color: 'var(--u-subtle)' }}>People type their answer in the chat</div>}

                <div className="u-hint"><HugeiconsIcon icon={Message01Icon} size={15} /> {hintFor(q)}</div>
              </>
            )}
          </div>

          <div className="u-preview-col u-col" style={{ gap: 10 }}>
            <span className="u-eyebrow" style={{ color: 'var(--u-green-deep)' }}>● Live preview</span>
            <Preview title={title} description={description} questions={questions} active={active} />
          </div>
        </div>
      )}

      {/* Step 3: publish */}
      {step === 2 && (
        <div className="u-split">
          <div className="u-col" style={{ gap: 16 }}>
            <h1 className="u-h1">Ready to go live</h1>
            <div className="u-card-dark" style={{ display: 'flex' }}>
              {[
                [String(questions.length), 'questions'],
                [`~${minutes} min`, 'to finish'],
                ['WhatsApp', 'answered in'],
              ].map(([a, b], i) => (
                <div key={b} style={{ flex: 1, paddingLeft: i ? 16 : 0, borderLeft: i ? '1px solid rgba(255,255,255,.12)' : 0 }}>
                  <div style={{ fontSize: 24, fontWeight: 800, color: i === 2 ? 'var(--u-green)' : '#fff' }}>{a}</div>
                  <div style={{ fontSize: 12, opacity: 0.55 }}>{b}</div>
                </div>
              ))}
            </div>
            <div className="u-card u-card-flush">
              {questions.map((x, i) => (
                <div key={x.id} className="u-list-row">
                  <span className="u-qnum">{i + 1}</span>
                  <div className="u-grow">
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{x.text}</div>
                    <div className="u-small">{typeInfo(x.type).label}{x.type === 'choice' ? ` · ${x.options.filter((o) => o.trim()).length} options` : ''}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="u-card u-col" style={{ gap: 8 }}>
              <h3 className="u-h3">Before you publish</h3>
              {['Questions can’t change once people start answering.', 'Every answer is saved, even if someone stops halfway.', 'People can reply STOP at any time.'].map((t) => (
                <div key={t} className="u-row u-small" style={{ gap: 8 }}><HugeiconsIcon icon={Tick01Icon} size={14} color="var(--u-green-deep)" /> {t}</div>
              ))}
            </div>
            <button className="u-btn u-btn-amber u-btn-lg u-btn-block" onClick={publish} disabled={publishing}>
              {publishing ? 'Publishing…' : 'Publish survey'}
            </button>
          </div>
          <div className="u-hide-mobile"><Preview title={title} description={description} questions={questions} active={0} /></div>
        </div>
      )}
    </div>
  )
}
