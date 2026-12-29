'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { NAME_LIMIT } from '@/lib/displayName'

export default function AccountSettings({ name, accountId }: { name: string; accountId: string }) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(name)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')

  function changeView(remove: boolean) {
    setConfirming(remove)
    setConfirmed(false)
    setError('')
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    const nickname = draft.trim()
    if (!nickname || nickname.includes('@') || Array.from(nickname).length > NAME_LIMIT) {
      setError(`@ 없이 1~${NAME_LIMIT}자로 입력해 주세요.`)
      return
    }
    setBusy(true)
    try {
      const { error } = await createClient().auth.updateUser({ data: { mintonlog_nickname: nickname } })
      if (error) throw error
      dialog.current?.close()
      router.refresh()
    } catch {
      setError('저장하지 못했어요. 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  async function leave() {
    if (busy || (confirming && !confirmed)) return
    setBusy(true)
    setError('')
    try {
      if (confirming) {
        const result = await fetch('/api/account', {
          method: 'DELETE', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ confirmed, accountId }),
        })
        if (result.status !== 204) throw new Error()
      } else {
        const { error } = await createClient().auth.signOut()
        if (error) throw error
      }
      window.location.replace('/login')
    } catch {
      setConfirmed(false)
      setError(confirming
        ? '탈퇴 완료를 확인하지 못했어요. 일부 이미지가 삭제됐을 수 있어요. 로그인 상태를 확인한 뒤 다시 시도해 주세요.'
        : '로그아웃하지 못했어요. 다시 시도해 주세요.')
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" aria-label={name + '님 계정 설정'} aria-haspopup="dialog"
        className="flex min-w-0 items-center py-2 text-sm text-white hover:underline"
        onClick={() => {
          setDraft(name)
          changeView(false)
          dialog.current?.showModal()
        }}>
        <span className="max-w-48 truncate">{name}</span>님
        <span aria-hidden className="ml-1 text-violet-300">▾</span>
      </button>
      <dialog ref={dialog} aria-labelledby="account-title" onCancel={e => { if (busy) e.preventDefault() }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-surface p-6 text-heading shadow-xl backdrop:bg-black/50">
        <h2 id="account-title" className="text-lg font-bold">{confirming ? '정말 탈퇴하시겠어요?' : '계정 설정'}</h2>
        {confirming ? (
          <div className="mt-4 space-y-4 break-keep text-sm leading-relaxed text-body">
            <p className="break-words">{name}님의 Minton Log 계정과 다음 정보가 삭제돼요. Google 계정은 유지돼요.</p>
            <ul className="list-disc space-y-1 rounded-xl bg-inset p-4 pl-8">
              <li>닉네임, 대회·경기 기록, 수상 실적과 분석 데이터</li>
              <li>업로드한 스크린샷과 모든 공유 링크</li>
            </ul>
            <p>상대방이 이미 저장한 사본은 삭제되지 않아요.</p>
            <p className="font-semibold text-error">탈퇴 후에는 다시 가입해도 기록을 복구할 수 없어요.</p>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="size-4 accent-violet-600" disabled={busy}
                checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
              위 내용을 확인했습니다.
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" disabled={busy} onClick={() => changeView(false)} className="rounded-lg bg-soft px-4 py-2">취소</button>
              <button type="button" disabled={busy || !confirmed} onClick={leave}
                className="rounded-lg bg-red-700 px-4 py-2 text-white disabled:opacity-40">{busy ? '탈퇴 처리 중…' : '회원 탈퇴'}</button>
            </div>
          </div>
        ) : (
          <>
            <form onSubmit={save}>
              <label className="mt-4 block text-sm font-semibold">닉네임
                <input value={draft} disabled={busy} onChange={e => { setDraft(e.target.value); setError('') }}
                  className="mt-2 w-full rounded-lg border border-field bg-inset px-3 py-2 text-base font-normal focus:outline-accent" />
              </label>
              <p className="mt-2 text-sm text-secondary">공유 페이지에 이 이름이 표시돼요.</p>
              <div className="mt-5 flex justify-end gap-2 text-sm">
                <button type="button" disabled={busy} onClick={() => dialog.current?.close()} className="rounded-lg bg-soft px-4 py-2">취소</button>
                <button disabled={busy} className="rounded-lg bg-violet-700 px-4 py-2 text-white">저장</button>
              </div>
            </form>
            <div className="mt-5 flex justify-between border-t border-line pt-3 text-sm">
              <button type="button" disabled={busy} onClick={leave} className="py-2 font-semibold">로그아웃</button>
              <button type="button" disabled={busy} onClick={() => changeView(true)} className="py-2 text-error">회원 탈퇴</button>
            </div>
          </>
        )}
        {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
      </dialog>
    </>
  )
}
