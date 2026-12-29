'use client'

import { useState } from 'react'

function filename(now: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  const date = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate())
  const time = pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds())
  return `${date}_${time}_${String(now.getMilliseconds()).padStart(3, '0')}.png`
}

function download(file: File) {
  const link = document.createElement('a')
  link.download = file.name
  const url = URL.createObjectURL(file)
  link.href = url
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60000)
}

function supportsPhotoSharing(file: File) {
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  return mobile && typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })
}

export default function SaveScreenButton() {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const [pending, setPending] = useState<File | null>(null)

  async function shareImage(file: File) {
    try {
      await navigator.share({ files: [file] })
    } catch (error) {
      if (typeof error === 'object' && error && 'name' in error && error.name === 'AbortError') return
      // Safari can require a fresh tap after a long render.
      setPending(file)
    }
  }

  async function save() {
    if (busy) return
    setBusy(true)
    setFailed(false)
    setPending(null)
    const width = document.documentElement.clientWidth || window.innerWidth
    const height = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight, window.innerHeight)
    try {
      const { default: capture } = await import('html2canvas-pro')
      const canvas = await capture(document.body, {
        scrollX: 0, scrollY: 0,
        // Let the renderer measure the full page after collapsing details in its copy.
        onclone(doc) {
          doc.querySelectorAll('details').forEach(detail => {
            detail.open = false
            detail.querySelectorAll(':scope > :not(summary)').forEach(row => row.remove())
          })
          doc.querySelectorAll('main a[href="/add"], [role="tooltip"]').forEach(node => node.remove())
        },
        // Keep long histories within mobile canvas dimension and area limits.
        scale: Math.min(window.devicePixelRatio, 16384 / Math.max(width, height), Math.sqrt(16_000_000 / (width * height))),
        normalizeDom: false,
        logging: false,
      })
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('PNG encoding failed')
      const file = new File([blob], filename(new Date()), { type: 'image/png' })
      if (supportsPhotoSharing(file)) await shareImage(file)
      else download(file)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative shrink-0">
      <button type="button" onClick={save} disabled={busy} aria-busy={busy}
        title="상세 내역을 접고 전체 페이지를 PNG로 저장"
        className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-soft hover:text-body disabled:cursor-wait">
        <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
        </svg>
        저장
      </button>
      {pending && (
        <div data-html2canvas-ignore className="absolute right-0 z-20 w-60 rounded-xl bg-surface p-3 text-sm text-body shadow-lg">
          <p role="status">공유 메뉴를 열지 못했어요. 다시 눌러 주세요.</p>
          <div className="mt-2 flex justify-between">
            <button type="button" className="py-2 font-semibold text-accent" onClick={() => {
              setPending(null)
              void shareImage(pending)
            }}>이미지 공유</button>
            <button type="button" className="py-2" onClick={() => {
              setPending(null)
              download(pending)
            }}>파일 저장</button>
            <button type="button" className="py-2 text-muted" onClick={() => setPending(null)}>닫기</button>
          </div>
        </div>
      )}
      {failed && <p role="alert" className="absolute right-0 z-20 w-48 rounded-lg bg-surface p-2 text-xs text-error shadow">이미지를 저장하지 못했어요. 다시 시도해 주세요.</p>}
    </div>
  )
}
