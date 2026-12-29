import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { Tournament, Match } from '@/types'
import { opponents, rankings } from '../opponents'
import { selectTournaments } from '../history'
import OpponentAnalysis from '@/app/stats/OpponentAnalysis'
import SeasonAnalysis from '@/app/stats/SeasonAnalysis'
import FilterChips from '@/components/FilterChips'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
afterEach(cleanup)

const june: Tournament = {
  id: 'a', name: '봄 대회', date: '2026-06-30', event: '혼복', placement: '우승',
  category: '', created_at: '', partner: null, venue: null, screenshot_url: '', scope: '지역',
}
const july: Tournament = { ...june, id: 'b', date: '2026-07-01', name: '여름 대회', scope: '전국' }

function games(name: string, id: string, outcomes: string): Match[] {
  return [...outcomes].map((value, i) => ({
    id: name + id + i, tournament_id: id, round: '예선', created_at: '',
    result: value === 'W' ? 'win' : 'loss', scores: [], opponent_team: null,
    opponent1: name, opponent2: null,
  }))
}

it('천적과 강한 상대는 승률보다 최근 대결일이 우선이며 1경기와 동률은 제외한다', () => {
  const data = opponents([june, july], [
    ...games('가', 'a', 'LLLL'), ...games('나', 'b', 'WLL'),
    ...games('다', 'a', 'WWW'), ...games('라', 'b', 'LWW'),
    ...games('마', 'b', 'L'), ...games('바', 'b', 'WLWL'), ...games('사', 'a', 'WL'),
  ])
  const ranks = rankings(data)
  expect(ranks.nemesis.map(o => o.name)).toEqual(['나', '가'])
  expect(ranks.strong.map(o => o.name)).toEqual(['라', '다'])
  expect(ranks.rivals[0].name).toBe('바')
  expect(ranks.rivals.every(o => o.games.length >= 3)).toBe(true)
  expect(ranks.frequent).toHaveLength(5)
  expect(ranks.frequent[0].name).toBe('바')
})

it('선수 중복을 제거하고 팀명만 있는 경기와 동명의 선수를 구별한다', () => {
  const [m] = games('가', 'a', 'W')
  const data = opponents([june], [
    { ...m, opponent2: ' 가 ', opponent_team: '클럽' },
    { ...m, opponent1: null, opponent_team: '가', id: 'team' },
    ...games('제외', 'b', 'W'),
  ])
  expect(data.map(o => [o.team, o.name, o.games.length])).toEqual([[false, '가', 1], [true, '가', 1]])
})

it('TOP 5 밖의 상대도 검색하여 최근 경기부터 확인할 수 있다', () => {
  const data = opponents([june, july], [
    ...['가','나','다','라','마'].flatMap(name => games(name, 'a', 'WWW')),
    ...games('김민', 'a', 'L'), ...games('김민', 'b', 'W'),
  ])
  render(<OpponentAnalysis data={data} />)
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '김' } })
  expect(screen.getByRole('status')).toHaveTextContent('1건')
  fireEvent.click(screen.getByText('김민'))
  expect(screen.getAllByRole('link').map(a => a.getAttribute('href'))).toEqual(['/b', '/a'])
})

it('6월과 7월을 구분하고 반기를 선택해 상세 대회 링크를 연다', () => {
  render(<SeasonAnalysis entries={[june, july].map(t => ({ ...t, wins: 2, losses: 1 }))} />)
  expect(screen.getByText('2026년 상반기')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('반기'), { target: { value: '하반기' } })
  expect(screen.queryByText('2026년 상반기')).toBeNull()
  fireEvent.click(screen.getByText('2026년 하반기'))
  expect(screen.getByRole('link')).toHaveAttribute('href', '/b')
  expect(screen.getByRole('link')).toHaveTextContent('여름 대회')
})

it('분석 필터는 수상 여부를 무시하고 분석 화면에서 초기화된다', () => {
  const { filters, selected } = selectTournaments([june, july], { year: '2026', scope: '지역', event: '혼복', award: '1' })
  expect(selected).toEqual([june])
  render(<FilterChips {...filters} />)
  expect(screen.queryByText('수상')).toBeNull()
  fireEvent.click(screen.getByText('Total'))
  expect(push).toHaveBeenCalledWith('/stats', { scroll: false })
})
