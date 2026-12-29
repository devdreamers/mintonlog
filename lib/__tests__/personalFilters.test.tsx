import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import PersonalStats from '@/app/stats/PersonalStats'
import PersonalHistory from '@/components/PersonalHistory'
import { allRows } from '@/lib/allRows'

const push = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}))
afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  vi.clearAllMocks()
})

const tournaments = ['2025', '2026'].map(year => ({
  id: year, date: year + '-01-01', name: '대회' + year, event: '혼복', scope: null,
  placement: '우승', category: '', venue: null, partner: null,
}))

it('개인 이력은 서버 이동 없이 필터와 분석 링크를 갱신한다', () => {
  const view = render(<PersonalHistory items={tournaments} />)
  fireEvent.change(screen.getByLabelText('연도'), { target: { value: '2026' } })
  expect(push).not.toHaveBeenCalled()
  expect(location.search).toBe('?year=2026')
  view.rerender(<PersonalHistory items={tournaments} />)
  expect(screen.queryByText('대회2025')).toBeNull()
  expect(screen.getByText('분석')).toHaveAttribute('href', '/stats?year=2026')
})

it('분석 필터는 선택한 대회의 경기만 집계하고 Total로 복귀한다', () => {
  const matches = tournaments.map(t => ({
    tournament_id: t.id, id: t.id, result: 'win' as const, round: '결승',
    opponent1: null, opponent2: null, opponent_team: null, scores: [],
  }))
  history.replaceState(null, '', '/stats?year=2025')
  const renderStats = () => <PersonalStats tournaments={tournaments} matches={matches} />
  const view = render(renderStats())
  expect(screen.getByText('1경기')).toBeInTheDocument()
  fireEvent.click(screen.getByText('Total'))
  expect(push).not.toHaveBeenCalled()
  view.rerender(renderStats())
  expect(screen.getByText('2경기')).toBeInTheDocument()
  expect(screen.getByText('연도별 경기력 추이')).toBeInTheDocument()
})

it('1000행 이후의 기록도 빠짐없이 조회한다', async () => {
  const data = Array.from({ length: 1001 }, (_, i) => i)
  const rows = await allRows(async (from, to) => ({ data: data.slice(from, to + 1), error: null }))
  expect(rows).toEqual(data)
})
