import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NextRequest } from 'next/server'
import LoginPage from '@/app/login/page'
import { GET } from '@/app/auth/callback/route'

const signInWithOAuth = vi.fn()
const exchangeCodeForSession = vi.fn()
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ auth: { signInWithOAuth } }),
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession } }),
}))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(location.search),
}))
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  history.replaceState(null, '', '/')
})

it.each([['Google로 계속하기', 'google'], ['카카오 로그인', 'kakao']])('%s 로그인 후 요청한 화면으로 복귀한다', async (name, provider) => {
  const next = '/stats?year=2026&event=혼복'
  history.replaceState(null, '', '/login?next=' + encodeURIComponent(next))
  signInWithOAuth.mockResolvedValue({ error: null })
  render(<LoginPage />)
  fireEvent.click(screen.getByRole('button', { name }))
  const redirectTo = location.origin + '/auth/callback?next=' + encodeURIComponent(next)
  expect(signInWithOAuth).toHaveBeenCalledWith({ provider, options: { redirectTo } })
  await waitFor(() => expect(screen.getByRole('button', { name })).toBeEnabled())
  exchangeCodeForSession.mockResolvedValue({ error: null })
  const response = await GET(new NextRequest(redirectTo + '&code=test'))
  expect(response.headers.get('location')).toBe(new URL(next, location.origin).href)
})

it('카카오 로그인 시작 실패 시 Google로 다시 시도할 수 있다', async () => {
  signInWithOAuth.mockResolvedValue({ error: new Error('failed') })
  render(<LoginPage />)
  fireEvent.click(screen.getByText('카카오 로그인'))
  expect(await screen.findByRole('alert')).toHaveTextContent('로그인을 시작하지 못했어요')
  expect(screen.getByText('Google로 계속하기')).toBeEnabled()
})

it.each(['error=access_denied', 'code=expired'])('인증 취소나 세션 교환 실패 후 복귀 경로를 유지한다 (%s)', async query => {
  exchangeCodeForSession.mockResolvedValue({ error: new Error('expired') })
  const response = await GET(new NextRequest('https://example.org/auth/callback?next=%2Fstats&' + query))
  const retry = new URL(response.headers.get('location')!)
  expect(retry.pathname).toBe('/login')
  expect(retry.searchParams.get('next')).toBe('/stats')
  history.replaceState(null, '', retry.pathname + retry.search)
  render(<LoginPage />)
  expect(screen.getByRole('alert')).toHaveTextContent('로그인을 완료하지 못했어요')
})

it.each(['google', 'kakao'])('%s 수동 연결 결과를 계정 설정으로 전달한다', async provider => {
  exchangeCodeForSession.mockResolvedValue({ error: null })
  const callback = 'https://example.org/auth/callback?link=' + provider
  const ok = await GET(new NextRequest(callback + '&code=ok'))
  expect(ok.headers.get('location')).toBe('https://example.org/?linkResult=' + provider)
  const failed = await GET(new NextRequest(callback + '&error=access_denied'))
  expect(failed.headers.get('location')).toBe('https://example.org/?linkResult=failed')
  expect(exchangeCodeForSession).toHaveBeenCalledOnce()
})

it('Preview에서만 로컬 테스트 계정으로 진입할 수 있다', () => {
  try {
    vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', 'production')
    const view = render(<LoginPage />)
    expect(screen.queryByText(/테스트 계정으로 시작/)).toBeNull()
    vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', 'preview')
    view.rerender(<LoginPage />)
    expect(screen.getByText(/테스트 계정으로 시작/)).toHaveAttribute('href', '/preview')
  } finally {
    vi.unstubAllEnvs()
  }
})
