import Link from 'next/link'
import { useState } from 'react'
import { rankings, type Opponent } from '@/lib/opponents'

function Records({ rows, ranked = false }: { rows: Opponent[]; ranked?: boolean }) {
  return (
    <div className="mt-3 space-y-2">
      {rows.map((o, i) => (
        <details key={o.key} className="group rounded-xl bg-gray-50">
          <summary className="flex cursor-pointer list-none items-center gap-2 p-3 text-sm">
            {ranked && <span className="text-xs font-semibold text-gray-500">{i + 1}</span>}
            <div className="min-w-0 flex-1">
              <p className="break-all font-semibold text-gray-800">{o.team && '팀 · '}{o.name}</p>
              <p className="mt-1 text-xs text-gray-500">최근 {o.lastDate}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-bold text-violet-600">{o.winRate}%</p>
              <p className="mt-1 text-xs text-gray-600">{o.games.length}경기 · {o.wins}승 {o.losses}패</p>
            </div>
            <span aria-hidden className="text-gray-500 group-open:rotate-180">⌄</span>
          </summary>
          {o.games.map(g => (
            <Link href={'/' + g.tournamentId} key={g.id}
              className="block break-words border-t border-gray-200 p-3 text-xs text-gray-600 hover:bg-violet-50">
              <p>{g.date} · {g.tournament}</p>
              <p className="mt-1">{g.round} · <b className={g.result === 'win' ? 'text-violet-700' : 'text-red-600'}>
                {g.result === 'win' ? '승' : '패'}
              </b> {g.scores.map(s => s.us + '–' + s.them).join(' / ')}</p>
            </Link>
          ))}
        </details>
      ))}
    </div>
  )
}

export default function OpponentAnalysis({ data }: { data: Opponent[] }) {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const results = data.filter(o => o.name.toLowerCase().includes(term))
    .sort((a, b) => b.lastDate.localeCompare(a.lastDate))
  const ranks = rankings(data)
  const sections = [
    { title: '최다 대결 상대', hint: '대결 횟수가 많은 순', rows: ranks.frequent },
    { title: '나의 천적', hint: '2경기 이상 · 내 승률 50% 미만 · 최근 대결순', rows: ranks.nemesis },
    { title: '내가 강한 상대', hint: '2경기 이상 · 내 승률 50% 초과 · 최근 대결순', rows: ranks.strong },
    { title: '라이벌', hint: '3경기 이상 · 내 승률이 50%에 가까운 순', rows: ranks.rivals },
  ]
  if (!data.length) return <p className="py-6 text-center text-sm text-gray-500">선택한 조건에 상대 기록이 없어요.</p>
  return (
    <>
      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <input type="search" aria-label="상대 검색" placeholder="상대 이름 또는 팀명 검색"
          value={query} onChange={e => setQuery(e.target.value)}
          className="w-full rounded-xl border border-gray-200 px-3 py-2 focus:outline-violet-500" />
        <p className="mt-2 text-xs text-gray-500">선수 이름이 없는 경기는 팀명으로 집계해요. 상대를 누르면 경기별 전적이 보여요.</p>
        {term && <>
          <p role="status" className="mt-3 text-sm font-semibold">검색 결과 {results.length}건</p>
          <Records rows={results} />
        </>}
      </section>
      {!term && sections.map(({ title, hint, rows }) => (
        <section key={title} className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-semibold text-gray-800">{title} <span className="text-xs text-violet-600">TOP 5</span></h2>
          <p className="mt-1 text-xs text-gray-500">{hint}</p>
          {rows.length ? <Records rows={rows} ranked /> :
            <p className="mt-4 text-sm text-gray-500">아직 조건에 맞는 상대가 없어요.</p>}
        </section>
      ))}
    </>
  )
}
