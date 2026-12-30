import { z } from 'zod'
import { matchFields } from './matchFields'

// Leave headroom below Vercel's request and response size limit.
export const MAX_BACKUP_BYTES = 4_000_000
const required = z.string().trim().min(1)
const score = z.int().nonnegative()
const game = z.object({
  round: required,
  result: z.enum(['win', 'loss']),
  opponent_team: z.string().nullish(),
  opponent1: z.string(),
  opponent2: z.string(),
  score_us: score.nullable(),
  score_them: score.nullable(),
  scores: z.array(z.object({ game: z.int().positive(), us: score, them: score })).min(1).optional(),
}).refine(m => (m.score_us === null) === (m.score_them === null))
  .refine(m => !m.scores || (m.scores[0].us === m.score_us && m.scores[0].them === m.score_them))
  .transform(m => {
    const fields = matchFields(m)
    return { ...fields, scores: m.scores ?? fields.scores }
  })

// Preview backups are arrays. Strip IDs, ownership and all other extra fields.
export const backup = z.array(z.object({
  name: required,
  date: z.iso.date(),
  event: z.enum(['혼복', '여복', '남복', '여단', '남단']),
  category: z.string(),
  placement: required,
  scope: z.enum(['전국', '지역']).nullable(),
  partner: z.string().nullable(),
  non_promotion: z.boolean().default(false),
  team_name: z.string().trim().nullish().transform(value => value || null),
  venue: z.string().nullable(),
  matches: z.array(game),
})).min(1)
