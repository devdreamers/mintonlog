import { luckyPartners, partners } from '@/lib/partners'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { displayName } from '@/lib/displayName'
import NavBarClient from '@/components/NavBarClient'
import StatsClient from '@/app/stats/StatsClient'
import { matchAnalysis } from '@/lib/matchAnalysis'
import { selectTournaments } from '@/lib/history'
import ShareButton from '@/components/ShareButton'
import ImportPage from '@/app/import/[data]/page'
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
vi.mock('@/lib/supabase/server', () => ({ createClient: () => ({ auth: { getUser: async () => ({ data: { user: { id: 'visitor' } } }) } }), createServiceClient: () => ({ from, auth: { admin: { getUserById } } }) }))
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

function mockDatabase(filters: string, tournaments: HistoryItem[] = items) {
  getUserById.mockResolvedValue({ data: { user: { id: 'owner', user_metadata: { mintonlog_nickname: '민턴왕' } } } })
  const db = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(), gt: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: { token } }),
    maybeSingle: vi.fn().mockResolvedValue({ data: { user_id: 'owner', filters } }),
    range: vi.fn().mockResolvedValueOnce({ data: tournaments }).mockReturnValueOnce({ overrideTypes: async () => ({ data: [{
      id: 'match', tournament_id: 'one', result: 'win', round: '예선', opponent1: '김민',
      scores: [{ us: 21, them: 19 }, { us: 21, them: 17 }],
    }] }) }),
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
  expect(screen.getByRole('link', { name: '분석' })).toHaveAttribute('href', '/stats?' + query.replace('&award=1', ''))
  fireEvent.click(screen.getByText('공유'))
  await waitFor(() => expect(writeText).toHaveBeenCalledOnce())
  expect(db.insert).toHaveBeenCalledWith({ filters: query })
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
  expect(screen.queryByRole('link', { name: '분석' })).toBeNull()
  expect(screen.queryByRole('button', { name: '공유' })).toBeNull()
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

it.each([true, false])('상단 메뉴에서 분석 링크를 숨긴다 (로그인 여부 %s)', (isLoggedIn) => {
  pathname.mockReturnValue('/s/' + token)
  const { rerender } = render(<NavBarClient accountId="owner" name={isLoggedIn ? '방문자' : null} />)
  expect(screen.queryByRole('link', { name: '분석' })).toBeNull()
  pathname.mockReturnValue('/')
  rerender(<NavBarClient accountId="owner" name={isLoggedIn ? '방문자' : null} />)
  expect(screen.queryByRole('link', { name: '분석' })).toBeNull()
})

it('전체 이력에서는 필터 없이 분석으로 이동한다', () => {
  render(<HistoryView items={items} params={{}} />)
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
  render(<NavBarClient accountId="owner" name="날쌘 수달 27" />)
  const dialog = document.querySelector('dialog')!
  dialog.showModal = () => dialog.setAttribute('open', '')
  dialog.close = () => dialog.removeAttribute('open')
  fireEvent.click(screen.getByRole('button', { name: /날쌘 수달 27님/ }))
  expect(screen.queryByRole('textbox', { name: '닉네임' })).toBeNull()
  expect(screen.queryByText('저장')).toBeNull()
  expect(screen.queryByText('취소')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '수정' }))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '임시 이름' } })
  fireEvent.click(screen.getByText('취소'))
  expect(dialog).toHaveAttribute('open')
  expect(screen.queryByRole('textbox')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '계정 설정 닫기' }))
  expect(dialog).not.toHaveAttribute('open')
  fireEvent.click(screen.getByRole('button', { name: /날쌘 수달 27님/ }))
  fireEvent.click(screen.getByRole('button', { name: '수정' }))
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

it('경기·시즌·파트너별 링크를 따로 발급하고 상대분석은 공유하지 않는다', async () => {
  const db = mockDatabase('')
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const { selected, filters, label } = selectTournaments(items, params)
  const { analysis } = matchAnalysis(selected, [])
  render(<StatsClient {...analysis} label={label} filters={filters}
    partnerStats={[]} opponentStats={[]} seasonStats={[]} />)
  fireEvent.click(screen.getByText('공유'))
  await waitFor(() => expect(writeText).toHaveBeenCalledOnce())
  expect(db.insert).toHaveBeenCalledWith({
    filters: 'stats-trend:' + query.replace('&award=1', ''),
  })
  for (const [tab, prefix] of [['시즌분석', 'stats-season:'], ['파트너분석', 'stats-partner-detail:']]) {
    fireEvent.click(screen.getByText(tab))
    fireEvent.click(screen.getByText('공유'))
    expect(db.insert).toHaveBeenLastCalledWith({ filters: prefix + query.replace('&award=1', '') })
    await screen.findByText('복사됨')
  }
  fireEvent.click(screen.getByText('상대분석'))
  expect(screen.queryByText('공유')).toBeNull()
})

