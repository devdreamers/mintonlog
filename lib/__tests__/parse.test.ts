// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '@/app/api/parse/route'

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'test' } } }) } }),
}))

const fetchMock = vi.fn<typeof fetch>()

function upload() {
  const body = new FormData()
  body.append('file', new File(['image'], 'result.png', { type: 'image/png' }))
  return POST(new NextRequest('http://localhost/api/parse', { method: 'POST', body }))
}

function gemini(text: string) {
  fetchMock.mockResolvedValueOnce(Response.json({
    candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }],
  }))
}

describe('스크린샷 분석 API', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', 'unit-test')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('이미지와 응답 스키마를 전송하고 대회 및 경기 결과를 반환한다', async () => {
    const match = { round: '결승', result: 'win', opponent1: '김', opponent2: '이', score_us: 21, score_them: 19 }
    const data = {
      scope: '지역', name: '경기도 대회', date: '2025-04-12', event: '남복', category: '30B',
      placement: '1위', partner: '박', matches: [match],
      confidence: { name: 0.95, date: 0.9, event: 0.85, category: 0.7, placement: 0.95, partner: 1 },
    }
    gemini(JSON.stringify(data))
    const res = await upload()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual(data)
    const request = JSON.parse(String(fetchMock.mock.calls[0][1]?.body))
    expect(request.contents[0].parts[0].inlineData).toEqual({ mimeType: 'image/png', data: 'aW1hZ2U=' })
    expect(request.generationConfig.responseSchema.properties.matches.type).toBe('array')
  })

  it('빈 필드와 잘못된 값은 확인이 필요한 상태로 표시한다', async () => {
    gemini(JSON.stringify({
      name: '서울 대회', date: '2025-02-30', event: '기타', category: null,
      confidence: { name: 0.8, date: 1 }, matches: [null, { result: 'unknown' }],
    }))
    expect(await (await upload()).json()).toEqual({
      name: '서울 대회', date: null, event: null, category: null, placement: null, partner: null,
      matches: [], confidence: { name: 0.8, date: 0, event: 0, category: 0, placement: 0, partner: 0 },
    })
  })

  it('정보가 없으면 422를 반환한다', async () => {
    gemini('{"name":" ", "matches":[]}')
    expect((await upload()).status).toBe(422)
  })

  it('잘못된 JSON은 서비스 오류로 구분한다', async () => {
    gemini('invalid')
    expect((await upload()).status).toBe(502)
  })

  it('키가 없으면 외부 요청을 보내지 않는다', async () => {
    vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', '')
    expect((await upload()).status).toBe(503)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([[403, 503], [429, 429], [500, 502]])('Gemini 오류 %i를 처리한다', async (status, expected) => {
    fetchMock.mockResolvedValueOnce(Response.json({ error: { message: 'private detail' } }, { status }))
    const response = await upload()
    expect(response.status).toBe(expected)
    expect(await response.text()).not.toContain('private detail')
  })
})
