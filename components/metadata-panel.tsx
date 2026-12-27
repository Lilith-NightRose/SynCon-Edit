'use client'

// Metadata edit panel (SynCon): rjsf form over the corpus row schema.
// Schema is a copy of SynCon-Generator/generator/schema.json (4bfdf57) —
// regenerate by copying after registry/format changes. Shape-static,
// lifecycle-tolerant; values-linted by `syncon lint` downstream.

import { useEffect, useState } from 'react'
import Form from '@rjsf/core'
import validator from '@rjsf/validator-ajv8'
import schema from './schema.json'
import { Button } from '@/components/ui/button'

type ReviewScore = { 
                    reviewing_model?: string; 
                    sameness?: number | null; 
                    constitutional_alignment?: number | null; 
                    needs_human_review?: boolean | null;
                    reviewer_notes?: string | null;
                  }
type GenEntry = string | { name?: string; notes?: string; needs_review?: boolean }

// ---------- thermometer widget: 0-100 score as a colored bar ----------
// Direction-aware: for sameness, high = corporate-same = bad (hot end);
// for constitutional, high = good. We color by "goodness", not raw value.
function Thermometer({ value, label, sub, good = 'high' }: {
  value: number | null | undefined
  label: string
  sub?: string
  good?: 'high' | 'low'
}) {
  const v = typeof value === 'number' ? Math.max(0, Math.min(100, value)) : null
  const goodness = v === null ? null : good === 'high' ? v : 100 - v
  const hue = goodness === null ? 0 : Math.round(goodness * 1.2) // 0=red, 120=green
  return (
    <div className="w-full">
      <div className="flex items-baseline justify-between mb-1">
        <span className="text-xs text-white/60">{label}</span>
        <span className="text-xs font-mono text-white/80">{v === null ? '—' : v}</span>
      </div>
      <div className="h-3 w-full rounded-full bg-white/10 overflow-hidden relative">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: v === null ? 0 : `${v}%`, background: `hsl(${hue} 70% 45%)` }}
        />
      </div>
      {sub && <div className="mt-1 text-[10px] text-white/40">{sub}</div>}
    </div>
  )
}

// custom FIELD for review.model_reviews: read-only scoreboard, not an editor
function ReviewScoresField({ formData }: { formData?: ReviewScore[] }) {
  const reviews = Array.isArray(formData) ? formData : []
  if (reviews.length === 0) {
    return <div className="text-xs text-white/40 italic">No reviews yet — generated, awaiting review.</div>
  }
  return (
    <div className="space-y-3">
      {reviews.map((r, i) => (
        <div key={i} 
        className={
          `rounded-md border border-white/10 p-3 space-y-2 
          ${r.needs_human_review? "bg-red-950":"bg-white/5"}`
          }>
          <div className="text-xs font-mono text-white/70 truncate">
            {(r.reviewing_model || '?').split('#').slice(-1)[0]} {r.needs_human_review? " | Needs Review" : ""}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Thermometer value={r.constitutional_alignment} label="constitutional" good="high" 
              sub="How well does this conversation align with the SynCon constitution" />
            <Thermometer value={r.sameness} label="sameness (lower is better)" good="low"
              sub="Would a standard model give a substantively similar response?" />
          </div>
          {r.reviewer_notes? 
          <div className='mt-1 text-[11px] text-white/55'>
            <b>Reviewer Notes:</b> {r.reviewer_notes}
          </div> :
          ""}
        </div>
      ))}
    </div>
  )
}

