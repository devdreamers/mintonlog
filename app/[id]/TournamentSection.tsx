'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { NonPromotionBadge, NonPromotionField } from '@/components/NonPromotion'
import ScopeField from '@/components/ScopeField'
import MedalBadge from '@/components/MedalBadge'
import type { Tournament } from '@/types'

interface EditState {
  scope: Tournament['scope']
  name: string
  date: string
  event: string
  category: string
  placement: string
  venue: string
  partner: string
  non_promotion: boolean
  team_name: string
}

const EVENTS = ['남복', '여복', '혼복', '남단', '여단']

interface Props {
  tournament: Tournament
  isLoggedIn: boolean
}

function toEditState(t: Tournament): EditState {
  return {
    non_promotion: t.non_promotion ?? false,
    scope: t.scope ?? null,
    name: t.name,
    date: t.date,
    event: t.event,
    category: t.category ?? '',
    placement: t.placement,
    venue: t.venue ?? '',
    partner: t.partner ?? '',
    team_name: t.team_name ?? '',
  }
}

export default function TournamentSection({ tournament, isLoggedIn }: Props) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [edit, setEdit] = useState<EditState>(toEditState(tournament))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    setDeleting(true)
    const supabase = createClient()
    await supabase.from('matches').delete().eq('tournament_id', tournament.id)
    const { error: err } = await supabase.from('tournaments').delete().eq('id', tournament.id)
    if (err) {
      setError('삭제에 실패했어요. 다시 시도해주세요.')
      setDeleting(false)
      return
    }
    router.push('/')
    router.refresh()
  }

  const teamAndPartner = [tournament.team_name?.trim(), tournament.partner?.trim()].filter(Boolean).join(' · ')
  const meta = [tournament.scope, tournament.event, tournament.category, tournament.venue]
    .filter(Boolean)
    .join(' · ')

  async function handleSave() {
    if (!edit.name.trim() || !edit.date || !edit.event || !edit.placement.trim()) {
      setError('필수 항목을 모두 입력해주세요.')
      return
    }
    setSaving(true)
    setError('')

    const supabase = createClient()
    const { error: err } = await supabase
      .from('tournaments')
      .update({
        ...(edit.scope !== (tournament.scope ?? null) ? { scope: edit.scope } : {}),
        name: edit.name.trim(),
        date: edit.date,
        event: edit.event,
        category: edit.category.trim(),
        placement: edit.placement.trim(),
        venue: edit.venue.trim() || null,
        partner: edit.partner.trim() || null,
        non_promotion: edit.non_promotion,
        team_name: edit.team_name.trim() || null,
      })
      .eq('id', tournament.id)

    if (err) {
      setError('저장에 실패했어요. 다시 시도해주세요.')
      setSaving(false)
      return
    }

    setSaving(false)
    setEditing(false)
    router.refresh()
  }

  function handleCancel() {
    setEdit(toEditState(tournament))
    setEditing(false)
    setError('')
  }

  return (
    <div className="mb-5 rounded-2xl bg-surface p-5 shadow-sm">
      {editing ? (
        <div className="record-form flex flex-col gap-3">
          <p className="text-sm font-semibold text-accent-strong">대회 정보 수정</p>
          {error && (
            <p className="rounded-lg bg-error-panel px-3 py-2 text-xs text-error">{error}</p>
          )}

          {/* 대회명 */}
          <input
            value={edit.name}
            onChange={(e) => setEdit({ ...edit, name: e.target.value })}
            placeholder="대회명"
            required
            className="w-full rounded-lg border border-field px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none"
          />

          <ScopeField initial={edit.scope} onChange={scope => setEdit({ ...edit, scope })} />

          <NonPromotionField initial={edit.non_promotion} onChange={non_promotion => setEdit({ ...edit, non_promotion })} />

          {/* 날짜 + 종목 */}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={edit.date}
              onChange={(e) => setEdit({ ...edit, date: e.target.value })}
              required
              className="rounded-lg border border-field px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none"
            />
            <select
              value={edit.event}
              onChange={(e) => setEdit({ ...edit, event: e.target.value })}
              required
              className="rounded-lg border border-field px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none"
            >
              <option value="">종목 선택</option>
              {EVENTS.map((ev) => (
                <option key={ev} value={ev}>{ev}</option>
              ))}
            </select>
          </div>

          {/* 나이대/급수 + 순위 */}
          <div className="grid grid-cols-2 gap-2">
            <input
              value={edit.category}
              onChange={(e) => setEdit({ ...edit, category: e.target.value })}
              placeholder="나이대/급수 (예: 30D)"
              className="rounded-lg border border-field px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none"
            />
            <input
              value={edit.placement}
              onChange={(e) => setEdit({ ...edit, placement: e.target.value })}
              placeholder="순위 (예: 1위)"
              required
              className="rounded-lg border border-field px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none"
            />
          </div>

          {/* 체육관 */}
          <input
            value={edit.venue}
            onChange={(e) => setEdit({ ...edit, venue: e.target.value })}
            placeholder="체육관 (선택)"
            className="w-full rounded-lg border border-field px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none"
          />

          {/* 파트너 */}
          <input
            value={edit.partner}
            onChange={(e) => setEdit({ ...edit, partner: e.target.value })}
            placeholder="파트너 이름 (선택)"
            className="w-full rounded-lg border border-field px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none"
          />

          <input
            value={edit.team_name}
            onChange={(e) => setEdit({ ...edit, team_name: e.target.value })}
            aria-label="우리 팀 이름 (선택)"
            placeholder="우리 팀 이름 (선택)"
            className="w-full rounded-lg border border-field px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none"
          />

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="flex-1 rounded-xl bg-violet-600 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 dark:hover:bg-violet-700 disabled:opacity-50 transition-colors"
            >
              {saving ? '저장 중...' : '저장'}
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="flex-1 rounded-xl border border-field py-2.5 text-sm text-secondary hover:bg-inset transition-colors"
            >
              취소
            </button>
          </div>
        </div>
      ) : (
        <div>
          <div className="flex items-start gap-4">
            <MedalBadge placement={tournament.placement} />
            <div className="flex-1 min-w-0">
              <h1 className="text-lg font-bold text-heading break-words">{tournament.name}</h1>
              <time dateTime={tournament.date} className="mt-0.5 text-sm text-muted">
                {new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' }).format(
                  new Date(tournament.date + 'T00:00:00')
                )}
              </time>
              {meta && <p className="mt-0.5 text-xs text-caption">{meta}</p>}
              {tournament.non_promotion && <NonPromotionBadge />}
              {teamAndPartner && (
                <p className="mt-0.5 break-words text-xs text-accent-soft">{teamAndPartner}</p>
              )}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
              <span className="text-lg font-bold text-accent">{tournament.placement}</span>
              {isLoggedIn && (
                confirmDelete ? (
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted">삭제할까요?</span>
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={deleting}
                      className="rounded-lg bg-red-500 dark:bg-red-700 px-2 py-1 text-xs text-white hover:bg-red-400 dark:hover:bg-red-800 disabled:opacity-50 transition-colors"
                    >
                      {deleting ? '…' : '확인'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      disabled={deleting}
                      className="rounded-lg border border-field px-2 py-1 text-xs text-secondary hover:bg-inset transition-colors"
                    >
                      취소
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="rounded-lg px-2 py-1 text-xs text-caption hover:bg-soft hover:text-secondary transition-colors"
                    >
                      수정
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="rounded-lg px-2 py-1 text-xs text-caption hover:bg-error-panel hover:text-loss transition-colors"
                    >
                      삭제
                    </button>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
