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

it('연도 선택 시 최근 6개 대회부터 고정 눈금으로 화살표와 스크롤로 이동하고 필터 변경 시 초기화한다', () => {
  const rows = Array.from({ length: 7 }, (_, i) => ({
    ...tournaments[0], date: '2025-01-0' + (i + 1), id: String(i),
  }))
  const matches = rows.map(t => ({
    tournament_id: t.id, id: t.id, result: t.id === '6' ? 'loss' as const : 'win' as const, round: '결승',
    opponent1: null, opponent2: null, opponent_team: null, scores: [{ game: 1, us: 25, them: t.id === '6' ? 13 : 21 }],
  }))
  const stats = () => <PersonalStats tournaments={rows} matches={matches} />
  const view = render(stats())
  expect(screen.queryByLabelText('이전 대회 보기')).toBeNull()
  history.replaceState(null, '', '/stats?year=2025')
  view.rerender(stats())
  expect(screen.getByText('최근 6개 대회')).toBeVisible()
  expect(screen.queryByText('01/01')).toBeNull()
  const chart = screen.getByRole('img', { name: /대회별 평균 득점차/ })
  const ticks = () => Array.from(chart.querySelectorAll(':scope > g > text'), el => el.textContent)
  expect(ticks()).toEqual(['4', '0', '-4', '-8', '-12'])
  const track = screen.getByLabelText(/2025-01-01 .* 대회 정보/).parentElement!
  Object.defineProperties(track, { clientWidth: { value: 300 }, scrollWidth: { value: 350 } })
  fireEvent.click(screen.getByLabelText('이전 대회 보기'))
  expect(screen.getByText('전체 7개 중 1–6번째')).toBeVisible()
  expect(screen.getByText('01/01')).toBeInTheDocument()
  expect(screen.getByText('01/06')).toBeInTheDocument()
  expect(screen.queryByText('01/07')).toBeNull()
  expect(ticks()).toEqual(['4', '0', '-4', '-8', '-12'])
  expect(screen.getByLabelText('이전 대회 보기')).toBeDisabled()
  fireEvent.click(screen.getByLabelText(/2025-01-01 .* 대회 정보/))
  expect(screen.getByRole('tooltip')).toHaveTextContent('2025-01-01')
  fireEvent.scroll(track, { target: { scrollLeft: 25 } })
  expect(screen.queryByRole('tooltip')).toBeNull()
  expect(chart.querySelectorAll('rect')).toHaveLength(7)
  fireEvent.scroll(track, { target: { scrollLeft: 50 } })
  expect(chart.querySelectorAll('rect')).toHaveLength(6)
  expect(screen.getByText('01/07')).toBeInTheDocument()
  fireEvent.click(screen.getByLabelText('이전 대회 보기'))
  fireEvent.change(screen.getByLabelText('종목'), { target: { value: '혼복' } })
  view.rerender(stats())
  expect(screen.getByLabelText('다음 대회 보기')).toBeDisabled()
  expect(screen.getByText('01/07')).toBeInTheDocument()
})

it('상대 순위는 필터를 따르고 이름·팀명 검색은 필터 결과가 비어도 전체 경기를 조회한다', () => {
  const rows = [
    { ...tournaments[0], scope: '지역' as const },
    { ...tournaments[1], event: '여복', scope: '전국' as const },
  ]
  const matches = rows.map((t, i) => ({
    id: t.id, tournament_id: t.id, result: 'loss' as const, round: '결승', scores: [],
    opponent1: '김민지', opponent2: null, opponent_team: i ? '여름클럽' : '봄클럽',
  }))
  const stats = () => <PersonalStats tournaments={rows} matches={matches} />
  history.replaceState(null, '', '/stats?year=2026&event=여복&scope=전국')
  const view = render(stats())
  fireEvent.click(screen.getByRole('button', { name: '상대분석' }))
  expect(screen.getByText('1경기 · 0승 1패')).toBeVisible()
  const search = screen.getByRole('searchbox')
  fireEvent.change(search, { target: { value: '민지' } })
  expect(screen.getByText('2경기 · 0승 2패')).toBeVisible()
  fireEvent.click(screen.getByText('김민지'))
  expect(screen.getAllByRole('link').map(a => a.getAttribute('href'))).toEqual(['/2026', '/2025'])
  fireEvent.change(search, { target: { value: '' } })
  expect(screen.getByText('1경기 · 0승 1패')).toBeVisible()
  history.replaceState(null, '', '/stats?year=2026&event=혼복&scope=전국')
  view.rerender(stats())
  expect(screen.queryByText('김민지')).toBeNull()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '봄' } })
  expect(screen.getByText('팀 · 봄클럽')).toBeVisible()
  expect(screen.getByText('최근 2025-01-01')).toBeVisible()
})
