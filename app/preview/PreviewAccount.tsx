'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'
import ParseConfirmForm from '@/components/ParseConfirmForm'
import PersonalHistory from '@/components/PersonalHistory'
import { PreviewMode } from '@/components/RecordLink'
import PersonalStats from '../stats/PersonalStats'
import PreviewBackup from './PreviewBackup'
import { formValues, games, readRecords, saveRecord, storageKey, type Entry } from './records'

function subscribe(refresh: () => void) {
  window.addEventListener('storage', refresh)
  return () => window.removeEventListener('storage', refresh)
}

function snapshot() {
  try { return localStorage.getItem(storageKey) ?? '[]' }
  catch { return '' }
}

export default function PreviewAccount({ view }: { view?: string }) {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null)
  const router = useRouter()
  const [error, setError] = useState('')
  if (raw === null) return null

  let records: Entry[]
  try { records = readRecords(raw, view === 'stats' ? 'analysis' : 'history') }
  catch {
    return <p role="alert" className="p-5 text-error">테스트 기록을 읽을 수 없어요. 브라우저 저장 설정을 확인해 주세요. <Link href="/login">나가기</Link></p>
  }
  const record = records.find(row => row.id === view)

  function remove(id?: string) {
    if (!window.confirm(id ? '이 테스트 대회를 삭제할까요?' : '이 브라우저의 테스트 기록을 모두 삭제할까요? 복구할 수 없어요.')) return
    try {
      if (id) {
        const remaining = readRecords(snapshot()).filter(row => row.id !== id)
        localStorage.setItem(storageKey, JSON.stringify(remaining))
      } else {
        localStorage.removeItem(storageKey)
      }
      window.dispatchEvent(new Event('storage'))
      router.replace('/preview')
    } catch { setError('테스트 기록을 삭제하지 못했어요.') }
  }

  async function save(data: FormData) {
    try {
      saveRecord(data, record?.id)
    } catch (err) {
      if (err instanceof DOMException) throw new Error('브라우저 저장 공간과 권한을 확인해 주세요.')
      throw err
    }
    window.dispatchEvent(new Event('storage'))
    router.replace('/preview')
  }

  return (
    <PreviewMode.Provider value={true}>
      <nav className="flex h-13 items-center justify-between gap-2 bg-header px-4 text-sm text-white">
        <Link href="/preview" className="font-bold">Minton <span className="text-violet-400">Log</span></Link>
        <span className="rounded-full bg-violet-400/20 px-3 py-1 text-xs text-violet-100">테스트 계정</span>
        <Link href="/login">나가기</Link>
      </nav>
      {error && <p role="alert" className="p-3 text-error">{error}</p>}
      <main>
        {!view ? (
          <>
            <div className="flex items-center justify-between gap-2 bg-accent-panel px-4 py-2 text-xs text-accent-strong">
              <span>이 주소와 브라우저에만 저장돼요.</span>
              {!!records.length && <button onClick={() => remove()} className="shrink-0 py-1 font-semibold">기록 초기화</button>}
            </div>
            <PreviewBackup raw={raw} empty={!records.length} />
            <PersonalHistory items={records} />
            <Link href="/preview/add" aria-label="대회 기록 추가" className="fixed bottom-6 right-5 grid size-13 place-items-center rounded-full bg-violet-600 text-2xl text-white shadow-lg">+</Link>
          </>
        ) : view === 'stats' ? (
          <PersonalStats tournaments={records} matches={records.flatMap(games)} />
        ) : view === 'add' || record ? (
          <div className="mx-auto max-w-lg px-5 py-6">
            <div className="mb-5 flex items-center justify-between">
              <h1 className="text-lg font-bold text-heading">{record ? '테스트 기록 수정' : '테스트 기록 추가'}</h1>
              <Link href="/preview" className="text-sm text-secondary">취소</Link>
            </div>
            <ParseConfirmForm key={view} isManual parsed={formValues(record)} initialVenue={record?.venue ?? ''}
              file={null} screenshotPreviewUrl={null} action={save} />
            {record && <button onClick={() => remove(record.id)} className="mt-4 w-full py-2 text-sm text-error">이 대회 삭제</button>}
          </div>
        ) : <p className="p-5 text-secondary">이 브라우저에 해당 테스트 기록이 없어요. <Link href="/preview">목록으로</Link></p>}
      </main>
    </PreviewMode.Provider>
  )
}
