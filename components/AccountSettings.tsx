'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { NAME_LIMIT } from '@/lib/displayName'
import DataTransfer from './DataTransfer'

const methods = ['google', 'kakao'] as const
type Method = typeof methods[number]
const labels = { google: 'Google', kakao: '카카오' }

interface Props {
  canTransfer?: boolean
  name: string
  accountId: string
  providers?: string[]
  linkResult: string | null
}

export default function AccountSettings({ name, accountId, canTransfer, providers, linkResult }: Props) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')

  const linked = methods.filter(method => providers?.includes(method))
  const [unlink, setUnlink] = useState<Method | null>(null)
  const [notice, setNotice] = useState(() => {
    if (!linkResult) return ''
    const method = methods.find(m => m === linkResult && providers?.includes(m))
    return method ? `${labels[method]} 로그인이 연결되어 있어요.` : '연결을 완료하지 못했어요. 다른 계정에 연결된 로그인 수단은 사용할 수 없어요.'
  })

  useEffect(() => {
    if (!linkResult) return
    dialog.current?.showModal()
    const url = new URL(window.location.href)
    url.searchParams.delete('linkResult')
    window.history.replaceState(null, '', url)
  }, [linkResult])

  async function updateLogin(method: Method, removing: boolean) {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const auth = createClient().auth
      const { data: { user }, error } = await auth.getUser()
      if (error || !user || user.id !== accountId || !user.identities) {
        setError('로그인 상태가 바뀌었어요. 새로고침 후 다시 시도해 주세요.')
        return
      }
      const identity = user.identities.find(i => i.provider === method)
      const other = user.identities.some(i => i.provider === (method === 'google' ? 'kakao' : 'google'))
      if (!other || Boolean(identity) !== removing) {
        setError('로그인 수단이 변경됐어요. 최소 한 가지 로그인 수단이 필요해요.')
        router.refresh()
        return
      }
      if (identity) {
        const { error } = await auth.unlinkIdentity(identity)
        if (error) throw error
        setNotice(`${labels[method]} 연결을 해제했어요.`)
        router.refresh()
      } else {
        const { error } = await auth.linkIdentity({
          provider: method,
          options: { redirectTo: window.location.origin + '/auth/callback?link=' + method },
        })
        if (error) throw error
      }
    } catch {
      setError(removing ? '연결을 해제하지 못했어요. 다시 시도해 주세요.' : '연결을 시작하지 못했어요. 다시 시도해 주세요.')
    } finally {
      setUnlink(null)
      setBusy(false)
    }
  }

  function changeView(remove: boolean) {
    setDraft(null)
    setUnlink(null)
    setNotice('')
    setConfirming(remove)
    setConfirmed(false)
    setError('')
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (busy || draft === null) return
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
          changeView(false)
          dialog.current?.showModal()
        }}>
        <span className="max-w-48 truncate">{name}</span>님
        <span aria-hidden className="ml-1 text-violet-300">▾</span>
      </button>
      <dialog ref={dialog} aria-labelledby="account-title" onCancel={e => { if (busy) e.preventDefault() }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl bg-surface p-6 text-heading shadow-xl backdrop:bg-black/50">
        <div className="flex items-center justify-between gap-2">
          <h2 id="account-title" className="text-lg font-bold">{unlink ? labels[unlink] + ' 연결을 해제하시겠어요?' : confirming ? '정말 탈퇴하시겠어요?' : '계정 설정'}</h2>
          <button type="button" aria-label="계정 설정 닫기" disabled={busy} onClick={() => dialog.current?.close()}
            className="-my-2 -mr-2 grid size-10 shrink-0 place-items-center rounded-full text-secondary hover:bg-soft">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M4 4l12 12M16 4 4 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {unlink ? (
          <div className="mt-4 space-y-4 break-keep text-sm leading-relaxed text-body">
            <p>앞으로 {unlink === 'google' ? '카카오' : 'Google'} 계정으로 로그인해 주세요. 대회 기록과 분석 데이터는 그대로 유지돼요.</p>
            <p>해제한 계정으로 다시 로그인하면 인증 이메일이 같을 경우 자동으로 다시 연결될 수 있어요.</p>
            <div className="flex justify-end gap-2">
              <button type="button" disabled={busy} onClick={() => changeView(false)} className="rounded-lg bg-soft px-4 py-2">취소</button>
              <button type="button" disabled={busy} onClick={() => updateLogin(unlink, true)}
                className="rounded-lg bg-red-700 px-4 py-2 text-white">{busy ? '해제 중…' : '연결 해제'}</button>
            </div>
          </div>
        ) : confirming ? (
          <div className="mt-4 space-y-4 break-keep text-sm leading-relaxed text-body">
            <p className="break-words">{name}님의 Minton Log 계정과 다음 정보가 삭제돼요.</p>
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
            <section className="mt-4 text-sm">
              <h3 id="nickname-label" className="mb-2 font-semibold">닉네임</h3>
              {draft === null ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 break-all text-body">{name}</span>
                  <button type="button" disabled={busy} onClick={() => { setError(''); setDraft(name) }}
                    className="shrink-0 rounded-lg bg-soft px-3 py-2 font-semibold text-accent">수정</button>
                </div>
              ) : (
                <form onSubmit={save}>
                  <div className="flex items-center gap-2">
                    <input autoFocus aria-labelledby="nickname-label" value={draft} disabled={busy}
                      onChange={e => { setDraft(e.target.value); setError('') }}
                      className="min-w-0 flex-1 rounded-lg border border-field bg-inset px-3 py-2 text-base focus:outline-accent" />
                    <button type="button" disabled={busy} onClick={() => { setDraft(null); setError('') }}
                      className="shrink-0 rounded-lg bg-soft px-3 py-2">취소</button>
                    <button type="submit" disabled={busy} className="shrink-0 rounded-lg bg-violet-700 px-3 py-2 text-white">저장</button>
                  </div>
                  <p className="mt-2 text-xs text-secondary">공유 페이지에 이 이름이 표시돼요.</p>
                </form>
              )}
            </section>
            <section className="mt-5 border-t border-line pt-4 text-sm">
              <h3 className="mb-2 font-semibold">로그인 계정 관리</h3>
              {linked.length ? methods.map(method => {
                const connected = linked.includes(method)
                const last = connected && linked.length === 1
                const action = connected ? '연결 해제' : '연결하기'
                return (
                  <div key={method} className="flex items-center gap-2 py-1">
                    <span className="w-16 font-medium">{labels[method]}</span>
                    <span className={connected ? 'text-success' : 'text-muted'}>{connected ? '연결됨' : '미연결'}</span>
                    <button type="button" disabled={busy || last} aria-label={labels[method] + ' ' + action}
                      className="ml-auto rounded-lg bg-soft px-3 py-2 font-semibold text-accent disabled:text-muted disabled:opacity-50"
                      onClick={() => {
                        if (connected) {
                          changeView(false)
                          setUnlink(method)
                        } else void updateLogin(method, false)
                      }}>{action}</button>
                  </div>
                )
              }) : <p className="text-muted">로그인 수단을 확인할 수 없어요.</p>}
              <p className="mt-2 text-xs text-muted">로그인 수단은 최소 한 가지가 필요해요.</p>
              {notice && <p role="status" className="mt-2 text-body">{notice}</p>}
            </section>
            {canTransfer && <DataTransfer accountId={accountId} busy={busy} setBusy={setBusy} />}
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