it('고정 분석 공유는 주소 변경을 무시하고 집계만 전달한다', async () => {
  const db = mockDatabase('stats:scope=' + encodeURIComponent('전국'))
  const page = await openLink({ scope: '지역', award: '1' })
  expect(db.in).toHaveBeenCalledWith('tournament_id', ['one', 'two'])
  expect(db.select).toHaveBeenCalledWith('tournament_id, result, scores')
  expect(JSON.stringify(page.props)).not.toMatch(/김민|서울 대회|부산 대회|인천 대회|opponent1/)
  render(page)
  expect(screen.getByText('민턴왕님의 경기분석')).toBeInTheDocument()
  expect(screen.getByText('2회 중 1회 입상')).toBeInTheDocument()
  expect(screen.getByText('연도별 경기력 추이')).toBeInTheDocument()
  expect(screen.getByText('+6.0점')).toBeInTheDocument()
  expect(screen.getByText('접전 승률')).toBeInTheDocument()
  expect(screen.getByText('데이터가 부족해요')).toBeInTheDocument()
  expect(screen.queryByRole('combobox')).toBeNull()
  expect(screen.queryByRole('button')).toBeNull()
})

it('Total 분석 공유에서만 분석 필터를 조정한다', async () => {
  mockDatabase('stats:')
  render(await openLink({ year: '2026' }))
  expect(screen.queryByText(/공유|파트너분석|행운의 파트너|상대분석|시즌분석|수상/)).toBeNull()
  fireEvent.click(screen.getByText('Total'))
  expect(push).toHaveBeenLastCalledWith('/s/' + token, { scroll: false })
})

it('지원하지 않는 분석 조건을 전체 공유로 열지 않는다', async () => {
  mockDatabase('stats:award=1')
  await expect(openLink()).rejects.toThrow('not found')
})

it('행운의 파트너는 2회 이상 출전한 사람만 표시하고 전적은 최신순으로 펼친다', () => {
  const records = [
    { ...entry, partner: '가', placement: '우승' },
    { ...entry, partner: '나', id: 'n1' },
    { ...entry, partner: ' 나 ', id: 'n2', name: '최근 대회', date: '2026-05-01', placement: '준우승' },
    { ...entry, partner: '다', id: 'd1' },
    { ...entry, partner: '다', id: 'd2', placement: '8강' },
    { ...entry, partner: '라', id: 'r1', placement: '8강' },
    { ...entry, partner: '마', id: 'm1', scope: '지역' as const },
    { ...entry, partner: '바', id: 'b1', placement: '3위' },
  ]
  const { selected, filters, label } = selectTournaments(records, params)
  const { analysis, tStats } = matchAnalysis(selected, [{ tournament_id: 'n2', result: 'win', scores: [] }])
  const stats = partners(tStats)
  expect(luckyPartners(stats).map(p => p.partner)).toEqual(['나', '다'])
  expect(stats.find(p => p.partner === '다')?.podiumRate).toBe(50)
  expect(luckyPartners(stats.filter(p => p.partner === '라'))).toEqual([])
  render(<StatsClient {...analysis} label={label} filters={filters}
    partnerStats={stats} opponentStats={[]} seasonStats={tStats} />)
  expect(screen.getByText(/행운의 파트너/)).toBeInTheDocument()
  expect(screen.getAllByRole('listitem')).toHaveLength(2)
  expect(screen.getAllByText('2회 이상 출전 기준')).toHaveLength(2)
  fireEvent.click(screen.getByText('파트너분석'))
  expect(screen.queryByText('마')).toBeNull()
  const name = screen.getByText('나')
  fireEvent.click(name)
  const details = name.closest('details')!
  expect(details).toHaveAttribute('open')
  expect(details).toHaveTextContent('2회 출전 · 1승 0패 · 입상률 100%')
  expect(details).toHaveTextContent('🥈 1회')
  expect(details).toHaveTextContent('🥉 1회')
  expect(Array.from(details.querySelectorAll('a'), a => a.pathname)).toEqual(['/n2', '/n1'])
  expect(details).toHaveTextContent('준우승 · 1승 0패')
})

