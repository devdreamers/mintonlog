// app/page.tsx
import { createClient } from '@/lib/supabase/server'
import { computeStats } from '@/lib/stats'
import StatsBar from '@/components/StatsBar'
import FilterChips from '@/components/FilterChips'
import TournamentCard from '@/components/TournamentCard'
import FAB from '@/components/FAB'
import ShareButton from '@/components/ShareButton'
import type { Tournament } from '@/types'

import { history, type HistoryParams } from '@/lib/history'

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<HistoryParams>
}) {
  const supabase = await createClient()
  const items: Tournament[] = []
  // Supabase limits the number of rows returned in a single request.
  const pageSize = 1000
  while (true) {
    const { data, error } = await supabase.from('tournaments')
      .select('*')
      .order('date', { ascending: false })
      .order('id')
      .range(items.length, items.length + pageSize - 1)
    if (error) throw error
    items.push(...data)
    if (data.length < pageSize) break
  }
  const stats = computeStats(items.map(t => t.placement))
  const { visible, filters } = history(items, await searchParams)

  // Share token (non-blocking — null if table doesn't exist yet)
  const { data: { user } } = await supabase.auth.getUser()
  const { data: shareData } = await supabase
    .from('share_settings')
    .select('token')
    .eq('user_id', user?.id ?? '')
    .maybeSingle()
  const shareToken = shareData?.token ?? null

  // Group by year
  const byYear: Record<string, Tournament[]> = {}
  for (const t of visible) {
    const y = t.date.slice(0, 4)
    if (!byYear[y]) byYear[y] = []
    byYear[y].push(t)
  }

  return (
    <main>
      <StatsBar stats={stats} />
      <FilterChips {...filters} />
      <div className="flex items-center justify-between border-b border-gray-100 bg-white px-4 py-1">
        <span className="text-xs font-medium text-gray-500">대회 이력 {visible.length}건</span>
        <ShareButton initialToken={shareToken} />
      </div>
      <div className="px-5 pb-24 pt-3">
        {Object.keys(byYear).length === 0 && (
          <p className="py-12 text-center text-sm text-gray-400">
            {items.length ? '조건에 맞는 대회가 없어요' : '아직 등록된 대회가 없어요'}
          </p>
        )}
        {Object.entries(byYear).sort(([a], [b]) => Number(b) - Number(a)).map(([yr, items]) => (
          <div key={yr}>
            <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wider text-gray-400">
              {yr}년
            </p>
            <div className="flex flex-col gap-2.5">
              {items.map((t) => (
                <TournamentCard key={t.id} tournament={t} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <FAB />
    </main>
  )
}
