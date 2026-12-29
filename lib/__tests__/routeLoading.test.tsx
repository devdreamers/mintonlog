import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PendingPage, RouteLoading } from '@/components/RouteLoading'

vi.mock('next/navigation', () => ({ usePathname: () => '/stats' }))

function page(pending: boolean) {
  return <RouteLoading>{pending && <PendingPage />}</RouteLoading>
}

function advance(ms: number) {
  act(() => vi.advanceTimersByTime(ms))
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('300ms 전에 완료하면 표시하지 않는다', () => {
  const view = render(page(true))
  advance(299)
  expect(screen.queryByRole('status')).toBeNull()
  view.rerender(page(false))
  advance(301)
  expect(screen.queryByRole('status')).toBeNull()
})

it('최초 실행 시 300ms 후 표시하고 최소 400ms 유지한 뒤 사라진다', () => {
  const view = render(page(true))
  advance(300)
  expect(screen.getByRole('status')).toHaveTextContent('시작하는 중')
  advance(100)
  view.rerender(page(false))
  advance(299)
  expect(screen.getByRole('status')).not.toHaveClass('opacity-0')
  advance(1)
  expect(screen.getByRole('status')).toHaveClass('opacity-0')
  advance(160)
  expect(screen.queryByRole('status')).toBeNull()
})

it('분석으로 이동하고 페이드 도중 다시 로딩하면 기존 종료 타이머를 취소한다', () => {
  const view = render(page(false))
  view.rerender(page(true))
  advance(300)
  expect(screen.getByRole('status')).toHaveTextContent('분석하는 중')
  advance(500)
  view.rerender(page(false))
  advance(50)
  expect(screen.getByRole('status')).toHaveClass('opacity-0')
  view.rerender(page(true))
  advance(500)
  expect(screen.getByRole('status')).not.toHaveClass('opacity-0')
  view.rerender(page(false))
  advance(1)
  advance(160)
  expect(screen.queryByRole('status')).toBeNull()
})