it('분석 공유는 조건에 맞는 상위 세 명의 이름과 집계만 새 링크로 전달한다', async () => {
  const records = ['가영', '나영', '다영', '라영', '마영'].map((partner, i) => ({
    ...entry, id: String(i), partner, date: '2026-01-0' + (i + 1),
    scope: i === 4 ? '지역' as const : '전국' as const,
  }))
  const repeated = records.map(t => ({ ...t, id: t.id + '-second' }))
  mockDatabase('stats-partners:scope=' + encodeURIComponent('전국'), [...records, ...repeated])
  const page = await openLink({ scope: '지역' })
  expect(JSON.stringify(page.props)).not.toMatch(/가영|마영|서울 대회|김민|"rows"/)
  render(page)
  expect(screen.getByText(/행운의 파트너/)).toBeInTheDocument()
  expect(screen.getAllByRole('listitem').map(row => row.textContent?.slice(2, 4))).toEqual(['라영', '다영', '나영'])
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.queryByRole('button')).toBeNull()
  mockDatabase('stats:', records)
  const oldPage = await openLink({ partners: '1' })
  expect(JSON.stringify(oldPage.props)).not.toMatch(/가영|나영|다영|라영|마영/)
})

it('체육관은 경기 수가 아닌 필터 안의 대회 수로 선정하고 동률이면 출전이 많은 순이다', () => {
  const records = ['단발', '두번', '두번', '세번', '세번', '세번', '단발'].map((venue, i) => ({
    ...entry, id: String(i), venue, partner: venue, date: i === 6 ? '2025-02-01' : entry.date,
  }))
  const { selected } = selectTournaments(records, { year: '2026' })
  const scores = ['0', '0', '1', '1', '1', '2', '3', '4', '5'].map(tournament_id => ({
    tournament_id, result: 'win' as const, scores: [],
  }))
  const { analysis, tStats } = matchAnalysis(selected, scores)
  expect(analysis.venueStats.map(v => v.venue)).toEqual(['세번', '두번'])
  expect(luckyPartners(partners(tStats)).map(p => p.partner)).toEqual(['세번', '두번'])
})

it('한 대회에서 여러 경기를 해도 두 순위 카드를 모두 숨긴다', () => {
  const { selected, label, filters } = selectTournaments([{ ...entry, partner: '민지' }], {})
  const score = { tournament_id: entry.id, result: 'win' as const, scores: [] }
  const { analysis, tStats } = matchAnalysis(selected, [score, score])
  render(<StatsClient {...analysis} label={label} filters={filters}
    partnerStats={partners(tStats)} opponentStats={[]} seasonStats={tStats} />)
  expect(screen.queryByText(/행운의/)).toBeNull()
})

it('파트너에게 공유는 매번 새 토큰 주소를 복사하고 유효기간을 알린다', async () => {
  const db = mockDatabase('')
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  render(<ShareButton importData="encoded" />)
  const button = screen.getByRole('button', { name: '파트너에게 공유' })
  fireEvent.click(button)
  expect(await screen.findByRole('status')).toHaveTextContent('24시간 유효')
  expect(writeText).toHaveBeenCalledWith(window.location.origin + '/import/' + token)
  expect(from).toHaveBeenCalledWith('share_links')
  expect(db.insert).toHaveBeenCalledWith({ payload: 'encoded' })
  fireEvent.click(button)
  await waitFor(() => expect(db.insert).toHaveBeenCalledTimes(2))
})

it('만료된 이력·분석·파트너 링크 및 과거의 직접 가져오기 주소를 거부한다', async () => {
  const db = mockDatabase('')
  db.maybeSingle.mockResolvedValue({ data: null })
  await expect(openLink()).rejects.toThrow('not found')
  await expect(ImportPage({ params: Promise.resolve({ data: token }) })).rejects.toThrow('not found')
  await expect(ImportPage({ params: Promise.resolve({ data: 'e30' }) })).rejects.toThrow('not found')
  expect(db.gt.mock.calls).toEqual([['expires_at', 'now'], ['expires_at', 'now']])
  expect(db.range).not.toHaveBeenCalled()
})

