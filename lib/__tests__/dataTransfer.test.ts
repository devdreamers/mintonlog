// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest'
import { POST } from '@/app/api/account/transfer/route'

const getUser = vi.fn()
const rpc = vi.fn()
vi.mock('@/lib/supabase/server', () => ({
  createClient: () => ({ auth: { getUser } }),
  createServiceClient: () => ({ rpc }),
}))

const game = { round: '결승', result: 'win', opponent1: '', opponent2: '', score_us: 25, score_them: 18 }
const row = {
  id: 'old', user_id: 'other', name: '대회', category: '', date: '2026-01-01', event: '혼복',
  placement: '1위', venue: null, partner: null, scope: '지역', matches: [game],
}
function send(body: unknown, action = 'import', id = 'owner', origin = 'https://example.com') {
  return POST(new Request('https://example.com/api/account/transfer?action=' + action, {
    method: 'POST', headers: { origin, 'x-account-id': id }, body: JSON.stringify(body),
  }))
}

beforeEach(() => {
  vi.resetAllMocks()
  getUser.mockResolvedValue({ data: { user: { id: 'owner', app_metadata: { data_transfer: true } } } })
  rpc.mockResolvedValue({ data: 2 })
})

it('권한, 로그인, 출처 및 현재 계정이 모두 확인돼야 한다', async () => {
  for (const action of ['import', 'export']) {
    getUser.mockResolvedValueOnce({ data: { user: null } })
    expect((await send([row], action)).status).toBe(401)
    getUser.mockResolvedValueOnce({ data: { user: { id: 'owner', user_metadata: { data_transfer: true } } } })
    expect((await send([row], action)).status).toBe(403)
    expect((await send([row], action, 'other')).status).toBe(403)
    expect((await send([row], action, 'owner', 'https://other.com')).status).toBe(403)
  }
  expect(rpc).not.toHaveBeenCalled()
})

it('프리뷰 파일에서 소유자와 ID를 제외하고 중복도 한 번에 저장한다', async () => {
  expect((await send([row, row])).status).toBe(204)
  expect(rpc).toHaveBeenCalledTimes(1)
  const { records, account_id } = rpc.mock.calls[0][1]
  expect(account_id).toBe('owner')
  expect(records).toHaveLength(2)
  expect(records[0]).not.toHaveProperty('user_id')
  expect(records[0]).not.toHaveProperty('id')
  expect(records[0].matches[0].scores).toEqual([{ game: 1, us: 25, them: 18 }])
})

it('잘못된 행이 있으면 파일 전체를 거부한다', async () => {
  for (const invalid of [{ date: '2026-02-30' }, { matches: [{ ...game, score_us: null }] }, { name: '' }]) {
    expect((await send([row, { ...row, ...invalid }])).status).toBe(400)
  }
  expect((await send([])).status).toBe(400)
  expect(rpc).not.toHaveBeenCalled()
})

it('현재 계정으로만 내보내며 응답을 캐시하지 않는다', async () => {
  rpc.mockResolvedValueOnce({ data: [row] })
  const response = await send(undefined, 'export')
  expect(rpc).toHaveBeenCalledWith('transfer_records', { account_id: 'owner', records: null })
  expect(response.headers.get('cache-control')).toContain('no-store')
  expect(await response.json()).toEqual([row])
})

it('대회별 팀 이름을 보존하고 이전 백업과 공백은 미입력으로 처리한다', async () => {
  const rows = [{ ...row, team_name: '  봄클럽  ' }, row, { ...row, team_name: ' ' }]
  expect((await send(rows)).status).toBe(204)
  const { records } = rpc.mock.calls[0][1]
  expect(records).toMatchObject([{ team_name: '봄클럽' }, { team_name: null }, { team_name: null }])
})

it('미승급 값은 보존하고 이전 백업은 체크 해제로 가져온다', async () => {
  expect((await send([row, { ...row, non_promotion: true }])).status).toBe(204)
  expect(rpc.mock.calls[0][1].records).toMatchObject([{ non_promotion: false }, { non_promotion: true }])
  expect((await send([{ ...row, non_promotion: 'false' }])).status).toBe(400)
})
