import { computeStats } from './stats'
import type { Tournament } from '@/types'

export interface HistoryParams {
  year?: string
  event?: string
  scope?: string
  award?: string
}

// Separate immutable token keys for analysis and history, even for Total.
export const analysisPrefixes = {
  경기분석: 'stats-trend:',
  시즌분석: 'stats-season:',
  파트너분석: 'stats-partner-detail:',
} as const
export type SharedTab = keyof typeof analysisPrefixes

export function sharedAnalysis(value: string) {
  // Preserve the disclosure limits of links issued before tournament tooltips.
  for (const prefix of ['stats:', 'stats-partners:']) {
    if (value.startsWith(prefix)) return {
      tab: '경기분석' as const, filters: value.slice(prefix.length),
      includePartners: prefix === 'stats-partners:', includeDetails: false,
    }
  }
  for (const tab of Object.keys(analysisPrefixes) as SharedTab[]) {
    const prefix = analysisPrefixes[tab]
    if (value.startsWith(prefix)) {
      return { tab, filters: value.slice(prefix.length), includePartners: tab !== '시즌분석', includeDetails: tab === '경기분석' }
    }
  }
  return null
}

export const scopeOptions = ['전국', '지역', '미지정']

const awards = new Set(['1위', '2위', '3위', '우승', '준우승', '공동3위'])

export type HistoryItem = Pick<Tournament, 'id' | 'name' | 'date' | 'event' | 'scope' | 'placement' | 'category' | 'non_promotion'> & {
  venue?: Tournament['venue']
}

export function filterQuery({ year, event, scope, award }: {
  year: string; event: string; scope: string; award?: boolean
}) {
  const params = new URLSearchParams()
  if (year) params.set('year', year)
  if (event) params.set('event', event)
  if (scope) params.set('scope', scope)
  if (award) params.set('award', '1')
  return params
}

export function selectTournaments<T extends HistoryItem>(items: T[], params: HistoryParams) {
  const years = [...new Set(items.map(t => t.date.slice(0, 4)))].sort().reverse()
  const year = typeof params.year === 'string' && /^\d{4}$/.test(params.year) ? params.year : ''
  const event = params.event && ['혼복', '여복', '남복'].includes(params.event) ? params.event : ''
  const scope = params.scope && scopeOptions.includes(params.scope) ? params.scope : ''
  const selected = items.filter(t =>
    (!year || t.date.startsWith(year)) &&
    (!event || t.event === event) &&
    (!scope || (t.scope ?? '미지정') === scope)
  )
  const scopeLabel = scope === '미지정' ? '구분 미지정' : scope && scope + '대회'
  const label = [year && year + '년', event, scopeLabel].filter(Boolean).join(' · ') || '전체'
  return { selected, label, filters: { years, year, event, scope } }
}

export function history(items: HistoryItem[], params: HistoryParams) {
  const { selected, label, filters } = selectTournaments(items, params)
  const award = params.award === '1' || params.event === 'award'
  const stats = computeStats(selected.map(t => t.placement))
  const title = label + ' 수상 실적'

  // 수상 필터는 목록만 좁히고 출전 수는 유지한다.
  const visible = award ? selected.filter(t => awards.has(t.placement)) : selected
  return { visible, stats, title, filters: { ...filters, award } }
}
