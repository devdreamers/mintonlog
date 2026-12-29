import { expect, it } from 'vitest'
import { matchFields } from '../matchFields'

it('대회 등록 시 상대팀 이름을 정리하고 미입력된 팀명은 null로 저장한다', () => {
  const game = { round: '결승', result: 'win' as const, score_us: 25, score_them: 0, opponent1: '', opponent2: '' }
  expect(matchFields({ ...game, opponent_team: '  봄클럽  ' })).toMatchObject({
    opponent_team: '봄클럽', scores: [{ game: 1, us: 25, them: 0 }],
  })
  expect(matchFields({ ...game, opponent_team: '   ' }).opponent_team).toBeNull()
  expect(matchFields(game).opponent_team).toBeNull()
})
