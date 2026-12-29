'use client'

import { useRouter } from 'next/navigation'
import { useContext } from 'react'
import { PreviewMode } from './RecordLink'
import { filterQuery, scopeOptions } from '@/lib/history'

interface Props {
  years: string[]
  year: string
  event: string
  scope: string
  award?: boolean
  sharedPath?: string
  localFilters?: boolean
}

function tab(active: boolean) {
  return `relative flex h-10 min-w-0 items-center justify-center rounded-lg whitespace-nowrap text-xs min-[360px]:text-sm font-semibold transition-colors focus-within:ring-2 focus-within:ring-violet-400 ${
    active ? 'bg-violet-600 text-white shadow-sm' : 'text-secondary hover:bg-surface'
  }`
}

export default function FilterChips({ years, year, event, scope, award, sharedPath, localFilters }: Props) {
  const router = useRouter()

  const analysis = award === undefined
  const preview = useContext(PreviewMode)
  const path = sharedPath ?? (preview ? (analysis ? '/preview/stats' : '/preview') : (analysis ? '/stats' : '/'))
  const isTotal = !year && !event && !scope && !award

  function navigate(url: string) {
    if (localFilters && !sharedPath) window.history.pushState(null, '', url)
    else router.push(url, { scroll: false })
  }

  function change(key: string, value: string) {
    const params = filterQuery({ year, event, scope, award })
    if (value) params.set(key, value)
    else params.delete(key)
    navigate(params.size ? path + '?' + params : path)
  }

  const dropdowns = [
    { key: 'year', label: '연도', value: year, options: years },
    { key: 'event', label: '종목', value: event, options: ['혼복', '여복', '남복'] },
    { key: 'scope', label: '구분', value: scope, options: scopeOptions },
  ]

  return (
    <div className="bg-surface px-4 pt-3">
      <div role="group" aria-label={analysis ? '분석 필터' : '대회 이력 필터'}
        className={`grid gap-1 rounded-xl bg-soft p-1 ${analysis ? 'grid-cols-4' : 'grid-cols-5'}`}>
        <button type="button" aria-pressed={isTotal}
          className={tab(isTotal)} onClick={() => navigate(path)}>
          Total
        </button>
        {dropdowns.map(({ key, label, value, options }) => (
          <label key={key} className={tab(!!value)}>
            {value || label}
            <svg aria-hidden="true" className="ml-0.5 size-3" viewBox="0 0 12 12" fill="none">
              <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <select aria-label={label} value={value} onChange={e => change(key, e.target.value)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
              <option value="">전체 {label}</option>
              {options.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
        ))}
        {!analysis && <button type="button" className={tab(award)} aria-pressed={award}
          onClick={() => change('award', award ? '' : '1')}>
          수상
        </button>}
      </div>
    </div>
  )
}
