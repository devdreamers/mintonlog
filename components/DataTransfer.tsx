'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

type Props = { accountId: string; busy: boolean; setBusy: (value: boolean) => void }

export default function DataTransfer({ accountId, busy, setBusy }: Props) {
  const router = useRouter()
  const picker = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<{ file: File; summary: string } | null>(null)

  async function inspect(file: File) {
    setBusy(true)
    setMessage('')
    try {
      const { backup, MAX_BACKUP_BYTES } = await import('@/lib/dataTransfer')
      if (file.size > MAX_BACKUP_BYTES) return setMessage('4MB 이하의 파일만 가져올 수 있어요.')
      const rows = backup.parse(JSON.parse(await file.text()))
      const matches = rows.reduce((n, row) => n + row.matches.length, 0)
      setPending({ file, summary: '대회 ' + rows.length + '개 · 경기 ' + matches + '개' })
    } catch {
      setMessage('비어 있거나 형식이 잘못된 파일이에요. 대회 정보와 경기 점수를 확인해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  async function transfer() {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch('/api/account/transfer?action=' + (pending ? 'import' : 'export'), {
        method: 'POST', headers: { 'x-account-id': accountId }, body: pending?.file,
      })
      if ([401, 403].includes(response.status)) {
        setMessage('계정 또는 권한이 변경됐어요. 새로고침해 주세요.')
      } else if (response.status === 413) {
        setMessage('JSON 파일은 4MB까지 지원해요.')
      } else if (!response.ok || response.redirected) {
        throw new Error()
      } else if (pending) {
        setMessage(pending.summary + '를 추가했어요.')
        router.refresh()
      } else if (response.status === 204) {
        setMessage('내보낼 기록이 없어요.')
      } else {
        const link = document.createElement('a')
        link.href = URL.createObjectURL(await response.blob())
        link.download = 'mintonlog-' + Date.now() + '.json'
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 60000)
      }
    } catch {
      setMessage(pending ? '가져오기 결과를 확인할 수 없어요. 다시 시도하기 전에 대회 목록을 확인해 주세요.' : '기록을 내보내지 못했어요.')
    } finally {
      setPending(null)
      setBusy(false)
    }
  }

  return (
    <section className="mt-5 border-t border-line pt-4 text-sm">
      <h3 className="mb-2 font-semibold">대회 기록 (JSON)</h3>
      {pending ? (
        <div className="space-y-2 rounded-xl bg-inset p-3">
          <p>{pending.summary}를 추가할까요?</p>
          <p className="text-secondary">기존 기록은 유지돼요. 같은 파일을 다시 가져오면 기록이 중복돼요.</p>
          <div className="flex justify-end gap-2">
            <button type="button" disabled={busy} className="px-3 py-2" onClick={() => setPending(null)}>취소</button>
            <button type="button" disabled={busy} className="rounded-lg bg-violet-700 px-3 py-2 text-white" onClick={transfer}>
              {busy ? '가져오는 중…' : '가져오기'}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2 font-semibold text-accent">
          <button type="button" disabled={busy} className="flex-1 rounded-lg bg-soft py-2" onClick={transfer}>내보내기</button>
          <button type="button" disabled={busy} className="flex-1 rounded-lg bg-soft py-2" onClick={() => picker.current?.click()}>가져오기</button>
          <input hidden ref={picker} type="file" accept=".json,application/json" onChange={e => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void inspect(file)
          }} />
        </div>
      )}
      {message && <p role="status" className="mt-2 text-body">{message}</p>}
    </section>
  )
}
