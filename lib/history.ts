import type { Tournament } from '@/types'

export interface HistoryParams {
  year?: string
  event?: string
  scope?: string
  award?: string
}

export const scopeOptions = ['전국', '지역', '미지정']

const awards = new Set(['1위', '2위', '3위', '우승', '준우승', '공동3위'])

export function history(items: Tournament[], params: HistoryParams) {
  const years = [...new Set(items.map(t => t.date.slice(0, 4)))].sort().reverse()
  const year = params.year && years.includes(params.year) ? params.year : ''
  const event = params.event && ['혼복', '여복', '남복'].includes(params.event) ? params.event : ''
  const scope = params.scope && scopeOptions.includes(params.scope) ? params.scope : ''
  const award = params.award === '1' || params.event === 'award'
  const visible = items.filter(t =>
    (!year || t.date.startsWith(year)) &&
    (!event || t.event === event) &&
    (!scope || (t.scope ?? '미지정') === scope) &&
    (!award || awards.has(t.placement))
  )
  return { visible, filters: { years, year, event, scope, award } }
}
