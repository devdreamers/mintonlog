'use client'

import { useState } from 'react'
import ShareButton from '@/components/ShareButton'
import { partnerAnalysisPrefix, filterQuery } from '@/lib/history'
import FilterChips from '@/components/FilterChips'
import type { Opponent } from '@/lib/opponents'
import OpponentAnalysis from './OpponentAnalysis'
import { luckyPartners, type PartnerStats } from '@/lib/partners'
import SeasonAnalysis, { TournamentRow, type SeasonEntry } from './SeasonAnalysis'

// ── Types ──────────────────────────────────────────────────────────────────
interface Summary {
  total: number
  totalMatches: number
  totalWins: number
  totalLosses: number
  winRate: number
  podiumCount: number
  podiumRate: number | null
}

interface Props {
  shared?: { title: string; path: string; locked: boolean; topPartners: ReturnType<typeof luckyPartners> }
  summary: Summary
  chartData: { label: string; value: number }[]
  avgScoreDiff: number | null
  eventBreakdown: { event: string; count: number }[]
  venueStats: { venue: string; wins: number; losses: number; total: number; winRate: number }[]
  partnerStats: PartnerStats
  filters: { years: string[]; year: string; event: string; scope: string }
  label: string
  opponentStats: Opponent[]
  seasonStats: SeasonEntry[]
}

// ── Event colors ───────────────────────────────────────────────────────────
const EVENT_COLORS: Record<string, string> = {
  여복: 'var(--chart-violet)', 혼복: '#10b981', 남복: '#3b82f6', 남단: '#f59e0b', 여단: '#ec4899',
}

// ── SVG Line Chart ─────────────────────────────────────────────────────────
function LineChart({ data }: { data: { label: string; value: number }[] }) {
  if (data.length === 0) return <p className="py-6 text-center text-sm text-caption">데이터가 없어요</p>

  const W = 320, H = 120
  const pad = { top: 20, right: 16, bottom: 28, left: 32 }
  const iW = W - pad.left - pad.right
  const iH = H - pad.top - pad.bottom
  const n = data.length

  const pts = data.map((d, i) => ({
    x: pad.left + (n === 1 ? iW / 2 : (i / (n - 1)) * iW),
    y: pad.top + (1 - d.value / 100) * iH,
    ...d,
  }))
  const polyline = pts.map((p) => `${p.x},${p.y}`).join(' ')

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      {[0, 50, 100].map((v) => {
        const y = pad.top + (1 - v / 100) * iH
        return (
          <g key={v}>
            <line x1={pad.left} y1={y} x2={W - pad.right} y2={y} stroke="var(--color-line)" strokeWidth="1" />
            <text x={pad.left - 4} y={y + 3.5} textAnchor="end" fill="var(--color-caption)" fontSize="8">
              {v}%
            </text>
          </g>
        )
      })}
      {n > 1 && (
        <polyline points={polyline} fill="none" stroke="var(--chart-violet)" strokeWidth="2" strokeLinejoin="round" />
      )}
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="4" fill="var(--chart-violet)" stroke="var(--color-surface)" strokeWidth="1.5" />
          <text x={p.x} y={p.y - 7} textAnchor="middle" fill="var(--color-body)" fontSize="8" fontWeight="600">
            {p.value}%
          </text>
          <text x={p.x} y={H - 4} textAnchor="middle" fill="var(--color-caption)" fontSize="7.5">
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  )
}

