import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import AccountSettings from '@/components/AccountSettings'

const getUser = vi.fn()
const linkIdentity = vi.fn()
const unlinkIdentity = vi.fn()
const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ auth: { getUser, linkIdentity, unlinkIdentity } }),
}))
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

function account(providers: string[], id = 'owner') {
  return { data: { user: { id, identities: providers.map(provider => ({ identity_id: provider + '-id', provider })) } } }
}

function openSettings(providers: string[]) {
  getUser.mockResolvedValue(account(providers))
  render(<AccountSettings name="민턴" accountId="owner" providers={providers} linkResult={null} />)
  const dialog = document.querySelector('dialog')!
  dialog.showModal = () => dialog.setAttribute('open', '')
  fireEvent.click(screen.getByRole('button', { name: '민턴님 계정 설정' }))
}

it.each([['google', 'Google', 'kakao', '카카오'], ['kakao', '카카오', 'google', 'Google']])(
  '%s만 연결된 경우 해제를 막고 다른 수단은 연결한다', async (current, label, provider, other) => {
    openSettings([current, 'email'])
    expect(screen.getByRole('button', { name: label + ' 연결 해제' })).toBeDisabled()
    linkIdentity.mockResolvedValue({ error: null })
    fireEvent.click(screen.getByRole('button', { name: other + ' 연결하기' }))
    await waitFor(() => expect(linkIdentity).toHaveBeenCalledWith({
      provider, options: { redirectTo: location.origin + '/auth/callback?link=' + provider },
    }))
    expect(unlinkIdentity).not.toHaveBeenCalled()
  })

it('연결 해제를 취소할 수 있고 확인하면 선택한 수단만 해제한다', async () => {
  openSettings(['google', 'kakao'])
  unlinkIdentity.mockResolvedValue({ error: null })
  fireEvent.click(screen.getByRole('button', { name: '카카오 연결 해제' }))
  expect(screen.getByText(/앞으로 Google/)).toBeInTheDocument()
  fireEvent.click(screen.getByText('취소'))
  expect(unlinkIdentity).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: '카카오 연결 해제' }))
  fireEvent.click(screen.getByText('연결 해제'))
  expect(await screen.findByRole('status')).toHaveTextContent('카카오 연결을 해제했어요')
  expect(unlinkIdentity).toHaveBeenCalledWith({ identity_id: 'kakao-id', provider: 'kakao' })
  expect(refresh).toHaveBeenCalledOnce()
})

it.each([account(['google']), account(['google', 'kakao'], 'other')])('남은 수단이나 계정이 바뀌면 해제하지 않는다', async current => {
  openSettings(['google', 'kakao'])
  fireEvent.click(screen.getByRole('button', { name: 'Google 연결 해제' }))
  getUser.mockResolvedValue(current)
  fireEvent.click(screen.getByText('연결 해제'))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(unlinkIdentity).not.toHaveBeenCalled()
  expect(linkIdentity).not.toHaveBeenCalled()
})

it('계정 설정의 JSON 버튼은 권한이 있을 때만 표시한다', () => {
  const props = { name: '민턴', accountId: 'owner', linkResult: null }
  const view = render(<AccountSettings {...props} />)
  expect(screen.queryByText('가져오기')).toBeNull()
  expect(screen.queryByText('내보내기')).toBeNull()
  view.rerender(<AccountSettings {...props} canTransfer />)
  expect(screen.getByText('가져오기')).toBeInTheDocument()
  expect(screen.getByText('내보내기')).toBeInTheDocument()
})
