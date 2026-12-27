'use client'

import { AlertTriangle, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

export function UnrecognizedFormat({ errors, onUpload }: {
  errors: string[]
  onUpload: (event: React.ChangeEvent<HTMLInputElement>) => void
}) {
  return (
    <Card className="border-amber-500/30 bg-[#1a1a1a]">
      <CardHeader className="border-b border-white/10">
        <CardTitle className="flex items-center gap-2 text-amber-500">
          <AlertTriangle className="w-5 h-5" />
          Unrecognized JSONL Format
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 space-y-3">
        <p className="text-sm text-white/70">
          No line in this file parsed as a JSON object with a
          <code className="mx-1 px-1 rounded bg-white/10 text-xs">messages</code>
          array. The file must be JSONL — one JSON object per line, no
          pretty-printing across lines. Per-line reasons:
        </p>
        <ul className="text-xs font-mono text-white/60 space-y-1 max-h-48 overflow-y-auto">
          {errors.length === 0 && <li>(no line-level details)</li>}
          {errors.map((e, i) => <li key={i}>{e}</li>)}
        </ul>
        <label className="inline-block cursor-pointer">
          <Input type="file" onChange={onUpload} accept=".jsonl" className="sr-only" />
          <Button asChild variant="outline" className="border-white/20 gap-2">
            <span className="flex items-center gap-2">
              <Upload className="w-4 h-4" /> Upload a different file
            </span>
          </Button>
        </label>
      </CardContent>
    </Card>
  )
}
