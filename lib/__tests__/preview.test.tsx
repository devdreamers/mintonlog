import { restoreBackup } from '@/app/preview/PreviewBackup'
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
  fireEvent.click(screen.getByLabelText('미승급 대회'))
  fireEvent.change(screen.getByLabelText('우리 팀 이름 (선택)'), { target: { value: '  봄클럽  ' } })
  fireEvent.click(screen.getByText('+ 추가'))
  fireEvent.change(screen.getByPlaceholderText(/라운드/), { target: { value: '결승' } })
  fireEvent.change(screen.getByPlaceholderText('내'), { target: { value: '25' } })
  fireEvent.change(screen.getByPlaceholderText('상대'), { target: { value: '0' } })
  fireEvent.submit(form)
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/preview'))
  view.unmount()

  const [record] = readRecords(localStorage.getItem(storageKey)!)
  expect(record.non_promotion).toBe(true)
  expect(record.team_name).toBe('봄클럽')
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
  expect(screen.getByLabelText('미승급 대회')).toBeChecked()
  expect(screen.getByDisplayValue('봄 체육관')).toBeVisible()
  expect(screen.getByLabelText('우리 팀 이름 (선택)')).toHaveValue('봄클럽')
  home.rerender(<PreviewAccount />)
  localStorage.setItem('other', 'keep')
  vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  fireEvent.click(screen.getByText('기록 초기화'))
  expect(localStorage.getItem(storageKey)).toBeTruthy()
  fireEvent.click(screen.getByText('기록 초기화'))
  expect(localStorage.getItem(storageKey)).toBeNull()
  expect(localStorage.getItem('other')).toBe('keep')
})

it('이력은 최신순, 연도별 추이와 선택 연도의 최근 6개 대회는 과거부터 표시한다', () => {
  const dates = ['2026-07-01', '2024-01-01', '2019-01-01', '2025-01-01',
    '2026-06-01', '2026-05-01', '2026-04-01', '2026-03-01', '2026-02-01', '2026-01-01']
  const rows = dates.map(date => ({
    id: date, name: date, date, scope: null, event: '혼복', category: 'D', placement: '1위',
    venue: null, partner: null,
    matches: [{ round: '결승', result: 'win', opponent1: '', opponent2: '', score_us: 25, score_them: 19 }],
  }))
  const raw = JSON.stringify(rows)
  localStorage.setItem(storageKey, raw)
  expect(readRecords(raw)[0].date).toBe('2026-07-01')
  const view = render(<PreviewAccount view="stats" />)
  function labels() {
    const chart = screen.getByRole('img', { name: /평균 득점차와 승률/ })
    return Array.from(chart.querySelectorAll('text'), t => t.textContent).filter(t => /^(\d{4}|\d\d\/\d\d)$/.test(t ?? ''))
  }
  expect(labels()).toEqual(['2019', '2024', '2025', '2026'])
  expect(screen.queryByLabelText('이전 대회 보기')).toBeNull()
  history.replaceState(null, '', '/preview/stats?year=2026&event=혼복')
  view.rerender(<PreviewAccount view="stats" />)
  const latest = ['02/01', '03/01', '04/01', '05/01', '06/01', '07/01']
  expect(labels()).toEqual(latest)
  const older = screen.getByLabelText('이전 대회 보기')
  const newer = screen.getByLabelText('다음 대회 보기')
  expect(newer).toBeDisabled()
  fireEvent.click(screen.getByLabelText(/2026-07-01 .* 대회 정보/))
  expect(screen.getByRole('tooltip')).toBeVisible()
  fireEvent.click(older)
  const earliest = ['01/01', ...latest.slice(0, 5)]
  expect(labels()).toEqual(earliest)
  expect(screen.queryByRole('tooltip')).toBeNull()
  expect(older).toBeDisabled()
  fireEvent.click(newer)
  expect(labels()).toEqual(latest)

  const track = screen.getByLabelText(/2026-07-01 .* 대회 정보/).parentElement!
  Object.defineProperties(track, { clientWidth: { value: 300 }, scrollWidth: { value: 350 } })
  fireEvent.scroll(track, { target: { scrollLeft: 0 } })
  expect(labels()).toEqual(earliest)
  fireEvent.scroll(track, { target: { scrollLeft: 50 } })
  expect(labels()).toEqual(latest)
  fireEvent.scroll(track, { target: { scrollLeft: 0 } })
  history.replaceState(null, '', '/preview/stats?year=2026')
  view.rerender(<PreviewAccount view="stats" />)
  expect(labels()).toEqual(latest)
  expect(localStorage.getItem(storageKey)).toBe(raw)
  localStorage.setItem(storageKey, JSON.stringify(rows.filter(r => r.date !== '2026-01-01')))
  view.rerender(<PreviewAccount view="stats" />)
  expect(labels()).toEqual(latest)
  expect(screen.queryByLabelText('이전 대회 보기')).toBeNull()
})

it('백업 복원은 기존 기록을 덮어쓰지 않는다', () => {
  const row = {
    id: crypto.randomUUID(), name: '테스트', date: '2025-05-05', event: '남복', placement: '1위',
    scope: null, category: 'D', venue: null, partner: null, matches: [],
  }
  const raw = JSON.stringify([row])
  expect(() => restoreBackup('[{"id":"invalid"}]')).toThrow()
  expect(restoreBackup(raw)).toBe(true)
  expect(restoreBackup(JSON.stringify([{ ...row, name: '변경' }]))).toBe(false)
  expect(localStorage.getItem(storageKey)).toBe(raw)
})

it('팀명 없는 기존 백업에 상대팀을 입력하고 다시 열어 수정하면 상대 분석에 반영된다', async () => {
  const id = crypto.randomUUID()
  const row = {
    id, date: '2025-04-02', name: '봄 대회', scope: null, event: '여복', category: '', placement: '1위',
    venue: null, partner: null,
    matches: [{ round: '결승', result: 'win', opponent1: '', opponent2: '', score_us: 25, score_them: 19 }],
  }
  expect(restoreBackup(JSON.stringify([row]))).toBe(true)
  const stored = () => readRecords(localStorage.getItem(storageKey)!)[0]
  expect(games(stored())[0].opponent_team).toBeNull()
  async function editTeam(previous: string, next: string) {
    const view = render(<PreviewAccount view={id} />)
    const team = screen.getByLabelText('상대팀 이름')
    expect(team).toHaveValue(previous)
    fireEvent.change(team, { target: { value: next } })
    fireEvent.submit(team.closest('form')!)
    await waitFor(() => expect(stored().matches[0].opponent_team).toBe(next.trim() || null))
    view.unmount()
  }
  await editTeam('', '  봄클럽  ')
  await editTeam('봄클럽', '여름클럽')
  const backup = localStorage.getItem(storageKey)!
  localStorage.removeItem(storageKey)
  expect(restoreBackup(backup)).toBe(true)
  const stats = render(<PreviewAccount view="stats" />)
  fireEvent.click(screen.getByText('상대분석'))
  fireEvent.change(screen.getByLabelText('상대 검색'), { target: { value: '여름' } })
  expect(screen.getByText('팀 · 여름클럽')).toBeInTheDocument()
  stats.unmount()
  await editTeam('여름클럽', '   ')
  expect(games(stored())[0].opponent_team).toBeNull()
})
