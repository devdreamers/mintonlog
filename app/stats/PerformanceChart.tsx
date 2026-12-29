import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { TREND_PAGE_SIZE, type matchAnalysis } from '@/lib/matchAnalysis'

export type Trend = ReturnType<typeof matchAnalysis>['analysis']['chartData']

export function signed(value: number) {
  return (value > 0 ? '+' : '') + value.toFixed(1)
}

export default function PerformanceChart({ data, yearly, avgScoreDiff }: {
  data: Trend; yearly: boolean; avgScoreDiff: number | null
}) {
  const [offset, setOffset] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  const last = yearly ? 0 : Math.max(0, data.length - TREND_PAGE_SIZE)
  const start = last - Math.min(last, Math.round(offset))
  const end = Math.min(data.length, start + TREND_PAGE_SIZE)

  function move(direction: number) {
    const next = Math.max(0, Math.min(last, start + direction))
    const el = track.current
    if (el) el.scrollLeft = next * (el.scrollWidth - el.clientWidth) / last
    setOffset(last - next)
  }

  // The native scroll layer handles touch, trackpads and snapping. The SVG
  // draws the same window for both the live chart and the saved image.
  useLayoutEffect(() => {
    const el = track.current
    if (!el || !last) return
    el.scrollLeft = el.scrollWidth - el.clientWidth
  }, [last])

  return (
    <section className="rounded-2xl bg-surface p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 className="font-semibold text-strong">{yearly ? '연도별' : '대회별'} 경기력 추이</h2>
        {last > 0 && (
          <div className="-my-1 flex items-center gap-1 text-accent">
            <button type="button" aria-label="이전 대회 보기" disabled={start === 0}
              className="grid size-9 place-items-center rounded-full bg-accent-panel disabled:opacity-30"
              onClick={() => move(-1)}>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
                <path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button type="button" aria-label="다음 대회 보기" disabled={start === last}
              className="grid size-9 place-items-center rounded-full bg-accent-panel disabled:opacity-30"
              onClick={() => move(1)}>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
                <path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        )}
      </div>
      <div className="mb-3 mt-1 flex flex-wrap items-center justify-between gap-1 text-xs text-muted">
        <span aria-live="polite">
          {yearly || !data.length ? '점수 기록 기준' : start === last
            ? '최근 ' + (end - start) + '개 대회'
            : '전체 ' + data.length + '개 중 ' + (start + 1) + '–' + end + '번째'}
        </span>
        <span>전체 평균 득점차 <strong className={avgScoreDiff !== null && avgScoreDiff < 0 ? 'text-loss' : 'text-accent'}>
          {avgScoreDiff === null ? '—' : signed(avgScoreDiff) + '점'}
        </strong></span>
      </div>
      <Plot data={data} yearly={yearly} first={Math.max(0, last - offset)} track={track}
        onScrollPosition={position => setOffset(last - position)} />
    </section>
  )
}

