'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { NAME_LIMIT } from '@/lib/displayName'

export default function NameEditor({ name }: { name: string }) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(name)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function save(event: FormEvent) {
    event.preventDefault()
    const nickname = draft.trim()
    if (!nickname || nickname.includes('@') || Array.from(nickname).length > NAME_LIMIT) {
      setError(`@ 없이 1~${NAME_LIMIT}자로 입력해 주세요.`)
      return
    }
    setSaving(true)
    try {
      const { error } = await createClient().auth.updateUser({ data: { mintonlog_nickname: nickname } })
      if (error) throw error
      dialog.current?.close()
      router.refresh()
    } catch {
      setError('저장하지 못했어요. 다시 시도해 주세요.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <button type="button" aria-label={name + '님 닉네임 수정'} aria-haspopup="dialog"
        className="flex min-w-0 items-center py-2 text-sm text-white hover:underline"
        onClick={() => {
          setDraft(name)
          setError('')
          dialog.current?.showModal()
        }}>
        <span className="max-w-40 truncate">{name}</span>님
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="ml-1 size-3 shrink-0 text-violet-300">
          <path d="M15 5l4 4M4 20l5-1L21 7a2.83 2.83 0 0 0-4-4L5 15z" />
        </svg>
      </button>
      <dialog ref={dialog} aria-labelledby="name-title" onCancel={e => { if (saving) e.preventDefault() }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-surface p-6 text-heading shadow-xl backdrop:bg-black/50">
        <form onSubmit={save}>
          <h2 id="name-title" className="text-lg font-bold">닉네임 수정</h2>
          <p className="mt-2 text-sm text-secondary">기존 공유 링크를 포함해 모든 공유 페이지에 이 이름이 표시돼요.</p>
          <input aria-label="닉네임" value={draft} disabled={saving} autoFocus
            onChange={e => { setDraft(e.target.value); setError('') }}
            className="mt-4 w-full rounded-lg border border-field bg-inset px-3 py-2 focus:outline-accent" />
          {error && <p role="alert" className="mt-2 text-sm text-error">{error}</p>}
          <div className="mt-5 flex justify-end gap-2 text-sm">
            <button type="button" disabled={saving} onClick={() => dialog.current?.close()} className="rounded-lg bg-soft px-4 py-2">취소</button>
            <button disabled={saving} className="rounded-lg bg-violet-700 px-4 py-2 text-white">{saving ? '저장 중…' : '저장'}</button>
          </div>
        </form>
      </dialog>
    </>
  )
}
