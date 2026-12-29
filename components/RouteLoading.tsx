'use client'

import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLinkStatus } from 'next/link'
import { usePathname } from 'next/navigation'

const messages = {
  start: 'Minton Log를 시작하는 중…',
  home: '기록을 불러오는 중…',
  stats: '경기 기록을 분석하는 중…',
  share: '공유 기록을 불러오는 중…',
}
type Target = keyof typeof messages
type Screen = { target: Target; shownAt: number; fading: boolean }
const LoadingContext = createContext<((target: Target) => () => void) | null>(null)

export function RouteLoading({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<{ target: Target }[]>([])
  const [screen, setScreen] = useState<Screen | null>(null)
  const initial = useRef(true)
  const begin = useCallback((target: Target) => {
    const task: { target: Target } = { target: initial.current ? 'start' : target }
    setPending(tasks => [...tasks, task])
    return () => setPending(tasks => tasks.filter(item => item !== task))
  }, [])

  const target = pending.at(-1)?.target
  const latest = useRef(target)
  const busy = !!target
  useLayoutEffect(() => {
    latest.current = target
    initial.current = false
  }, [target])

  // Keep the same timer when a pending link hands off to a streamed page.
  useLayoutEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    if (busy && !screen) {
      timer = setTimeout(() => {
        if (latest.current) setScreen({ target: latest.current, shownAt: performance.now(), fading: false })
      }, 300)
    } else if (busy && screen?.fading) {
      timer = setTimeout(() => setScreen({ ...screen, fading: false, shownAt: performance.now() }), 0)
    } else if (!busy && screen) {
      timer = screen.fading
        ? setTimeout(() => setScreen(null), 160)
        : setTimeout(() => setScreen({ ...screen, fading: true }), Math.max(0, 400 - (performance.now() - screen.shownAt)))
    }
    return () => clearTimeout(timer)
  }, [busy, screen])

  return (
    <LoadingContext.Provider value={begin}>
      {children}
      {screen && <LoadingScreen target={target ?? screen.target} fading={!busy && screen.fading} />}
    </LoadingContext.Provider>
  )
}

function LoadingScreen({ target, fading }: { target: Target; fading: boolean }) {
  const start = target === 'start'
  return (
    <div role="status" className={`fixed inset-x-0 bottom-0 z-[90] grid place-content-center bg-canvas text-center transition-opacity duration-[160ms] motion-reduce:transition-none ${start ? 'top-0' : 'top-13'} ${fading ? 'pointer-events-none opacity-0' : ''}`}>
      <div className="mx-auto mb-4 pt-8 text-accent" aria-hidden="true">
        <svg className="shuttle-flight" width="40" height="40" viewBox="0 0 40 40" fill="currentColor">
          <path d="M13 28h14v2a7 7 0 0 1-14 0zM13 26 4 9Q2 3 10 4l6 22zm5 0L13 5Q20 0 27 5l-5 21zm6 0 6-22q8-1 6 5l-9 17z"/>
        </svg>
      </div>
      {start && <strong className="mb-1 text-xl tracking-tight text-heading">Minton <span className="text-accent">Log</span></strong>}
      <span className="text-sm text-secondary">{messages[target]}</span>
    </div>
  )
}

function useLoading(target: Target, active: boolean) {
  const begin = useContext(LoadingContext)
  useLayoutEffect(() => {
    if (active) return begin?.(target)
  }, [active, begin, target])
}

export function PendingLink({ target }: { target: Target }) {
  const { pending } = useLinkStatus()
  useLoading(target, pending)
  return null
}

export function PendingPage() {
  const path = usePathname()
  useLoading(path === '/stats' ? 'stats' : path.startsWith('/s/') ? 'share' : 'home', true)
  return null
}
