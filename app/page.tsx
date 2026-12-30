import { createClient } from '@/lib/supabase/server'
import { allRows } from '@/lib/allRows'
import type { HistoryItem } from '@/lib/history'
import PersonalHistory from '@/components/PersonalHistory'
import FAB from '@/components/FAB'

export default async function HomePage() {
  const supabase = await createClient()
  const items = await allRows<HistoryItem>((from, to) => supabase.from('tournaments')
    .select('id,name,date,event,scope,category,placement,venue,non_promotion')
    .order('date', { ascending: false }).order('id').range(from, to))

  return (
    <main>
      <PersonalHistory items={items} />
      <FAB />
    </main>
  )
}
