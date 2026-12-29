import { expect, it } from 'vitest'
import { matchAnalysis, type Score } from '../matchAnalysis'

const entries = Array.from({ length: 8 }, (_, i) => ({
  id: String(i), date: '2026-01-0' + (i + 1), name: '대회', event: '여복',
  category: '30D', placement: '8강', scope: null,
}))

function match(id: number, diff: number): Score {
  return {
    tournament_id: String(id), result: diff > 0 ? 'win' : 'loss',
    scores: [{ game: 1, us: 25 + Math.min(0, diff), them: 25 - Math.max(0, diff) }],
  }
}

it('최근 점수가 있는 6개 대회와 전체 경기 평균의 범위를 구분한다', () => {
  const games = [10, -2, 3, 4, -5, 1, 2].map((diff, i) => match(i, diff))
  games.push(match(6, -4))
  const { chartData, avgScoreDiff } = matchAnalysis(entries, games).analysis
  expect(chartData.map(p => p.value)).toEqual([-2, 3, 4, -5, 1, -1])
  expect(chartData[5].label).toBe('01/07')
  expect(avgScoreDiff).toBe(1.1)
})

it('3점 차는 접전에 포함하고 4점 차는 제외한다', () => {
  const games = [3, -3, 1, 2, -4, 4].map(d => match(0, d))
  const { closeMatches, chartData } = matchAnalysis(entries, games).analysis
  expect(closeMatches).toEqual({ wins: 3, losses: 1, rate: 75 })
  expect(chartData[0].value).toBe(0.5)
})

it('점수 누락과 0대0은 득점차와 접전 통계에서 제외한다', () => {
  const { analysis } = matchAnalysis(entries, [
    { ...match(0, 1), scores: [] },
    { ...match(1, 1), scores: [{ game: 1, us: 0, them: 0 }] },
  ])
  expect(analysis.avgScoreDiff).toBeNull()
  expect(analysis.chartData).toEqual([])
  expect(analysis.closeMatches.rate).toBeNull()
  expect(analysis.summary.totalMatches).toBe(2)
})

it('12/12 두 단판을 모두 지면 입력 순서가 달라도 평균 -12점, 승률 0%다', () => {
  const day = { ...entries[0], date: '2026-12-12' }
  const { analysis } = matchAnalysis([day], [
    { ...match(0, 10), result: 'loss' }, match(0, -14),
  ])
  expect(analysis.chartData[0]).toMatchObject({
    label: '12/12', value: -12, winRate: 0, details: { wins: 0, losses: 2 },
  })
  expect(analysis.avgScoreDiff).toBe(-12)
})

it('승리한 단판은 점수 좌우가 바뀌어도 양수이고 승률은 점수 없는 경기까지 센다', () => {
  const { analysis } = matchAnalysis(entries, [
    { ...match(0, -3), result: 'win' }, { ...match(0, -2), scores: [] },
  ])
  expect(analysis.chartData[0]).toMatchObject({ value: 3, winRate: 50 })
  expect(analysis.closeMatches.rate).toBe(100)
})

it('연도별 추이는 모든 연도를 유지하고 경기 수로 집계하며 대회 상세를 생략한다', () => {
  const rows = entries.map((t, i) => ({ ...t, date: Math.min(2025, 2019 + i) + '-01-01' }))
  const games = rows.map((_, i) => match(i, 6))
  games.push(match(7, -3), { ...match(7, -5), scores: [] })
  const { chartData } = matchAnalysis(rows, games, { yearly: true }).analysis
  expect(chartData.map(p => p.label)).toEqual(['2019', '2020', '2021', '2022', '2023', '2024', '2025'])
  expect(chartData[6]).toEqual({ label: '2025', value: 3, winRate: 50, details: null })
})
