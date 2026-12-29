import { podiumStats } from '../stats'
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

it('천적은 승률보다 최근 대결일이 우선이며 1경기와 동률은 제외한다', () => {
  const data = opponents([june, july], [
    ...games('가', 'a', 'LLLL'), ...games('나', 'b', 'WLL'),
    ...games('다', 'a', 'WWW'), ...games('라', 'b', 'LWW'),
    ...games('마', 'b', 'L'), ...games('바', 'b', 'WLWL'), ...games('사', 'a', 'WL'),
  ])
  const ranks = rankings(data)
  expect(ranks.nemesis.map(o => o.name)).toEqual(['나', '가'])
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
  expect(data.map(o => [o.team, o.name, o.games.length])).toEqual([[false, '가', 1], [true, '클럽', 1], [true, '가', 1]])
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

it('상·하반기를 연도별로 합산하고 최신 대회부터 상세 링크를 보여준다', () => {
  const entries = [
    { ...june, id: 'c', date: '2025-12-31', wins: 0, losses: 1 },
    { ...june, wins: 2, losses: 1 },
    { ...july, wins: 1, losses: 0 },
  ]
  const { container } = render(<SeasonAnalysis entries={entries} />)
  expect(screen.queryByRole('combobox')).toBeNull()
  const cards = container.querySelectorAll('summary')
  expect(cards).toHaveLength(2)
  expect(cards[0]).toHaveTextContent('2026년')
  expect(cards[0]).toHaveTextContent('대회 2회 · 4경기 · 3승 1패')
  expect(cards[0]).toHaveTextContent('75%')
  expect(cards[1]).toHaveTextContent('2025년')
  fireEvent.click(cards[0])
  expect(cards[0].parentElement).toHaveAttribute('open')
  expect(Array.from(cards[0].parentElement!.querySelectorAll('a'), a => a.getAttribute('href'))).toEqual(['/b', '/a'])
})

it('분석 필터는 수상 여부를 무시하고 분석 화면에서 초기화된다', () => {
  const { filters, selected } = selectTournaments([june, july], { year: '2026', scope: '지역', event: '혼복', award: '1' })
  expect(selected).toEqual([june])
  render(<FilterChips {...filters} />)
  expect(screen.queryByText('수상')).toBeNull()
  fireEvent.click(screen.getByText('Total'))
  expect(push).toHaveBeenCalledWith('/stats', { scroll: false })
})

it('상대분석은 최다 대결 상대와 나의 천적 두 카드만 보여준다', () => {
  const data = opponents([june], games('김민', 'a', 'LL'))
  render(<OpponentAnalysis data={data} />)
  expect(screen.getAllByRole('heading').map(h => h.textContent)).toEqual([
    '최다 대결 상대 TOP 5', '나의 천적 TOP 5',
  ])
})

it('입상률은 선택한 대회 중 공동 3위까지의 비율로 계산한다', () => {
  const entries = [june, { ...july, placement: '8강' }, { ...june, placement: '공동3위' }]
  const { selected } = selectTournaments(entries, { year: '2026', event: '혼복', scope: '지역' })
  expect(podiumStats(selected.map(t => t.placement))).toEqual({ total: 2, podiumCount: 2, podiumRate: 100 })
  expect(podiumStats(entries.map(t => t.placement)).podiumRate).toBe(67)
  expect(podiumStats(['1위', '우승', '2위', '준우승', '3위', '공동3위', '4강', '예선']).podiumRate).toBe(75)
  expect(podiumStats(['8강']).podiumRate).toBe(0)
  expect(podiumStats([]).podiumRate).toBeNull()
})

it('팀명 검색은 복식 경기를 한 번만 세고 선수명이 없는 경기까지 합산한다', () => {
  const data = opponents([june, july], [
    { ...games('김민', 'b', 'W')[0], opponent2: '이현수', opponent_team: ' Ace클럽 ' },
    { ...games('팀', 'a', 'L')[0], opponent1: null, opponent_team: 'Ace클럽' },
    { ...games('김민', 'a', 'L')[0], opponent_team: '다른팀' },
  ])
  const teams = rankings(data).frequent.filter(o => o.team)
  expect(teams).toMatchObject([{ name: 'Ace클럽', wins: 0, losses: 1, lastDate: june.date }])
  render(<OpponentAnalysis data={data} />)
  const search = screen.getByRole('searchbox')
  fireEvent.change(search, { target: { value: ' cE클 ' } })
  expect(screen.getByRole('status')).toHaveTextContent('1건')
  expect(screen.getByText('2경기 · 1승 1패')).toBeVisible()
  fireEvent.click(screen.getByText('팀 · Ace클럽'))
  expect(screen.getByText('김민 · 이현수')).toBeVisible()
  expect(screen.getAllByRole('link').map(a => a.getAttribute('href'))).toEqual(['/b', '/a'])
  fireEvent.change(search, { target: { value: '현' } })
  expect(screen.getByText('1경기 · 1승 0패')).toBeVisible()
})
