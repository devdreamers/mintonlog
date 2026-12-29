import { notFound } from 'next/navigation'
import { createServiceClient } from '@/lib/supabase/server'
import HistoryView from '@/components/HistoryView'
import type { HistoryItem, HistoryParams } from '@/lib/history'

export default async function SharedPage({
  params, searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<HistoryParams>
}) {
  const { token } = await params
  const supabase = createServiceClient()
  const { data: settings } = await supabase
    .from('share_settings')
    .select('user_id')
    .eq('token', token)
    .single()
  if (!settings?.user_id) notFound()

  // Only retrieve public summary fields for the owner of this link.
  const items: HistoryItem[] = []
  const pageSize = 1000
  while (true) {
    const { data, error } = await supabase.from('tournaments')
      .select('id, name, date, event, scope, category, placement')
      .eq('user_id', settings.user_id)
      .order('date', { ascending: false })
      .order('id')
      .range(items.length, items.length + pageSize - 1)
    if (error) throw error
    items.push(...data)
    if (data.length < pageSize) break
  }

  return (
    <main>
      <HistoryView items={items} params={await searchParams} sharedPath={'/s/' + encodeURIComponent(token)} />
    </main>
  )
}
