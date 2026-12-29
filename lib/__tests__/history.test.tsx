import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import FilterChips from '@/components/FilterChips'
import ScopeField from '@/components/ScopeField'
import { history } from '../history'
import { encodeImportPayload, decodeImportPayload } from '../import'
import type { Tournament } from '@/types'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
afterEach(cleanup)

const base: Tournament = {
  id: '1', name: '대회', date: '2025-10-12', event: '혼복', placement: '공동3위',
  category: '', created_at: '', partner: null, venue: null, screenshot_url: '', scope: null,
}
const items: Tournament[] = [
  base,
  { ...base, id: '2', scope: '지역', event: '여복', placement: '8강' },
  { ...base, id: '3', scope: '전국', event: '남복', date: '2024-01-01', placement: '우승' },
  { ...base, id: '4', event: '남단', date: '2024-01-01', placement: '예선' },
]

it('Total은 단식과 미지정 기록까지 모두 포함한다', () => {
  const { visible, filters } = history(items, {})
  expect(visible).toEqual(items)
  expect(filters.years).toEqual(['2025', '2024'])
})

it('수상, 연도, 종목을 함께 적용하고 기존 수상 링크도 지원한다', () => {
  expect(history(items, { event: 'award' }).visible).toEqual([base, items[2]])
  expect(history(items, { year: '2025', event: '혼복', award: '1' }).visible).toEqual([base])
  expect(history(items, { event: '여복', award: '1' }).visible).toEqual([])
})

it('드롭다운에서 조건을 추가하고 Total로 초기화한다', () => {
  render(<FilterChips years={['2025']} year="2025" event="" scope="지역" award />)
  expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual(['전체 연도', '2025', '전체 종목', '혼복', '여복', '남복', '전체 구분', '전국', '지역', '미지정'])
  fireEvent.change(screen.getByLabelText('종목'), { target: { value: '혼복' } })
  const params = new URL(push.mock.lastCall![0], 'http://localhost').searchParams
  expect(Object.fromEntries(params)).toEqual({ year: '2025', award: '1', event: '혼복', scope: '지역' })
  fireEvent.click(screen.getByText('Total'))
  expect(push).toHaveBeenLastCalledWith('/', { scroll: false })
})

it('전국에서 지역으로 변경하고 다시 미지정으로 저장할 수 있다', () => {
  const change = vi.fn()
  const { container } = render(<form><ScopeField initial="전국" onChange={change} /></form>)
  expect(screen.getByLabelText('전국')).toBeChecked()
  fireEvent.click(screen.getByLabelText('지역'))
  expect(new FormData(container.querySelector('form')!).get('scope')).toBe('지역')
  fireEvent.click(screen.getByLabelText('미지정'))
  expect(change).toHaveBeenLastCalledWith(null)
})

it('기존 공유 링크와 대회 구분이 있는 링크를 모두 읽는다', () => {
  const old = { n: '대회', d: base.date, e: '혼복', c: '', p: '우승', v: '', m: [] }
  for (const payload of [old, { ...old, scope: '전국' as const }]) {
    expect(decodeImportPayload(encodeImportPayload(payload))).toEqual(payload)
  }
})

it('전국, 지역, 미지정 이력을 구분하고 다른 조건과 조합한다', () => {
  expect(history(items, { scope: '전국' }).visible).toEqual([items[2]])
  expect(history(items, { scope: '지역' }).visible).toEqual([items[1]])
  expect(history(items, { scope: '미지정' }).visible).toEqual([base, items[3]])
  expect(history(items, { scope: '지역', award: '1' }).visible).toEqual([])
  expect(history(items, { scope: '전국', year: '2024', event: '남복', award: '1' }).visible).toEqual([items[2]])
})

it('구분만 해제하면 나머지 조건을 유지한다', () => {
  render(<FilterChips {...history(items, { scope: '전국', year: '2024' }).filters} />)
  fireEvent.change(screen.getByLabelText('구분'), { target: { value: '' } })
  expect(push).toHaveBeenLastCalledWith('/?year=2024', { scroll: false })
})

it('수상만 선택하면 전체 출전 수와 제목은 유지하고 입상 목록만 표시한다', () => {
  const { stats, title, visible } = history(items, { award: '1' })
  expect(title).toBe('전체 수상 실적')
  expect(stats).toEqual({ gold: 1, silver: 0, bronze: 1, total: 4 })
  expect(visible).toEqual([base, items[2]])
})

it('연도와 종목, 구분에 맞게 제목과 실적을 함께 변경한다', () => {
  const year = history(items, { year: '2025' })
  expect(year.title).toBe('2025년 수상 실적')
  expect(year.stats).toEqual({ gold: 0, silver: 0, bronze: 1, total: 2 })
  const params = { year: '2025', event: '여복', scope: '지역', award: '1' }
  const result = history(items, params)
  expect(result.title).toBe('2025년 · 여복 · 지역대회 수상 실적')
  expect(result.stats).toEqual({ gold: 0, silver: 0, bronze: 0, total: 1 })
  expect(result.visible).toEqual([])
  expect(history(items, { ...params, scope: '전국' }).stats.total).toBe(0)
})
