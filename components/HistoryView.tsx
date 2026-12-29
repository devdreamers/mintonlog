import StatsBar from '@/components/StatsBar'
import FilterChips from '@/components/FilterChips'
import TournamentCard from '@/components/TournamentCard'
import ShareButton from './ShareButton'
import { filterQuery, history, type HistoryItem, type HistoryParams } from '@/lib/history'

type Props = {
  items: HistoryItem[]
  params: HistoryParams
} & ({ sharedPath: string; shareToken?: never } | { sharedPath?: never; shareToken: string | null })

export default function HistoryView({ items, params, sharedPath, shareToken }: Props) {
  const { visible, filters, stats, title } = history(items, params)
  const query = filterQuery(filters).toString()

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
      <FilterChips {...filters} sharedPath={sharedPath} />
      <div className="flex items-center justify-between border-b border-divider bg-surface px-4 py-1">
        <span className="text-xs font-medium text-muted">{filters.award ? '수상 이력' : '대회 이력'} {visible.length}건</span>
        {sharedPath ? (
          <span className="py-1.5 text-xs text-accent">읽기 전용</span>
        ) : (
          <ShareButton key={query} initialToken={shareToken ?? null} query={query} />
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
              {items.map((t) => (
                <TournamentCard key={t.id} tournament={t} readOnly={!!sharedPath} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
