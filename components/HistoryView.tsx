import { PendingLink } from './RouteLoading'
import RecordLink from '@/components/RecordLink'
import StatsBar from '@/components/StatsBar'
import FilterChips from '@/components/FilterChips'
import TournamentCard from '@/components/TournamentCard'
import SharedTournament, { type SharedMatch } from './SharedTournament'
import SaveScreenButton from './SaveScreenButton'
import ShareButton from './ShareButton'
import { filterQuery, history, type HistoryItem, type HistoryParams } from '@/lib/history'

type Props = {
  items: HistoryItem[]
  params: HistoryParams
  localFilters?: boolean
  shared?: { path: string; locked: boolean; matches: SharedMatch[] }
}

export default function HistoryView({ items, params, localFilters, shared }: Props) {
  const { visible, filters, stats, title } = history(items, params)
  const byTournament = new Map<string, SharedMatch[]>()
  for (const match of shared?.matches ?? []) {
    const rows = byTournament.get(match.tournament_id) ?? []
    rows.push(match)
    byTournament.set(match.tournament_id, rows)
  }
  const query = filterQuery(filters).toString()

  const statsQuery = filterQuery({ ...filters, award: false }).toString()

  // Group by year
  const byYear: Record<string, HistoryItem[]> = {}
  for (const t of visible) {
    const y = t.date.slice(0, 4)
    if (!byYear[y]) byYear[y] = []
    byYear[y].push(t)
  }

  return (
    <>
      <StatsBar stats={stats} title={title} />
      {shared?.locked ? (
        <div className="bg-surface px-4 pt-3 text-sm font-semibold text-accent">
          {[filters.year && filters.year + '년', filters.event, filters.scope, filters.award && '수상'].filter(Boolean).join(' · ')}
          <span className="ml-2 text-xs font-normal text-muted">공유 조건 고정</span>
        </div>
      ) : <FilterChips {...filters} localFilters={localFilters} sharedPath={shared?.path} />}
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between border-b border-divider bg-surface px-4 py-1">
        <span className="text-xs font-medium text-muted">{filters.award ? '수상 이력' : '대회 이력'} {visible.length}건</span>
        {shared ? (
          <span className="py-1.5 text-xs text-accent">읽기 전용</span>
        ) : (
          <div className="ml-auto flex max-w-full items-start justify-end gap-1">
            <RecordLink
              prefetch={false}
              href={statsQuery ? '/stats?' + statsQuery : '/stats'}
              className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-accent transition-colors hover:bg-accent-panel"
            >
              <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                <path d="M4 3v17h17M9 15v-4m5 4V5m5 10V8" />
              </svg>
              <PendingLink target="stats" />
              분석
            </RecordLink>
            <ShareButton key={query} query={query} />
            <SaveScreenButton key={'save-' + query} />
          </div>
        )}
      </div>
      <div className="px-5 pb-24 pt-3">
        {Object.keys(byYear).length === 0 && (
          <p className="py-12 text-center text-sm text-caption">
            {items.length ? '조건에 맞는 대회가 없어요' : '아직 등록된 대회가 없어요'}
          </p>
        )}
        {Object.entries(byYear).sort(([a], [b]) => Number(b) - Number(a)).map(([yr, items]) => (
          <div key={yr}>
            <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wider text-caption">
              {yr}년
            </p>
            <div className="flex flex-col gap-2.5">
              {items.map(t => shared ? (
                <SharedTournament key={t.id} tournament={t} matches={byTournament.get(t.id) ?? []} />
              ) : (
                <TournamentCard key={t.id} tournament={t} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
