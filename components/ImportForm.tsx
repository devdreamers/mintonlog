'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { NonPromotionField } from './NonPromotion'
import type { ImportPayload } from '@/lib/import'

interface Props {
  payload: ImportPayload
}

export default function ImportForm({ payload }: Props) {
  const router = useRouter()
  const [partner, setPartner] = useState('')
  const [nonPromotion, setNonPromotion] = useState(payload.non_promotion ?? false)
  const [teamName, setTeamName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const meta = [payload.scope, payload.e, payload.c, payload.v].filter(Boolean).join(' · ')

  async function handleSave() {
    setSaving(true)
    setError('')
    const supabase = createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setError('다시 로그인해주세요.')
      setSaving(false)
      return
    }
    const { data: t, error: tErr } = await supabase
      .from('tournaments')
      .insert({
        user_id: user.id,
        ...(payload.scope ? { scope: payload.scope } : {}),
        name: payload.n,
        date: payload.d,
        event: payload.e,
        category: payload.c || '',
        placement: payload.p,
        venue: payload.v || null,
        partner: partner.trim() || null,
        non_promotion: nonPromotion,
        team_name: teamName.trim() || null,
        screenshot_url: '',
      })
      .select('id')
      .single()

    if (tErr || !t) {
      setError('저장에 실패했어요. 다시 시도해주세요.')
      setSaving(false)
      return
    }

    // Insert matches
    if (payload.m.length > 0) {
      const { error: mErr } = await supabase.from('matches').insert(
        payload.m.map((m) => ({
          tournament_id: t.id,
          round: m.r,
          result: m.re,
          scores: m.s,
          opponent_team: m.ot ?? null,
          opponent1: m.o1 ?? null,
          opponent2: m.o2 ?? null,
        }))
      )
      if (mErr) {
        setError('경기 기록 저장에 실패했어요.')
        setSaving(false)
        return
      }
    }

    router.push(`/${t.id}`)
  }

  return (
    <div className="record-form flex flex-col gap-4">
      {/* Preview card */}
      <div className="rounded-2xl bg-surface p-4 shadow-sm">
        <p className="text-sm font-bold text-heading">{payload.n}</p>
        <p className="mt-0.5 text-xs text-muted">{payload.d}{meta ? ` · ${meta}` : ''}</p>
        <p className="mt-1 text-sm font-semibold text-accent">{payload.p}</p>

        {payload.m.length > 0 && (
          <div className="mt-3 border-t border-divider pt-3 space-y-1.5">
            {payload.m.map((m, i) => {
              const score = m.s?.[0]
              const opp = [m.ot, m.o1, m.o2].filter(Boolean).join(' · ')
              return (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${
                    m.re === 'win' ? 'bg-green-500 dark:bg-green-700' : 'bg-red-400 dark:bg-red-700'
                  }`}>
                    {m.re === 'win' ? '승' : '패'}
                  </span>
                  <span className="text-body">{m.r}</span>
                  {opp && <span className="text-caption">vs {opp}</span>}
                  {score && (
                    <span className={`ml-auto font-mono font-semibold ${score.us > score.them ? 'text-success' : 'text-loss'}`}>
                      {score.us}-{score.them}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <NonPromotionField initial={nonPromotion} onChange={setNonPromotion} />

      {/* 파트너 이름 입력 */}
      <div>
        <label className="mb-1 block text-sm font-semibold text-body">
          파트너 이름 <span className="text-caption font-normal">(선택)</span>
        </label>
        <input
          value={partner}
          onChange={(e) => setPartner(e.target.value)}
          placeholder="함께 출전한 파트너 이름"
          className="w-full rounded-xl border border-field px-4 py-3 text-sm focus:border-violet-400 focus:outline-none"
        />
      </div>

      <label className="block text-sm font-semibold text-body">
        우리 팀 이름 (선택)
        <input value={teamName} onChange={e => setTeamName(e.target.value)} placeholder="예) 민턴클럽"
          className="mt-1 w-full rounded-xl border border-field px-4 py-3 font-normal focus:border-violet-400 focus:outline-none" />
      </label>

      {error && (
        <p className="rounded-xl bg-error-panel px-4 py-2 text-sm text-error">{error}</p>
      )}

      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="w-full rounded-2xl bg-violet-600 py-3.5 text-sm font-semibold text-white hover:bg-violet-500 dark:hover:bg-violet-700 disabled:opacity-50 transition-colors"
      >
        {saving ? '저장 중...' : '내 계정에 저장'}
      </button>
    </div>
  )
}
