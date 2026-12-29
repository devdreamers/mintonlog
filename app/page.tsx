// app/page.tsx
import { createClient } from '@/lib/supabase/server'
import HistoryView from '@/components/HistoryView'
import FAB from '@/components/FAB'
import type { Tournament } from '@/types'

import type { HistoryParams } from '@/lib/history'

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

  // Share token (non-blocking — null if table doesn't exist yet)
  const { data: { user } } = await supabase.auth.getUser()
  const { data: shareData } = await supabase
    .from('share_settings')
    .select('token')
    .eq('user_id', user?.id ?? '')
    .maybeSingle()
  const shareToken = shareData?.token ?? null

  return (
    <main>
      <HistoryView items={items} params={await searchParams} shareToken={shareToken} />
      <FAB />
    </main>
  )
}
