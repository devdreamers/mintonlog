import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { displayName } from '@/lib/displayName'
import NavBarClient from '@/components/NavBarClient'
import SharedPage from '@/app/s/[token]/page'
import HistoryView from '@/components/HistoryView'
import type { HistoryItem } from '@/lib/history'

const pathname = vi.fn()
const refresh = vi.fn()
const updateUser = vi.fn()
const getUserById = vi.fn()
const push = vi.fn()
const from = vi.fn()
vi.mock('next/navigation', () => ({
  usePathname: () => pathname(),
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push, refresh }),
  notFound: () => { throw new Error('not found') },
}))
vi.mock('@/lib/supabase/server', () => ({ createServiceClient: () => ({ from, auth: { admin: { getUserById } } }) }))
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ auth: { updateUser, getUser: async () => ({ data: { user: { id: 'owner' } } }) }, from }),
}))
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

const token = '12345678-1234-4321-8123-123456789abc'
const params = { year: '2026', event: '여복', scope: '전국', award: '1' }
const query = new URLSearchParams(params).toString()

function mockDatabase(filters: string) {
  getUserById.mockResolvedValue({ data: { user: { id: 'owner', user_metadata: { mintonlog_nickname: '민턴왕' } } } })
  const db = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(),
    upsert: vi.fn().mockResolvedValue({ error: null }),
    single: vi.fn().mockResolvedValue({ data: { token } }),
    maybeSingle: vi.fn().mockResolvedValue({ data: { user_id: 'owner', filters } }),
    range: vi.fn().mockResolvedValueOnce({ data: items }).mockResolvedValueOnce({ data: [{
      id: 'match', tournament_id: 'one', result: 'win', round: '예선', opponent1: '김민',
      scores: [{ us: 21, them: 19 }, { us: 21, them: 17 }],
    }] }),
  }
  from.mockReturnValue(db)
  return db
}

function openLink(searchParams = {}, id = token) {
  return SharedPage({ params: Promise.resolve({ token: id }), searchParams: Promise.resolve(searchParams) })
}

it('공유 조건을 소유자별로 저장하고 주소에는 토큰만 넣는다', async () => {
  const db = mockDatabase(query)
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  render(<HistoryView items={items} params={params} />)
  fireEvent.click(screen.getByText('공유'))
  await waitFor(() => expect(writeText).toHaveBeenCalledOnce())
  expect(db.upsert).toHaveBeenCalledWith({ user_id: 'owner', filters: query }, expect.objectContaining({ ignoreDuplicates: true }))
  expect(writeText.mock.calls[0][0]).toBe(window.location.origin + '/s/' + token)
})

it('고정 링크는 주소의 조건을 무시하고 허용된 경기만 펼쳐 보여준다', async () => {
  const db = mockDatabase(query)
  render(await openLink({ scope: '지역', award: '0' }))
  expect(getUserById).toHaveBeenCalledWith('owner')
  expect(screen.getByRole('heading', { name: '민턴왕님의 대회 기록' })).toBeInTheDocument()
  expect(db.eq).toHaveBeenCalledWith('user_id', 'owner')
  expect(db.in).toHaveBeenCalledWith('tournament_id', ['one'])
  expect(screen.getByText('수상 이력 1건')).toBeInTheDocument()
  expect(screen.queryByText(/체육관|부산 대회|인천 대회|Total/)).toBeNull()
  expect(screen.queryByRole('combobox')).toBeNull()
  expect(screen.queryByRole('link')).toBeNull()
  const card = screen.getByText('서울 대회')
  expect(card.closest('details')).not.toHaveAttribute('open')
  fireEvent.click(card)
  expect(card.closest('details')).toHaveAttribute('open')
  expect(screen.getByText('vs 김민')).toBeInTheDocument()
  expect(screen.getByText('21–19')).toBeInTheDocument()
  expect(screen.getByText('21–17')).toBeInTheDocument()
  fireEvent.click(card)
  expect(card.closest('details')).not.toHaveAttribute('open')
})

it('Total 공유는 필터를 조정하고 다시 전체 목록으로 돌아갈 수 있다', async () => {
  mockDatabase('')
  render(await openLink(params))
  fireEvent.click(screen.getByText('수상'))
  expect(push.mock.lastCall![0]).toContain('/s/' + token + '?year=2026')
  fireEvent.click(screen.getByText('Total'))
  expect(push).toHaveBeenLastCalledWith('/s/' + token, { scroll: false })
})

it('해당 연도의 대회가 삭제되어도 다른 해 기록을 보여주지 않는다', async () => {
  const db = mockDatabase('year=2024')
  render(await openLink())
  expect(screen.getByText('대회 이력 0건')).toBeInTheDocument()
  expect(db.in).not.toHaveBeenCalled()
})

it('기존 토큰과 잘못 저장된 필터는 거부한다', async () => {
  const db = mockDatabase('scope=invalid')
  await expect(openLink({}, 'a'.repeat(32))).rejects.toThrow('not found')
  expect(db.maybeSingle).not.toHaveBeenCalled()
  await expect(openLink()).rejects.toThrow('not found')
  expect(db.in).not.toHaveBeenCalled()
})

it.each([true, false])('공유 화면에서 분석 링크를 숨긴다 (로그인 여부 %s)', (isLoggedIn) => {
  pathname.mockReturnValue('/s/' + token)
  const { rerender } = render(<NavBarClient name={isLoggedIn ? '방문자' : null} />)
  expect(screen.queryByRole('link', { name: '분석' })).toBeNull()
  pathname.mockReturnValue('/')
  rerender(<NavBarClient name={isLoggedIn ? '방문자' : null} />)
  expect(screen.getByRole('link', { name: '분석' })).toHaveAttribute('href', '/stats')
})

it('계정 실명 대신 계정마다 고정된 기본 닉네임을 공유한다', async () => {
  mockDatabase('')
  const user = { id: 'owner', user_metadata: { full_name: '실명', name: '실명' } }
  getUserById.mockResolvedValueOnce({ data: { user } })
  render(await openLink())
  const name = displayName({ id: user.id })
  expect(name).toMatch(/^.+ .+ [0-9]{2}$/)
  expect(screen.getByRole('heading')).toHaveTextContent(name + '님의 대회 기록')
  expect(screen.queryByText(/실명/)).toBeNull()
})

it('상단의 본인 이름을 눌러 닉네임을 수정한다', async () => {
  pathname.mockReturnValue('/')
  updateUser.mockResolvedValueOnce({ error: null })
  render(<NavBarClient name="날쌘 수달 27" />)
  const dialog = document.querySelector('dialog')!
  dialog.showModal = () => dialog.setAttribute('open', '')
  dialog.close = () => dialog.removeAttribute('open')
  fireEvent.click(screen.getByRole('button', { name: /날쌘 수달 27님/ }))
  const input = screen.getByRole('textbox', { name: '닉네임' })
  expect(input).toHaveValue('날쌘 수달 27')
  fireEvent.change(input, { target: { value: '   ' } })
  fireEvent.click(screen.getByText('저장'))
  expect(updateUser).not.toHaveBeenCalled()
  fireEvent.change(input, { target: { value: ' 민턴왕 ' } })
  fireEvent.click(screen.getByText('저장'))
  await waitFor(() => expect(refresh).toHaveBeenCalled())
  expect(updateUser).toHaveBeenCalledWith({ data: { mintonlog_nickname: '민턴왕' } })
  expect(dialog.open).toBe(false)
})
