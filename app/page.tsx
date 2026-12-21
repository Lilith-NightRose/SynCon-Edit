'use client'

import { EditorContent } from '@/components/editor-content'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Upload, MessageSquare, ThumbsUp, ThumbsDown, Settings2, ExternalLink, Brain } from 'lucide-react'
import { motion } from 'framer-motion'

export default function Home() {
  return (
    <main className="h-screen overflow-hidden flex flex-col gap-6 p-6">
      <div className="text-center space-y-4 shrink-0"></div>
      <div className="flex-1 min-h-0">
        <EditorContent />
      </div>
    </main>
  )
}

