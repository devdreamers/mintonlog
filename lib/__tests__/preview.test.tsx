import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NextRequest } from 'next/server'
import { middleware } from '@/middleware'
import PreviewAccount from '@/app/preview/PreviewAccount'
import { games, readRecords, storageKey } from '@/app/preview/records'

const replace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(location.search),
}))
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  history.replaceState(null, '', '/')
})

it('테스트 페이지는 Preview에서만 접근할 수 있다', async () => {
  for (const path of ['/preview', '/preview/add', '/preview/stats']) {
    const req = new NextRequest('https://example.org' + path)
    vi.stubEnv('VERCEL_ENV', 'production')
    expect((await middleware(req)).status).toBe(404)
    vi.stubEnv('VERCEL_ENV', 'preview')
    expect((await middleware(req)).status).toBe(200)
  }
})

it('빈 계정에서 직접 입력하고 다시 방문하면 기록과 분석이 유지된다', async () => {
  const view = render(<PreviewAccount />)
  expect(screen.getByText('아직 등록된 대회가 없어요')).toBeVisible()
  expect(screen.getByLabelText('대회 기록 추가')).toHaveAttribute('href', '/preview/add')
  view.rerender(<PreviewAccount view="add" />)
  const form = screen.getByText('저장하기 →').closest('form')!
  for (const [name, value] of Object.entries({ name: '봄 대회', date: '2026-04-01', event: '여복', placement: '1위', venue: '봄 체육관' })) {
    fireEvent.change(form.elements.namedItem(name) as HTMLInputElement, { target: { value } })
  }
  fireEvent.click(screen.getByText('+ 추가'))
  fireEvent.change(screen.getByPlaceholderText(/라운드/), { target: { value: '결승' } })
  fireEvent.change(screen.getByPlaceholderText('내'), { target: { value: '25' } })
  fireEvent.change(screen.getByPlaceholderText('상대'), { target: { value: '0' } })
  fireEvent.submit(form)
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/preview'))
  view.unmount()

  const [record] = readRecords(localStorage.getItem(storageKey)!)
  expect(games(record)[0].scores).toEqual([{ game: 1, us: 25, them: 0 }])
  const home = render(<PreviewAccount />)
  expect(screen.getByText('봄 대회').closest('a')).toHaveAttribute('href', '/preview/' + record.id)
  expect(screen.queryByText('공유')).toBeNull()
  fireEvent.change(screen.getByLabelText('연도'), { target: { value: '2026' } })
  expect(location.pathname).toBe('/preview')
  home.rerender(<PreviewAccount />)
  expect(screen.getByText('분석')).toHaveAttribute('href', '/preview/stats?year=2026')
  home.rerender(<PreviewAccount view="stats" />)
  expect(screen.getByText('경기분석')).toBeVisible()
  expect(screen.queryByText('공유')).toBeNull()
  home.rerender(<PreviewAccount view={record.id} />)
  expect(screen.getByDisplayValue('봄 체육관')).toBeVisible()
  home.rerender(<PreviewAccount />)
  localStorage.setItem('other', 'keep')
  vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  fireEvent.click(screen.getByText('기록 초기화'))
  expect(localStorage.getItem(storageKey)).toBeTruthy()
  fireEvent.click(screen.getByText('기록 초기화'))
  expect(localStorage.getItem(storageKey)).toBeNull()
  expect(localStorage.getItem('other')).toBe('keep')
})
