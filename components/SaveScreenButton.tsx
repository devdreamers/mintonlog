'use client'

import { useState } from 'react'
import type { HistoryParams } from '@/lib/history'

type Props = {
  title: string
  filters: Omit<HistoryParams, 'award'> & { award?: boolean }
}

export default function SaveScreenButton({ title, filters }: Props) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function save() {
    if (busy) return
    setBusy(true)
    setFailed(false)
    const viewport = window.visualViewport
    const x = viewport?.pageLeft ?? window.scrollX
    const y = viewport?.pageTop ?? window.scrollY
    const width = Math.round(viewport?.width ?? document.documentElement.clientWidth)
    const height = Math.round(viewport?.height ?? window.innerHeight)
    try {
      const { default: capture } = await import('html2canvas-pro')
      const canvas = await capture(document.body, {
        x, y, width, height,
        scrollX: window.scrollX, scrollY: window.scrollY,
        scale: Math.min(window.devicePixelRatio * (viewport?.scale ?? 1), Math.sqrt(16_000_000 / (width * height))),
        normalizeDom: false,
        logging: false,
      })
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('PNG encoding failed')
      const { year, event, scope, award } = filters
      const link = document.createElement('a')
      link.download = ['MintonLog', year && year + '년', event, scope, award && '수상', title]
        .filter(Boolean).join('_') + '.png'
      const url = URL.createObjectURL(blob)
      link.href = url
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative shrink-0">
      <button type="button" onClick={save} disabled={busy} aria-busy={busy}
        title="현재 보이는 화면을 PNG로 저장"
        className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-soft hover:text-body disabled:cursor-wait">
        <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
        </svg>
        저장
      </button>
      {failed && <p role="alert" className="absolute right-0 z-20 w-48 rounded-lg bg-surface p-2 text-xs text-error shadow">이미지를 저장하지 못했어요. 다시 시도해 주세요.</p>}
    </div>
  )
}
