import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import TournamentSection from '@/app/[id]/TournamentSection'
import TournamentCard from '@/components/TournamentCard'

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

it.each([true, false, undefined])('미승급 표시와 수정 체크박스는 저장값을 따른다 (%s)', non_promotion => {
  const tournament = {
    id: '1', name: '봄 대회', date: '2026-05-01', event: '여복', scope: null, category: 'B',
    placement: '1위', venue: null, partner: null, created_at: '', screenshot_url: '', non_promotion,
  }
  render(<><TournamentCard tournament={tournament} /><TournamentSection tournament={tournament} isLoggedIn /></>)
  expect(screen.queryAllByText('미승급')).toHaveLength(non_promotion ? 2 : 0)
  fireEvent.click(screen.getByText('수정'))
  const checkbox = screen.getByRole('checkbox', { name: '미승급 대회' })
  expect(checkbox).toHaveProperty('checked', !!non_promotion)
  fireEvent.click(checkbox)
  expect(checkbox).toHaveProperty('checked', !non_promotion)
})
