'use client'

import { useId, useState } from 'react'
import ShareButton from '@/components/ShareButton'
import { analysisPrefixes, filterQuery, type SharedTab } from '@/lib/history'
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
  shared?: { tab: SharedTab; title: string; path: string; locked: boolean; topPartners: ReturnType<typeof luckyPartners> }
  summary: Summary
  chartData: { label: string; value: number }[]
  avgScoreDiff: number | null
  closeMatches: { wins: number; losses: number; rate: number | null } | null
  eventBreakdown: { event: string; count: number }[]
  venueStats: { venue: string; appearances: number; wins: number; losses: number; total: number; winRate: number }[]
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
function signed(value: number) {
  return (value > 0 ? '+' : '') + value.toFixed(1)
}

function LineChart({ data }: { data: Props['chartData'] }) {
  const gradient = useId()
  if (!data.length) return <p className="py-6 text-center text-sm text-muted">점수가 기록된 경기가 없어요.</p>

  const values = data.map(d => d.value)
  const step = Math.max(1, Math.ceil(Math.max(...values.map(Math.abs)) / 3))
  const high = Math.max(1, Math.ceil(Math.max(...values) / step))
  const low = Math.min(-1, Math.floor(Math.min(...values) / step))
  const ticks = Array.from({ length: high - low + 1 }, (_, i) => (high - i) * step)
  const y = (value: number) => 18 + 110 * (high - value / step) / (high - low)
  const pts = data.map((d, i) => ({
    ...d, x: data.length === 1 ? 170 : 40 + i * 260 / (data.length - 1), y: y(d.value),
  }))
  const zero = high / (high - low)

  return (
    <svg viewBox="0 0 320 160" className="w-full" role="img"
      aria-label={data.map(d => d.label + ' ' + signed(d.value) + '점').join(', ')}>
      <defs>
        <linearGradient id={gradient} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="18" y2="128">
          <stop offset={zero} stopColor="var(--chart-violet)" />
          <stop offset={zero} stopColor="var(--color-loss)" />
        </linearGradient>
      </defs>
      {ticks.map(v => (
        <g key={v}>
          <line x1="26" x2="307" y1={y(v)} y2={y(v)} stroke={v === 0 ? 'var(--color-muted)' : 'var(--color-line)'}
            strokeDasharray={v === 0 ? '4 3' : undefined} />
          <text x="22" y={y(v) + 3} textAnchor="end" fill="var(--color-muted)" fontSize="9">{v}</text>
        </g>
      ))}
      {pts.length > 1 && <polyline points={pts.map(p => p.x + ',' + p.y).join(' ')}
        fill="none" stroke={'url(#' + gradient + ')'} strokeWidth="2.5" strokeLinejoin="round" />}
      {pts.map((p, i) => (
        <g key={i} fill={p.value < 0 ? 'var(--color-loss)' : 'var(--chart-violet)'}>
          <circle cx={p.x} cy={p.y} r="4" stroke="var(--color-surface)" strokeWidth="1.5" />
          <text x={p.x} y={p.y + (p.value < 0 ? 14 : -8)} textAnchor="middle" fontSize="10" fontWeight="600"
            stroke="var(--color-surface)" strokeWidth="3" paintOrder="stroke">{signed(p.value)}</text>
          <text x={p.x} y="156" textAnchor="middle" fill="var(--color-muted)" fontSize="9">{p.label}</text>
        </g>
      ))}
    </svg>
  )
}

function CloseMatchCard({ wins, losses, rate }: NonNullable<Props['closeMatches']>) {
  const total = wins + losses
  const message = total < 3 || rate === null ? '데이터가 부족해요'
    : rate >= 70 ? '접전에 강해요'
    : rate >= 50 ? '접전에서 우세해요'
    : rate >= 30 ? '조금만 더 집중해요' : '뒷심을 키워봐요'
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-sm">
      <p className="text-sm font-semibold text-strong">접전 승률</p>
      <p className="mt-1 text-xs text-muted">3점 차 이내 경기</p>
      <p className="mt-3 text-3xl font-bold text-accent">{rate === null ? '—' : rate + '%'}</p>
      <p className="mt-1 break-keep text-xs text-secondary">{total}경기 · {wins}승 {losses}패</p>
      <p className="mt-2 break-keep text-xs text-muted">{message}</p>
    </div>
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
  summary, chartData, avgScoreDiff, closeMatches, eventBreakdown,
  venueStats, partnerStats, opponentStats, seasonStats, filters, label, shared,
}: Props) {
  const [activeTab, setTab] = useState<Tab>('경기분석')
  const tab = shared?.tab ?? activeTab
  const query = !shared && tab !== '상대분석' ? analysisPrefixes[tab] + filterQuery(filters).toString() : null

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

        {query && (
          <div className="flex items-center justify-between gap-2">
            <h1 className="break-keep text-sm font-semibold text-strong">{label} {tab}</h1>
            <ShareButton key={query} query={query} />
          </div>
        )}

        {/* ══════════════════════════════════════════ 경기분석 */}
        {tab === '경기분석' && (
          <>
            <div className="rounded-2xl bg-surface p-4 shadow-sm">
              <h2 className="font-semibold text-strong">평균 득점차 변화 추이</h2>
              <div className="mb-3 mt-1 flex flex-wrap items-center justify-between gap-1 text-xs text-muted">
                <span>{chartData.length ? '최근 ' + chartData.length + '개 대회' : '점수 기록 기준'}</span>
                <span>전체 평균 <strong className={avgScoreDiff !== null && avgScoreDiff < 0 ? 'text-loss' : 'text-accent'}>
                  {avgScoreDiff === null ? '—' : signed(avgScoreDiff) + '점'}
                </strong></span>
              </div>
              <LineChart data={chartData} />
            </div>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-3">
              {closeMatches && <CloseMatchCard {...closeMatches} />}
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
                <h2 className="font-semibold text-strong">📍 행운의 체육관</h2>
                <p className="mb-3 mt-1 text-xs text-muted">2회 이상 출전 기준</p>
                <div className="flex flex-col gap-2">
                  {venueStats.map((v, i) => (
                    <div key={v.venue} className="flex items-center justify-between rounded-xl bg-inset px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}</span>
                        <div>
                          <p className="text-sm font-semibold text-strong">{v.venue}</p>
                          <p className="text-xs text-caption">{v.appearances}회 출전 · {v.wins}승 {v.losses}패</p>
                        </div>
                      </div>
                      <WinRateBadge rate={v.winRate} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {topPartners.length > 0 && (
              <section className="rounded-2xl bg-surface p-4 shadow-sm">
                <h2 className="font-semibold text-strong">🍀 행운의 파트너</h2>
                <p className="mb-3 mt-1 text-xs text-muted">2회 이상 출전 기준</p>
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
        {tab === '시즌분석' && <SeasonAnalysis entries={seasonStats} readOnly={!!shared} />}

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
                    {p.rows.map(t => <TournamentRow key={t.id} t={t} readOnly={!!shared} />)}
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
