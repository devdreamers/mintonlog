import RecordLink from '@/components/RecordLink'
import type { Tournament } from '@/types'

export type SeasonEntry = Pick<Tournament, 'id' | 'name' | 'date' | 'event' | 'scope' | 'placement'> & {
  category?: string
  wins: number
  losses: number
}

export default function SeasonAnalysis({ entries, readOnly }: { entries: SeasonEntry[]; readOnly?: boolean }) {
  const seasons = new Map<string, SeasonEntry[]>()
  for (const t of [...entries].sort((a, b) => b.date.localeCompare(a.date))) {
    const key = t.date.slice(0, 4) + '년'
    if (!seasons.has(key)) seasons.set(key, [])
    seasons.get(key)!.push(t)
  }
  return (
    <section className="rounded-2xl bg-surface p-4 shadow-sm">
      <h2 className="mb-4 font-semibold text-strong">연도별 출전 현황</h2>
      {!seasons.size && <p className="py-6 text-center text-sm text-muted">선택한 조건에 맞는 대회가 없어요.</p>}
      {Array.from(seasons, ([season, rows]) => {
        const wins = rows.reduce((sum, t) => sum + t.wins, 0)
        const losses = rows.reduce((sum, t) => sum + t.losses, 0)
        const rate = wins + losses ? Math.round(wins * 100 / (wins + losses)) : null
        return (
          <details key={season} className="group mb-2 rounded-xl bg-inset last:mb-0">
            <summary className="cursor-pointer list-none p-3">
              <div className="flex items-center justify-between text-sm font-semibold">
                {season}
                <span className="text-accent">{rate === null ? '경기 미기록' : rate + '%'}
                  <span aria-hidden className="ml-2 inline-block group-open:rotate-180">⌄</span>
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">대회 {rows.length}회 · {wins + losses}경기 · {wins}승 {losses}패</p>
              {rate !== null && <div className="mt-2 h-1.5 rounded-full bg-track">
                <div className="h-full rounded-full bg-violet-500" style={{ width: rate + '%' }} />
              </div>}
            </summary>
            {rows.map(t => (
              <TournamentRow key={t.id} t={t} readOnly={readOnly} />
            ))}
          </details>
        )
      })}
    </section>
  )
}

function placementColor(placement: string) {
  switch (placement.replace(/\s/g, '')) {
    case '1위':
    case '우승':
      return 'text-yellow-700 dark:text-yellow-300'
    case '2위':
    case '준우승':
      return 'text-slate-600 dark:text-slate-300'
    case '3위':
    case '공동3위':
      return 'text-orange-800 dark:text-orange-300'
    case '예선탈락':
    case '예탈':
      return 'text-rose-700 dark:text-rose-300'
    default:
      return placement ? 'text-accent-strong' : 'text-muted'
  }
}

export function TournamentRow({ t, readOnly }: { t: SeasonEntry; readOnly?: boolean }) {
  const style = 'block break-words border-t border-line p-3'
  const content = (
    <>
      <p className="text-xs text-muted">{t.date} · {t.event} · {t.scope ?? '미지정'}{t.category && ' · ' + t.category}</p>
      <p className="my-1 text-sm font-semibold text-strong">{t.name}</p>
      <p className="text-xs text-secondary">
        <span className={placementColor(t.placement || '')}>{t.placement || '성적 미입력'}</span>
        {' · '}{t.wins + t.losses ? t.wins + '승 ' + t.losses + '패' : '경기 미기록'}
      </p>
    </>
  )
  return readOnly ? <div className={style}>{content}</div> : (
    <RecordLink prefetch={false} href={'/' + t.id} className={style + ' hover:bg-accent-panel'}>{content}</RecordLink>
  )
}
