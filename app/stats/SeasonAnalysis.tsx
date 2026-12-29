import Link from 'next/link'
import { useState } from 'react'
import type { Tournament } from '@/types'

export type SeasonEntry = Pick<Tournament, 'id' | 'name' | 'date' | 'event' | 'scope' | 'placement'> & {
  wins: number
  losses: number
}

export default function SeasonAnalysis({ entries }: { entries: SeasonEntry[] }) {
  const [half, setHalf] = useState('')
  const seasons = new Map<string, SeasonEntry[]>()
  for (const t of [...entries].sort((a, b) => b.date.localeCompare(a.date))) {
    const period = Number(t.date.slice(5, 7)) <= 6 ? '상반기' : '하반기'
    if (half && period !== half) continue
    const key = t.date.slice(0, 4) + '년 ' + period
    if (!seasons.has(key)) seasons.set(key, [])
    seasons.get(key)!.push(t)
  }
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-semibold text-gray-800">시즌별 출전 현황</h2>
        <select aria-label="반기" value={half} onChange={e => setHalf(e.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-2 py-2 text-sm">
          <option value="">전체 반기</option>
          <option>상반기</option>
          <option>하반기</option>
        </select>
      </div>
      {!seasons.size && <p className="py-6 text-center text-sm text-gray-500">해당 시즌의 대회가 없어요.</p>}
      {Array.from(seasons, ([season, rows]) => {
        const wins = rows.reduce((sum, t) => sum + t.wins, 0)
        const losses = rows.reduce((sum, t) => sum + t.losses, 0)
        const rate = wins + losses ? Math.round(wins * 100 / (wins + losses)) : null
        return (
          <details key={season} className="group mb-2 rounded-xl bg-gray-50 last:mb-0">
            <summary className="cursor-pointer list-none p-3">
              <div className="flex items-center justify-between text-sm font-semibold">
                {season}
                <span className="text-violet-600">{rate === null ? '경기 미기록' : rate + '%'}
                  <span aria-hidden className="ml-2 inline-block group-open:rotate-180">⌄</span>
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500">대회 {rows.length}회 · {wins + losses}경기 · {wins}승 {losses}패</p>
              {rate !== null && <div className="mt-2 h-1.5 rounded-full bg-gray-200">
                <div className="h-full rounded-full bg-violet-500" style={{ width: rate + '%' }} />
              </div>}
            </summary>
            {rows.map(t => (
              <Link key={t.id} href={'/' + t.id} className="block break-words border-t border-gray-200 p-3 hover:bg-violet-50">
                <p className="text-xs text-gray-500">{t.date} · {t.event} · {t.scope ?? '미지정'}</p>
                <p className="my-1 text-sm font-semibold text-gray-800">{t.name}</p>
                <p className="text-xs text-violet-700">{t.placement || '성적 미입력'} · {t.wins + t.losses ? t.wins + '승 ' + t.losses + '패' : '경기 미기록'}</p>
              </Link>
            ))}
          </details>
        )
      })}
    </section>
  )
}
