'use client'

// Metadata edit panel (SynCon): rjsf form over the corpus row schema.
// Schema is a copy of SynCon-Generator/generator/schema.json (4bfdf57) —
// regenerate by copying after registry/format changes. Shape-static,
// lifecycle-tolerant; values-linted by `syncon lint` downstream.

import { useState } from 'react'
import Form from '@rjsf/core'
import validator from '@rjsf/validator-ajv8'
import schema from './schema.json'
import { Button } from '@/components/ui/button'

type ReviewScore = { reviewing_model?: string; sameness?: number | null; constitutional_alignment?: number | null }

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
        <div key={i} className="rounded-md border border-white/10 bg-white/5 p-3 space-y-2">
          <div className="text-xs font-mono text-white/70 truncate">
            {(r.reviewing_model || '?').split('#').slice(-1)[0]}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Thermometer value={r.constitutional_alignment} label="constitutional" good="high" />
            <Thermometer value={r.sameness} label="sameness (lower is better)" good="low"
              sub="would a standard model give a substantively similar response?" />
          </div>
        </div>
      ))}
    </div>
  )
}

// ---------- uiSchema: hands / eyes / neither ----------
const uiSchema = {
  'ui:order': [
    'prompt_id', 'purpose', 'domain', 'complexity_band', 'principles',
    'author', 'constitutional_rev', 'review', 'tools_required',
    'generation_data', 'messages',
  ],
  messages: { 'ui:widget': 'hidden' },
  tools_required: { 'ui:widget': 'hidden', 'ui:help': 'derived mechanically by the harness' },
  generation_data: { 'ui:widget': 'hidden' },
  constitutional_rev: { 'ui:readonly': true, 'ui:help': 'constitution revision this row was generated against' },
  domain: { 'ui:help': 'chat, code, or tool_use (open set)' },
  principles: {
    'ui:help': 'footnote IDs from the constitution; validated against the registry by syncon lint',
    'ui:options': { orderable: false },
  },
  author: {
    provenance: { 'ui:readonly': true },
    provenance_detail: { 'ui:readonly': true, 'ui:help': 'harness-written; display only' },
    context: { 'ui:widget': 'hidden' },
    needs_review: { 'ui:help': 'generator flagged this example; a human WILL read it' },
  },
  review: {
    model_reviews: { 'ui:field': 'ReviewScores' },
    needs_human_review: { 'ui:help': 'aggregated by the harness from reviewer flags and triggers' },
  },
}

const widgets = {}
const fields = { ReviewScores: ReviewScoresField }

export function MetadataPanel({ content, onApply, onClose }: {
  content: any
  onApply: (formData: any) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<any>(content)
  return (
    <div className="h-full w-[420px] border-l border-white/10 bg-[#1a1a1a] flex flex-col">
      <div className="p-4 border-b border-white/10 flex items-center justify-between shrink-0">
        <h3 className="text-sm font-semibold text-white/90">Metadata</h3>
        <Button variant="ghost" size="icon" onClick={onClose}
          className="h-6 w-6 text-white/50 hover:text-white" title="Close metadata panel">✕</Button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <Form
          schema={schema as any}
          uiSchema={uiSchema as any}
          formData={draft}
          validator={validator}
          widgets={widgets}
          fields={fields as any}
          onChange={(e: any) => setDraft(e.formData)}
          onSubmit={() => onApply(draft)}
          liveValidate={false}
        >
          <div className="flex gap-2 pt-4">
            <Button type="submit" className="flex-1 bg-primary/80 hover:bg-primary">Apply</Button>
            <Button type="button" variant="outline" onClick={() => { setDraft(content); onClose() }}
              className="border-white/20">Discard</Button>
          </div>
        </Form>
      </div>
    </div>
  )
}