it('계정 설정에서 탈퇴 확인을 취소하면 동의가 초기화된다', () => {
  pathname.mockReturnValue('/')
  render(<NavBarClient name="본인" accountId="owner" />)
  const dialog = document.querySelector('dialog')!
  dialog.showModal = () => dialog.setAttribute('open', '')
  expect(screen.queryByRole('button', { name: '로그아웃' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '본인님 계정 설정' }))
  expect(screen.getByRole('button', { name: '로그아웃' })).toBeInTheDocument()
  fireEvent.click(screen.getByText('회원 탈퇴'))
  expect(screen.getByText('회원 탈퇴')).toBeDisabled()
  fireEvent.click(screen.getByRole('checkbox'))
  expect(screen.getByText('회원 탈퇴')).toBeEnabled()
  fireEvent.click(screen.getByText('취소'))
  fireEvent.click(screen.getByText('회원 탈퇴'))
  expect(screen.getByText('회원 탈퇴')).toBeDisabled()
})

it.each([
  ['시즌분석', 'stats-season:', '2026년'],
  ['파트너분석', 'stats-partner-detail:', '함께출전'],
])('%s 공유는 고정 조건의 상세 이력만 읽기 전용으로 펼친다', async (tab, prefix, heading) => {
  const records = items.map(t => ({ ...t, partner: t.scope === '전국' ? '함께출전' : '다른파트너' }))
  const db = mockDatabase(prefix + 'scope=' + encodeURIComponent('전국'), records)
  const page = await openLink({ scope: '지역', tab: '상대분석' })
  expect(db.gt).toHaveBeenCalledWith('expires_at', 'now')
  expect(db.in).toHaveBeenCalledWith('tournament_id', ['one', 'two'])
  const props = JSON.stringify(page.props)
  expect(props).not.toMatch(/비공개 체육관|인천 대회|다른파트너|김민|opponent1/)
  if (tab === '시즌분석') expect(props).not.toContain('함께출전')
  render(page)
  expect(screen.getByText('민턴왕님의 ' + tab)).toBeInTheDocument()
  expect(screen.queryByRole('button')).toBeNull()
  expect(screen.queryByRole('combobox')).toBeNull()
  expect(screen.queryByText('대회별 경기력 추이')).toBeNull()
  fireEvent.click(screen.getByText(heading))
  expect(screen.getByText('서울 대회').closest('details')).toHaveAttribute('open')
  expect(screen.getByText('부산 대회')).toBeVisible()
  expect(screen.queryByRole('link')).toBeNull()
})

it.each(['stats-season:', 'stats-partner-detail:'])('%s 전체 공유의 필터는 같은 링크 안에서만 변경된다', async prefix => {
  mockDatabase(prefix)
  render(await openLink())
  fireEvent.change(screen.getByLabelText('연도'), { target: { value: '2026' } })
  expect(push).toHaveBeenLastCalledWith('/s/' + token + '?year=2026', { scroll: false })
  expect(screen.queryByText('공유')).toBeNull()
})

it('새 경기분석 링크에서 날짜로 대회 정보를 열고 바깥 클릭이나 Escape로 닫는다', async () => {
  mockDatabase('stats-trend:year=2026&scope=' + encodeURIComponent('전국'))
  const page = await openLink({ scope: '지역' })
  expect(JSON.stringify(page.props)).not.toMatch(/인천 대회|김민|opponent1/)
  expect(JSON.stringify(page.props.chartData)).not.toMatch(/비공개 체육관|partner|venue/)
  render(page)
  expect(screen.getByText('대회별 경기력 추이')).toBeInTheDocument()
  const button = screen.getByRole('button', { name: /서울 대회/ })
  fireEvent.click(button)
  expect(screen.getByRole('tooltip')).toHaveTextContent('서울 대회')
  expect(screen.getByRole('tooltip')).toHaveTextContent('공동3위 · 1승 0패')
  expect(screen.getByRole('tooltip')).toHaveTextContent('평균 득점차 +6.0점 · 승률 100%')
  fireEvent.pointerDown(document.body)
  expect(screen.queryByRole('tooltip')).toBeNull()
  fireEvent.focus(button)
  expect(screen.getByRole('tooltip')).toBeInTheDocument()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('Total 경기분석은 연도별로 표시하고 풍선팁용 대회 정보를 보내지 않는다', async () => {
  mockDatabase('stats-trend:')
  const page = await openLink()
  expect(page.props.chartData).toMatchObject([{ label: '2026', details: null }])
  render(page)
  expect(screen.getByText('연도별 경기력 추이')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /대회 정보/ })).toBeNull()
})