// ── SVG Donut Chart ────────────────────────────────────────────────────────
function DonutChart({ data }: { data: { label: string; count: number; color: string }[] }) {
  const total = data.reduce((s, d) => s + d.count, 0)
  if (total === 0) return null
  const R = 36, CX = 48, CY = 48, C = 2 * Math.PI * R

  const segs = data.map((d, i) => ({
    ...d,
    dash: (d.count / total) * C,
    offset: (data.slice(0, i).reduce((sum, item) => sum + item.count, 0) / total) * C,
  }))

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <svg viewBox="0 0 96 96" className="h-20 w-20 -rotate-90 shrink-0">
        {segs.map((s, i) => (
          <circle
            key={i}
            cx={CX} cy={CY} r={R}
            fill="none"
            stroke={s.color}
            strokeWidth="18"
            strokeDasharray={`${s.dash} ${C - s.dash}`}
            strokeDashoffset={-s.offset}
          />
        ))}
      </svg>
      <div className="flex min-w-0 grow basis-28 flex-col gap-1.5 text-xs">
        {segs.map(s => (
          <div key={s.label} className="flex flex-wrap items-center justify-between gap-x-1 gap-y-0.5">
            <span className="flex items-center gap-1.5 whitespace-nowrap text-secondary">
              <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
            <span className="ml-auto whitespace-nowrap tabular-nums text-muted">
              {s.count}회 ({Math.round((s.count / total) * 100)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Win rate badge ─────────────────────────────────────────────────────────
function WinRateBadge({ rate }: { rate: number | null }) {
  if (rate === null) return <span className="text-xs text-caption">-</span>
  const color = rate >= 60 ? 'text-accent' : rate >= 40 ? 'text-secondary' : 'text-loss'
  return <span className={`text-sm font-bold ${color}`}>{rate}%</span>
}

// ── Tabs ───────────────────────────────────────────────────────────────────
const TABS = ['경기분석', '시즌분석', '파트너분석', '상대분석'] as const
type Tab = (typeof TABS)[number]

// ── Main component ─────────────────────────────────────────────────────────
export default function StatsClient({
  summary, chartData, avgScoreDiff, eventBreakdown,
  venueStats, partnerStats, opponentStats, seasonStats, filters, label, shared,
}: Props) {
  const [activeTab, setTab] = useState<Tab>('경기분석')
  const tab = shared ? '경기분석' : activeTab
  const query = partnerAnalysisPrefix + filterQuery(filters).toString()

  const topPartners = shared ? shared.topPartners : luckyPartners(partnerStats)
  const donutData = eventBreakdown.map((e) => ({
    label: e.event,
    count: e.count,
    color: EVENT_COLORS[e.event] ?? '#94a3b8',
  }))

  return (
    <main>
      {/* ── Summary cards ── */}
      <div className="bg-header px-5 pb-8 pt-6">
        {shared && <h1 className="mb-3 text-xl font-bold text-white [overflow-wrap:anywhere]">{shared.title}</h1>}
        <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-caption">{label} 통계</p>
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: '총 참가대회', value: `${summary.total}회` },
            { label: '총 경기수', value: `${summary.totalMatches}경기` },
            {
              label: '전체 승률', value: `${summary.winRate}%`,
              detail: `${summary.totalWins}승 ${summary.totalLosses}패`,
            },
            {
              label: '입상률',
              value: summary.podiumRate === null ? '—' : `${summary.podiumRate}%`,
              detail: summary.total ? `${summary.total}회 중 ${summary.podiumCount}회 입상` : '참가 기록 없음',
            },
          ].map(({ label, value, detail }) => (
            <div key={label} className="rounded-xl bg-white/10 px-4 py-3">
              <p className="text-xs text-caption">{label}</p>
              <p className="mt-1 text-xl font-bold text-white">{value}</p>
              {detail && <p className="mt-1 break-keep text-xs text-gray-300">{detail}</p>}
            </div>
          ))}
        </div>
      </div>

      {shared?.locked ? (
        <p className="bg-surface px-5 py-3 text-sm font-semibold text-accent">
          {label} <span className="ml-2 text-xs font-normal text-muted">공유 조건 고정</span>
        </p>
      ) : <FilterChips {...filters} sharedPath={shared?.path} />}

      {/* ── Tabs ── */}
      {!shared && (
        <div className="sticky top-0 z-10 flex border-b border-line bg-surface">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 py-3 text-xs font-semibold transition-colors ${
                tab === t
                  ? 'border-b-2 border-accent text-accent'
                  : 'text-muted hover:text-body'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      <div className="mx-auto max-w-lg px-5 pb-24 pt-5 flex flex-col gap-4">

        {/* ══════════════════════════════════════════ 경기분석 */}
        {tab === '경기분석' && (
          <>
            {!shared && (
              <div className="flex items-center justify-between gap-2">
                <h1 className="break-keep text-sm font-semibold text-strong">{label} 경기분석</h1>
                <ShareButton key={query} query={query} />
              </div>
            )}
            {/* 승률 변화 추이 */}
            <div className="rounded-2xl bg-surface p-4 shadow-sm">
              <p className="mb-1 font-semibold text-strong">승률 변화 추이</p>
              <p className="mb-3 text-xs text-caption">최근 {chartData.length}개 대회의 경기 승률</p>
              <LineChart data={chartData} />
            </div>

            {/* 평균 득점차 + 종목 비율 */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-3">
              <div className="rounded-2xl bg-surface p-4 shadow-sm">
                <p className="text-xs text-caption">평균 득점차</p>
                {avgScoreDiff !== null ? (
                  <>
                    <p className={`mt-2 text-3xl font-bold ${avgScoreDiff >= 0 ? 'text-accent' : 'text-loss'}`}>
                      {avgScoreDiff > 0 ? '+' : ''}{avgScoreDiff}
                      <span className="text-base font-normal text-muted"> 점</span>
                    </p>
                    <p className="mt-1 text-xs text-caption">
                      {avgScoreDiff >= 0 ? '평균적으로 앞섬' : '평균적으로 뒤짐'}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-caption">데이터 없음</p>
                )}
              </div>
              <div className="rounded-2xl bg-surface p-4 shadow-sm">
                <p className="mb-2 text-xs text-caption">종목 비율</p>
                {donutData.length > 0 ? (
                  <DonutChart data={donutData} />
                ) : (
                  <p className="text-sm text-caption">데이터 없음</p>
                )}
              </div>
            </div>

            {/* 행운의 체육관 */}
            {venueStats.length > 0 && (
              <div className="rounded-2xl bg-surface p-4 shadow-sm">
                <div className="mb-3 flex items-center gap-2">
                  <span className="text-base">📍</span>
                  <p className="font-semibold text-strong">행운의 체육관</p>
                </div>
                <div className="flex flex-col gap-2">
                  {venueStats.slice(0, 3).map((v, i) => (
                    <div key={v.venue} className="flex items-center justify-between rounded-xl bg-inset px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}</span>
                        <div>
                          <p className="text-sm font-semibold text-strong">{v.venue}</p>
                          <p className="text-xs text-caption">{v.wins}승 {v.losses}패</p>
                        </div>
                      </div>
                      <WinRateBadge rate={v.winRate} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(shared ? topPartners.length : partnerStats.length) > 0 && (
              <section className="rounded-2xl bg-surface p-4 shadow-sm">
                <h2 className="mb-3 font-semibold text-strong">🤝 행운의 파트너</h2>
                {!topPartners.length && <p className="text-sm text-muted">함께 입상한 파트너가 아직 없어요.</p>}
                <ol className="space-y-2">
                  {topPartners.map((p, i) => (
                    <li key={p.partner} className="flex items-center gap-2 rounded-xl bg-inset px-3 py-2.5">
                      <span>{['🥇', '🥈', '🥉'][i]}</span>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-semibold text-strong">{p.partner}</p>
                        <p className="text-xs text-muted">{p.total}회 출전 · {p.count}회 입상</p>
                      </div>
                      <span className="shrink-0 text-sm font-bold text-accent">입상률 {p.podiumRate}%</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </>
        )}

        {/* ══════════════════════════════════════════ 시즌분석 */}
        {tab === '시즌분석' && <SeasonAnalysis entries={seasonStats} />}

        {/* ══════════════════════════════════════════ 파트너분석 */}
        {tab === '파트너분석' && (
          <div className="rounded-2xl bg-surface p-4 shadow-sm">
            <p className="mb-3 font-semibold text-strong">파트너별 전적</p>
            {partnerStats.length === 0 ? (
              <p className="py-6 text-center text-sm text-caption">파트너 정보가 없어요</p>
            ) : (
              <div className="flex flex-col gap-2">
                {partnerStats.map(p => (
                  <details key={p.partner} className="group rounded-xl bg-inset">
                    <summary className="cursor-pointer list-none p-3 [&::-webkit-details-marker]:hidden">
                      <div className="flex items-center justify-between gap-2 text-sm font-semibold text-strong">
                        <span className="min-w-0 break-words">{p.partner}</span>
                        <span className="shrink-0 text-xs text-muted">
                          승률 <WinRateBadge rate={p.winRate} />
                          <span aria-hidden className="ml-2 inline-block group-open:rotate-180">⌄</span>
                        </span>
                      </div>
                      <p className="mt-1 break-keep text-xs text-muted">
                        {p.rows.length}회 출전 · {p.wins}승 {p.losses}패 · 입상률 {p.podiumRate}%
                      </p>
                    </summary>
                    <p className="flex gap-4 px-3 pb-3 text-sm text-body">
                      <span>🥇 {p.medals.gold}회</span>
                      <span>🥈 {p.medals.silver}회</span>
                      <span>🥉 {p.medals.bronze}회</span>
                    </p>
                    {p.rows.map(t => <TournamentRow key={t.id} t={t} />)}
                  </details>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════ 상대분석 */}
        {tab === '상대분석' && <OpponentAnalysis data={opponentStats} />}
      </div>
    </main>
  )
}