function Plot({ data, yearly, first, track, onScrollPosition }: {
  data: Trend; yearly: boolean; first: number
  track: React.RefObject<HTMLDivElement | null>
  onScrollPosition: (position: number) => void
}) {
  const [active, setActive] = useState<number | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const tipId = useId()
  useEffect(() => {
    if (active === null) return
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setActive(null)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setActive(null)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [active])

  if (!data.length) return <p className="py-6 text-center text-sm text-muted">점수가 기록된 경기가 없어요.</p>

  const scrollable = yearly && data.length > 6
  const values = data.map(d => d.value)
  const step = Math.max(1, Math.ceil(Math.max(...values.map(Math.abs)) / 3))
  const high = Math.max(1, Math.ceil(Math.max(...values) / step))
  const low = Math.min(-1, Math.floor(Math.min(...values) / step))
  const ticks = Array.from({ length: high - low + 1 }, (_, i) => (high - i) * step)
  const y = (v: number) => 22 + 132 * (high - v / step) / (high - low)
  const rateY = (v: number) => 22 + 132 * (1 - v / 100)
  const zero = y(0)
  const count = yearly ? data.length : Math.min(data.length, TREND_PAGE_SIZE)
  const column = 260 / count
  const barWidth = Math.min(28, column * 0.75)
  const from = Math.floor(first)
  const points = data.slice(from, Math.ceil(first) + count).map((d, i) => ({
    ...d, x: 24 + (from + i - first + 0.5) * column, bar: y(d.value), line: rateY(d.winRate),
  }))
  const point = active === null ? null : points[active - from]
  const info = point?.details
  const mint = 'text-teal-700 dark:text-teal-300'
  return (
    <div ref={root} className="relative" onMouseLeave={() => setActive(null)}>
      <div className="mb-1 flex justify-between text-xs font-medium">
        <span className="flex items-center gap-1 text-secondary">
          <span className="h-3 w-2 rounded-sm bg-accent" />득점차 (점)
        </span>
        <span className={'flex items-center gap-1 ' + mint}>
          <span className="h-0.5 w-4 bg-teal-500" />승률 (%)
        </span>
      </div>
      <div className={scrollable ? 'relative overflow-x-auto' : 'relative'}>
        <svg viewBox="0 0 320 198" className="w-full"
          style={scrollable ? { minWidth: data.length * 52 } : undefined}
          aria-label={(yearly ? '연도별' : '대회별') + ' 평균 득점차와 승률'} role="img">
          {ticks.map(v => (
            <g key={v}>
              <line x1="24" x2="284" y1={y(v)} y2={y(v)} stroke={v ? 'var(--color-line)' : 'var(--color-muted)'} />
              <text x="19" y={y(v)+3} textAnchor="end" fill="var(--color-muted)" fontSize="9">{v}</text>
            </g>
          ))}
          {[0, 25, 50, 75, 100].map(rate => (
            <text key={rate} x="290" y={rateY(rate)+3} fontSize="9" className={mint} fill="currentColor">{rate}%</text>
          ))}
          <svg x="24" width="260" height="198" viewBox="24 0 260 198" overflow="hidden">
            {points.map((p, i) => (
              <rect key={i} x={p.x - barWidth / 2} y={Math.min(zero,p.bar)} width={barWidth} rx="3"
                height={Math.abs(zero-p.bar)} fill={p.value < 0 ? 'var(--color-loss)' : 'var(--chart-violet)'}
                opacity={active === from + i ? 0.85 : 0.55} />
            ))}
            {points.length > 1 && <polyline points={points.map(p => p.x + ',' + p.line).join(' ')}
              fill="none" stroke="var(--color-teal-500)" strokeWidth="2.5" strokeLinejoin="round" />}
            {points.map((p, i) => {
              // Place the values on opposite sides when the two series meet.
              const above = p.line <= p.bar
              return (
                <g key={i} textAnchor="middle" fontSize="10.5" fontWeight="600">
                  <circle cx={p.x} cy={p.line} r="4" fill="var(--color-teal-500)" stroke="var(--color-surface)" strokeWidth="1.5" />
                  <g fontSize="9" fontWeight="300" stroke="var(--color-surface)" strokeWidth="3" paintOrder="stroke">
                    <text x={p.x} y={p.line + (above ? -9 : 15)} className={mint} fill="currentColor">{p.winRate}%</text>
                    <text x={p.x} y={p.bar + (above ? 14 : -7)} fill={p.value < 0 ? 'var(--color-loss)' : 'var(--chart-violet)'}>{signed(p.value)}</text>
                  </g>
                  <text x={p.x} y="189" fill={active === from + i ? 'var(--chart-violet)' : 'var(--color-secondary)'}>{p.label}</text>
                </g>
              )
            })}
          </svg>
        </svg>
        {!yearly && (
          <div ref={track} className="absolute inset-y-0 flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
            style={{ left: '7.5%', width: '81.25%' }}
            onScroll={e => {
              const el = e.currentTarget
              const range = el.scrollWidth - el.clientWidth
              if (range <= 0) return
              const position = Math.max(0, Math.min(1, el.scrollLeft / range)) * (data.length - count)
              // Account for subpixel rounding at native snap points.
              const nearest = Math.round(position)
              onScrollPosition(Math.abs(position - nearest) * el.clientWidth / count < 1 ? nearest : position)
              setActive(null)
            }}>
            {data.map((p, i) => p.details && (
              <button key={i} type="button" aria-label={p.details.date + ' ' + p.details.name + ' 대회 정보'}
                aria-describedby={active === i ? tipId : undefined}
                className="shrink-0 snap-start rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                style={{ width: 100 / count + '%' }}
                onPointerEnter={e => { if (e.pointerType === 'mouse') setActive(i) }}
                onFocus={() => setActive(i)} onBlur={() => setActive(null)} onClick={() => setActive(i)} />
            ))}
          </div>
        )}
        {point && info && (
          <div role="tooltip" id={tipId}
            className="pointer-events-none absolute bottom-[14%] z-10 w-56 max-w-full rounded-xl bg-gray-900 p-3 text-xs leading-relaxed text-gray-200 shadow-lg ring-1 ring-white/20"
            style={{ left: 'clamp(0px, calc(' + point.x / 3.2 + '% - 7rem), max(0px, 100% - 14rem))' }}>
            <p className="break-words text-sm font-bold text-white">{info.name}</p>
            <p>{[info.date, info.event, info.category, info.scope].filter(Boolean).join(' · ')}</p>
            <p>{info.placement || '성적 미입력'} · {info.wins}승 {info.losses}패</p>
            <p className="mt-1 font-semibold text-white">평균 득점차 {signed(point.value)}점 · 승률 {point.winRate}%</p>
          </div>
        )}
      </div>
    </div>
  )
}