it('화면 저장은 공유 링크 없이 상세 내역을 접고 전체 페이지를 PNG 한 장으로 내보낸다', async () => {
  const capture = vi.fn().mockResolvedValue({
    toBlob: (done: BlobCallback) => done(new Blob([], { type: 'image/png' })),
  })
  vi.doMock('html2canvas-pro', () => ({ default: capture }))
  vi.stubGlobal('URL', class extends URL { static createObjectURL() { return "blob:test" } })
  vi.stubGlobal('visualViewport', { pageTop: 430, pageLeft: 0, width: 390, height: 800, scale: 1 })
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  const db = mockDatabase('')
  try {
    render(<HistoryView items={items} params={{ year: '2026', event: '여복', award: '1' }} />)
    fireEvent.click(screen.getByRole('button', { name: '저장' }))
    await waitFor(() => expect(click).toHaveBeenCalledOnce())
    expect(capture).toHaveBeenCalledWith(document.body, expect.objectContaining({
      scrollX: 0, scrollY: 0,
    }))
    const options = capture.mock.calls[0][1]
    expect(options.height).toBeUndefined()
    expect(options.y).toBeUndefined()
    const copy = document.implementation.createHTMLDocument()
    copy.body.innerHTML = '<details open><summary>요약</summary><p>상세</p></details><div role="tooltip">정보</div>'
    options.onclone(copy)
    expect(copy.body.textContent).toBe('요약')
    expect(copy.querySelector('details')?.open).toBe(false)
    expect(click.mock.contexts[0]).toHaveProperty('download', expect.stringMatching(/^\d{8}_\d{6}_\d{3}\.png$/))
    expect(db.insert).not.toHaveBeenCalled()
  } finally {
    click.mockRestore()
    vi.doUnmock('html2canvas-pro')
  }
})

it.each([
  ['iPhone', true, 'success'],
  ['Android', true, 'AbortError'],
  ['Macintosh', true, 'NotAllowedError'],
  ['Android', false, 'download'],
  ['Windows', true, 'download'],
] as const)('%s 이미지 저장 시 %s 지원 여부 및 %s 처리', async (userAgent, supported, result) => {
  const capture = vi.fn().mockResolvedValue({
    toBlob: (done: BlobCallback) => done(new Blob(['png'], { type: 'image/png' })),
  })
  vi.doMock('html2canvas-pro', () => ({ default: capture }))
  const share = vi.fn().mockResolvedValue(undefined)
  if (result.endsWith('Error')) share.mockRejectedValueOnce(new DOMException('', result))
  vi.stubGlobal('navigator', { userAgent, maxTouchPoints: 5, share, canShare: () => supported })
  vi.stubGlobal('URL', class extends URL { static createObjectURL() { return 'blob:test' } })
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  try {
    render(<HistoryView items={items} params={{}} />)
    const button = screen.getByRole('button', { name: '저장' })
    fireEvent.click(button)
    await waitFor(() => expect(button).toBeEnabled())
    if (result === 'download') {
      expect(click).toHaveBeenCalledOnce()
      expect(share).not.toHaveBeenCalled()
      return
    }
    expect(share).toHaveBeenCalledOnce()
    const file = share.mock.calls[0][0].files[0]
    expect(file).toBeInstanceOf(File)
    expect(file.type).toBe('image/png')
    if (result === 'NotAllowedError') {
      fireEvent.click(screen.getByText('이미지 공유'))
      expect(share).toHaveBeenCalledTimes(2)
      expect(share.mock.calls[1][0].files[0]).toBe(file)
      expect(capture).toHaveBeenCalledOnce()
    }
    expect(screen.queryByText('파일 저장')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(click).not.toHaveBeenCalled()
  } finally {
    click.mockRestore()
    vi.doUnmock('html2canvas-pro')
  }
})
