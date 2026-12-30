'use client'

import { useState } from 'react'
import { readRecords, storageKey } from './records'

export function restoreBackup(raw: string) {
  const records = readRecords(raw)
  const ids = new Set<string>()
  for (const entry of records) {
    if (typeof entry.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(entry.id) || ids.has(entry.id)
      || ![entry.name, entry.date, entry.event, entry.category, entry.placement].every(v => typeof v === 'string')
      || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)
      || (entry.non_promotion !== undefined && typeof entry.non_promotion !== 'boolean')
      || (entry.team_name != null && typeof entry.team_name !== 'string')
      || ![entry.venue, entry.partner].every(v => v === null || typeof v === 'string')
      || ![null, '전국', '지역'].includes(entry.scope)
      || entry.matches.some(m => ![m.round, m.opponent1, m.opponent2].every(v => typeof v === 'string')
        || (m.opponent_team != null && typeof m.opponent_team !== 'string')
        || !['win', 'loss'].includes(m.result)
        || ![m.score_us, m.score_them].every(n => n === null || Number.isInteger(n)))) {
      throw new Error('Invalid backup')
    }
    ids.add(entry.id)
  }
  if (!records.length || readRecords(localStorage.getItem(storageKey) ?? '[]').length) return false
  localStorage.setItem(storageKey, raw)
  window.dispatchEvent(new Event('storage'))
  return true
}

export default function PreviewBackup({ raw, empty }: { raw: string; empty: boolean }) {
  const [message, setMessage] = useState('')
  function download() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
    link.download = 'mintonlog-preview.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60000)
  }
  return (
    <div className="bg-accent-panel px-4 pb-2 text-xs text-accent-strong">
      {empty ? (
        <label className="cursor-pointer font-semibold">
          백업 파일 불러오기
          <input type="file" accept=".json,application/json" className="sr-only" onChange={async e => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            try {
              if (file.size > 5_000_000) throw new Error('Backup too large')
              setMessage(restoreBackup(await file.text()) ? '' : '빈 테스트 계정에서만 기록을 가져올 수 있어요.')
            } catch { setMessage('테스트 기록 JSON 파일과 브라우저 저장 공간을 확인해 주세요.') }
          }} />
        </label>
      ) : <button type="button" onClick={download} className="font-semibold">기록 백업</button>}
      {message && <p role="alert">{message}</p>}
    </div>
  )
}
