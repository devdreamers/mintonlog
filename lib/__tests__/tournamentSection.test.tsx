import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import TournamentSection from '@/app/[id]/TournamentSection'

vi.mock('next/navigation', () => ({ useRouter: () => ({}) }))
afterEach(cleanup)

it.each([
  ['봄클럽', '김민턴', '봄클럽 · 김민턴'],
  ['봄클럽', null, '봄클럽'],
  [null, '김민턴', '김민턴'],
  [null, null, null],
])('팀과 파트너 이름만 표시한다 (%s, %s)', (team_name, partner, expected) => {
  const tournament = {
    id: '1', name: '봄 대회', date: '2026-05-01', event: '여복', scope: null, category: 'B',
    placement: '1위', venue: null, team_name, partner, created_at: '', screenshot_url: '',
  }
  const { container } = render(<TournamentSection tournament={tournament} isLoggedIn />)
  expect(container.querySelector('p.text-accent-soft')?.textContent ?? null).toBe(expected)
})
