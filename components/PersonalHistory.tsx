'use client'

import { useSearchParams } from 'next/navigation'
import type { HistoryItem } from '@/lib/history'
import HistoryView from './HistoryView'

export default function PersonalHistory({ items }: { items: HistoryItem[] }) {
  const params = useSearchParams()
  return <HistoryView items={items} params={Object.fromEntries(params)} localFilters />
}
