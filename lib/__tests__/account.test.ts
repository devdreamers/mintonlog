import { beforeEach, expect, it, vi } from 'vitest'
import { DELETE } from '@/app/api/account/route'

const getUser = vi.fn()
const signOut = vi.fn()
const rpc = vi.fn()
const remove = vi.fn()
const deleteUser = vi.fn()
const bucket = vi.fn(() => ({ remove }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: () => ({ auth: { getUser, signOut } }),
  createServiceClient: () => ({ rpc, storage: { from: bucket }, auth: { admin: { deleteUser } } }),
}))

function request(accountId = 'owner', confirmed = true, origin = 'https://example.com') {
  return DELETE(new Request('https://example.com/api/account', {
    method: 'DELETE', headers: { origin }, body: JSON.stringify({ confirmed, accountId }),
  }))
}

beforeEach(() => {
  vi.resetAllMocks()
  getUser.mockResolvedValue({ data: { user: { id: 'owner' } } })
  rpc.mockResolvedValue({ data: [] })
  remove.mockResolvedValue({ error: null })
  deleteUser.mockResolvedValue({ error: null })
  signOut.mockResolvedValue({ error: null })
})

it('다른 출처, 확인 누락, 계정 변경, 비로그인 요청은 삭제 전에 거부한다', async () => {
  expect((await request('owner', true, 'https://other.example')).status).toBe(403)
  expect((await request('owner', false)).status).toBe(400)
  expect((await request('other')).status).toBe(409)
  getUser.mockResolvedValueOnce({ data: { user: null } })
  expect((await request()).status).toBe(401)
  expect(rpc).not.toHaveBeenCalled()
  expect(deleteUser).not.toHaveBeenCalled()
})

it('본인 스크린샷을 모두 삭제한 뒤 본인 계정만 삭제하고 세션을 정리한다', async () => {
  rpc.mockResolvedValueOnce({ data: [{ name: 'first.jpg' }] })
    .mockResolvedValueOnce({ data: [{ name: 'second.jpg' }] })
  expect((await request()).status).toBe(204)
  expect(rpc).toHaveBeenCalledWith('account_screenshots', { account_id: 'owner' })
  expect(bucket).toHaveBeenCalledWith('screenshots')
  expect(remove.mock.calls).toEqual([[['first.jpg']], [['second.jpg']]])
  expect(deleteUser).toHaveBeenCalledWith('owner')
  expect(deleteUser.mock.invocationCallOrder[0]).toBeGreaterThan(remove.mock.invocationCallOrder[1])
  expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
})

it('이미지 삭제에 실패하면 계정 삭제를 중단한다', async () => {
  rpc.mockResolvedValueOnce({ data: [{ name: 'one.jpg' }] })
  remove.mockResolvedValueOnce({ error: new Error() })
  expect((await request()).status).toBe(500)
  expect(deleteUser).not.toHaveBeenCalled()
  expect(signOut).not.toHaveBeenCalled()
})