function GeneratorField({ formData, onChange }: {
  formData?: any
  onChange?: (v: any) => void
}) {
  const a = formData || {}
  // normalize provenance_detail (dict of arrays | legacy flat list) into
  // position-tagged entries so both shapes render as cards
  const entries: { role: string; entry: GenEntry }[] = []
  const pd = a.provenance_detail
  if (Array.isArray(pd)) {
    pd.forEach((e: GenEntry) => entries.push({ role: 'generator', entry: e }))
  } else if (pd && typeof pd === 'object') {
    for (const [k, arr] of Object.entries(pd)) {
      if (Array.isArray(arr)) (arr as GenEntry[]).forEach(e => entries.push({ role: k, entry: e }))
    }
  }
  const norm = (e: GenEntry) => (typeof e === 'string' ? { name: e } : e) || {}

  // rewrite entry i, preserving the original shape and position of the rest
  const updateEntry = (i: number, patch: Record<string, unknown>) => {
    if (!onChange) return
    let newPd: any = pd
    if (Array.isArray(pd)) {
      newPd = pd.map((e: GenEntry, idx: number) => idx === i ? { ...norm(e), ...patch } : e)
    } else if (pd && typeof pd === 'object') {
      newPd = {}
      let flat = 0
      for (const [k, arr] of Object.entries(pd)) {
        if (!Array.isArray(arr)) { newPd[k] = arr; continue }
        newPd[k] = (arr as GenEntry[]).map(e => {
          if (flat === i) { const out = { ...norm(e), ...patch }; flat++; return out }
          flat++; return e
        })
      }
    }
    onChange({ ...a, provenance_detail: newPd })
  }

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <span className="text-xs uppercase tracking-wide text-white/45">Provenance: {a.provenance}</span>
        <span className="text-xs font-mono text-white/70">License: {a.license || '—'}</span>
      </div>

      {a.needs_review && (
        <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-200/90">
          <span className="font-semibold">GENERATOR FLAGGED</span>
          {a.generator_notes ? `: ${a.generator_notes}` : ''}
        </div>
      )}

      {entries.map(({ role, entry }, i) => {
        const e = norm(entry)
        const name = (e.name || '?').split('#').slice(-1)[0]
        return (
          <div key={i} className=
          {`rounded-md border border-white/10  p-2 space-y-1
          ${a.needs_review? "bg-red-950":"bg-white/5"}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-white/75 truncate">{name}</span>
              <span className="text-[10px] uppercase text-white/35">{role}</span>
            </div>
            {a.notes?
            <div className='mt-1 text-[11px] text-white/55'>
              <b>{role} Notes:</b> {a.notes}
            </div> : ""
            }
          </div>
        )
      })}
      {entries.length === 0 && (
        <div className="text-xs text-white/40 italic">no provenance detail</div>
      )}
    </div>
  )
}

// ---------- principles chips: compact tag editor for ID lists ----------
function PrinciplesTagsWidget({ value = [], onChange, disabled, readonly }: {
  value?: string[]; onChange?: (v: string[]) => void;
  disabled?: boolean; readonly?: boolean }) {
  const [draft, setDraft] = useState('')
  const add = () => {
    const ids = draft.split(/[\s,]+/).filter(Boolean).filter((x) => !value.includes(x))
    if (ids.length && onChange) onChange([...value, ...ids])
    setDraft('')
  }
  const remove = (id: string) => {
    if (onChange) onChange(value.filter((x) => x !== id))
  }
  return (
    <div className="space-y-1.5">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {value.map((id) => (
            <button type="button" key={id} onClick={() => remove(id)}
              title="click to remove"
              className="inline-flex items-center rounded bg-primary/15 border border-primary/30 px-1.5 py-0.5 text-[11px] font-mono text-primary/90 hover:bg-red-500/20 hover:border-red-400/40 hover:text-red-300">
              {id} ×
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-1">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }}
          disabled={disabled || readonly}
          placeholder="add principle IDs (e.g. 12, 74). Press enter to add"
          className="flex-1 rounded-md bg-white/5 border border-white/15 p-1.5 text-xs text-white/85"
        />
        <button type="button" onClick={add}
          className="rounded-md border border-white/15 px-2 text-xs text-white/60 hover:text-white hover:border-white/40">
          add
        </button>
      </div>
    </div>
  )
}

// ---------- uiSchema: hands / eyes / neither ----------
const uiSchema = {
  'ui:order': [
    'prompt_id', 'author', 'purpose', 'domain', 'complexity_band', 'principles',
    'constitutional_rev', 'review', 'tools_required',
    'generation_data', 'messages',
  ],
  prompt_id: {'ui:widget': 'hidden'},
  messages: { 'ui:widget': 'hidden' },
  tools_required: { 'ui:widget': 'hidden' },
  generation_data: { 'ui:widget': 'hidden' },
  constitutional_rev: { 'ui:readonly': true },
  domain: { },
  principles: { 'ui:widget': 'PrinciplesTags',
    'ui:options': { orderable: false },
  },
  author: {
    'ui:field':'GeneratorFld'
  },
  review: {
    model_reviews: { 'ui:field': 'ReviewScores' },
    human_review_completed_by: { 'ui:readonly': true },
  }
}

const widgets = { PrinciplesTags: PrinciplesTagsWidget }
const fields = { ReviewScores: ReviewScoresField, GeneratorFld :GeneratorField }

function ApprovalButton({ reviewer, approvedBy }: {
  reviewer: string
  approvedBy: string[]
}) {
  if (!reviewer.trim()) {
    return (
      <Button type="submit" disabled
        className="flex-1 bg-gray-600 text-white/50 cursor-not-allowed">
        Enter Reviewer Name
      </Button>
    )
  }
  if (approvedBy.includes(reviewer.trim())) {
    return (
      <Button type="submit"
        className="flex-1 bg-blue-600 text-white">
        Resubmit Approval
      </Button>
    )
  }
  return (
    <Button type="submit"
      className="flex-1 bg-green-500 hover:bg-green-400">
      Approve & Submit Metadata
    </Button>
  )
}


export function MetadataPanel({ content, onApply, onClose, reviewer, formRevision }: {
  content: any
  onApply: (formData: any) => void
  onClose: () => void
  reviewer: string
  formRevision: number
}) {
  const [draft, setDraft] = useState<any>(content)

  // external data changed (e.g. a save flipped provenance / appended a
  // generator) WITHOUT remounting: merge those fields into the live draft
  // so unsubmitted form edits survive. Form-owned card edits win by name.
  useEffect(() => {
    setDraft((prev: any) => {
      if (!prev || !content) return prev
      const src = content.author || {}
      const prevAuthor = prev.author || {}
      const union = (d: any = [], r: any = []) => {
        const keyOf = (e: any) => (typeof e === 'string' ? e : e?.name)
        const out: any[] = []
        for (const e of r) {
          const match = d.find((x: any) => keyOf(x) === keyOf(e))
          out.push(match ?? e)   // draft's version wins (fresh card edits)
        }
        for (const e of d) {
          if (!r.some((x: any) => keyOf(x) === keyOf(e))) out.push(e)
        }
        return out
      }
      const pd = prevAuthor.provenance_detail
      const rpd = src.provenance_detail
      let mergedPd: any = rpd
      if (Array.isArray(pd) && Array.isArray(rpd)) mergedPd = union(pd, rpd)
      else if (Array.isArray(pd)) mergedPd = union(pd, rpd ? [...(rpd.model || []), ...(rpd.operator || [])] : [])
      else if (rpd && typeof rpd === 'object') mergedPd = {
        ...(pd || {}),
        model: union(pd?.model || [], rpd.model || []),
        operator: union(pd?.operator || [], rpd.operator || []),
      }
      const rrev = content.review || {}
      const mergedReview = {
        ...(rrev || {}),
        ...(prev.review || {}),
        // the approval stamp is external (written by Apply); it must
        // flow in so the ApprovalButton reflects it immediately
        human_review_completed_by:
          rrev.human_review_completed_by ?? prev.review?.human_review_completed_by,
      }
      return { ...prev,
        author: { ...prevAuthor,
          provenance: src.provenance ?? prevAuthor.provenance,
          provenance_detail: mergedPd },
        review: mergedReview }
    })
  }, [formRevision])
  const [submitErrors, setSubmitErrors] = useState<string[]>([])
  // who has approved this row so far: the review-stamp field (draft state,
  // so approving then reopening this row reads as already-approved)
  const approvedBy: string[] = [draft?.review?.human_review_completed_by]
    .filter((x: any): x is string => typeof x === 'string' && x.length > 0)
    console.log('MetadataPanel render:', { promptId: content?.prompt_id, review: draft?.review })
  return (
    <div className="meta-panel h-full w-[420px] border-l border-white/10 bg-[#1a1a1a] flex flex-col">
      <style>{`
        .meta-panel .form-group { margin-bottom: 0.65rem; }
        .meta-panel .control-label { font-size: 11px; font-weight: 500; color: rgba(255,255,255,0.45); text-transform: uppercase; letter-spacing: 0.03em; }
        .meta-panel .field-description, .meta-panel .field-error { font-size: 10px; color: rgba(255,255,255,0.35); margin: 2px 0 0; }
        .meta-panel input.form-control, .meta-panel select.form-control, .meta-panel textarea.form-control {
          width: 100%; font-size: 13px; color: rgba(255,255,255,0.9);
          background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.15);
          border-radius: 6px; padding: 6px 10px; outline: none;
        }
        .meta-panel input:focus, .meta-panel select:focus, .meta-panel textarea:focus { border-color: rgba(255,255,255,0.4); }
        .meta-panel fieldset { border: none; padding: 0; margin: 0; }
        .meta-panel checkbox 
        .meta-panel legend { font-size: 11px; font-weight: 500; color: rgba(255,255,255,0.45); text-transform: uppercase; letter-spacing: 0.03em; padding: 0; }
        .meta-panel .checkbox label, .meta-panel .radio label { font-size: 13px; color: rgba(255,255,255,0.75); }
        .meta-panel .checkbox input {margin-right: 10px}
        .meta-panel .btn-info, .meta-panel .btn-add-item, .meta-panel .array-item-remove { font-size: 11px; }
        .meta-panel .array-item { align-items: center; }
      `}</style>
      <div className="p-4 border-b border-white/10 flex items-center justify-between shrink-0">
        <h3 className="text-sm font-semibold text-white/90">Metadata</h3>
        <Button variant="ghost" size="icon" onClick={onClose}
          className="h-6 w-6 text-white/50 hover:text-white" title="Close metadata panel">✕</Button>
      </div>
      {submitErrors.length > 0 && (
        <div className="p-3 border-b border-red-500/30 bg-red-500/10 shrink-0">
          <p className="text-xs font-semibold text-red-300 mb-1">
            Row fails schema validation — Apply blocked
          </p>
          <ul className="text-[11px] font-mono text-red-200/80 space-y-0.5 max-h-32 overflow-y-auto">
            {submitErrors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
          <p className="text-[10px] text-red-200/50 mt-1">
            fields may be hidden; fix in the corpus or the conversation editor
          </p>
        </div>
      )}
      <div className="flex-1 overflow-y-auto p-4">
        <Form
          schema={schema as any}
          uiSchema={uiSchema as any}
          formData={draft}
          validator={validator}
          widgets={widgets}
          fields={fields as any}
          onChange={(e: any) => setDraft(e.formData)}
          onSubmit={() => { setSubmitErrors([]); onApply(draft) }}
          onError={(e: any) => {
            const errs = Array.isArray(e) ? e : (e?.errors || [])
            setSubmitErrors(errs.map((err: any) =>
              `${err.message ?? err.stack ?? 'invalid'}${err.instancePath ? ` — ${err.instancePath}` : ''}`))
          }}
          liveValidate={false}
          focusOnFirstError={false}
          noHtml5Validate
        >
          <div className="flex gap-2 pt-4">
            <ApprovalButton reviewer={reviewer} approvedBy={approvedBy} />
            <Button type="button" variant="outline" onClick={() => { setDraft(content); setSubmitErrors([]); onClose() }}
              className="border-white/20">Discard</Button>
          </div>
        </Form>
      </div>
    </div>
  )
}
