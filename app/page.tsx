'use client'

import { EditorContent } from '@/components/editor-content'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Upload, MessageSquare, ThumbsUp, ThumbsDown, Settings2, ExternalLink, Brain } from 'lucide-react'
import { motion } from 'framer-motion'

export default function Home() {
  return (
    <main className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto space-y-8">

        <EditorContent />
        
      </div>
    </main>
  )
}

