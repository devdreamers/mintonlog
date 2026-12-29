import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import HistoryView from '@/components/HistoryView'
import type { HistoryItem } from '@/lib/history'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const entry: HistoryItem = {
  id: 'one', name: '서울 대회', date: '2026-02-01', scope: '전국', event: '여복',
  placement: '공동3위', category: '30D', venue: '비공개 체육관',
}
const items = [
  entry,
  { ...entry, id: 'two', name: '부산 대회', placement: '8강' },
  { ...entry, id: 'three', name: '인천 대회', scope: '지역' as const },
]

it('메인에서 복사한 링크가 같은 조건과 이력을 읽기 전용으로 연다', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const params = { year: '2026', event: '여복', scope: '전국', award: '1' }
  const { rerender } = render(<HistoryView items={items} params={params} shareToken="abc" />)
  fireEvent.click(screen.getByText('공유'))
  await waitFor(() => expect(writeText).toHaveBeenCalledOnce())
  const url = new URL(writeText.mock.calls[0][0])
  expect(url.pathname).toBe('/s/abc')
  const query = Object.fromEntries(url.searchParams)
  expect(query).toEqual(params)
  rerender(<HistoryView items={items} params={query} sharedPath={url.pathname} />)
  expect(screen.getByText('2026년 · 여복 · 전국대회 수상 실적')).toBeInTheDocument()
  expect(screen.getByText('수상 이력 1건')).toBeInTheDocument()
  expect(screen.getByText('서울 대회')).toBeInTheDocument()
  expect(screen.queryByText(/체육관|부산 대회|인천 대회|공유/)).toBeNull()
  expect(screen.queryByRole('link')).toBeNull()
  fireEvent.click(screen.getByText('수상'))
  expect(push.mock.lastCall![0]).toMatch(/^\/s\/abc\?year=2026/)
  fireEvent.click(screen.getByText('Total'))
  expect(push).toHaveBeenLastCalledWith('/s/abc', { scroll: false })
})

it('필터가 없는 기존 링크는 전체 이력을 보여준다', () => {
  render(<HistoryView items={items} params={{}} sharedPath="/s/abc" />)
  expect(screen.getByText('전체 수상 실적')).toBeInTheDocument()
  expect(screen.getByText('대회 이력 3건')).toBeInTheDocument()
})
