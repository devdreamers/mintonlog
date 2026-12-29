'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

interface Props {
  query: string
}

export default function ShareButton({ query }: Props) {
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [fallback, setFallback] = useState('')

  async function handleShare() {
    setLoading(true)
    setMessage('')
    setFallback('')
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setMessage('다시 로그인해주세요.')
        return
      }
      const { error } = await supabase.from('history_shares')
        .upsert({ user_id: user.id, filters: query }, {
          onConflict: 'user_id,filters', ignoreDuplicates: true,
        })
      if (error) throw error
      const { data, error: lookupError } = await supabase.from('history_shares')
        .select('token').eq('user_id', user.id).eq('filters', query).single()
      if (lookupError || !data?.token) throw lookupError
      const url = new URL('/s/' + data.token, window.location.origin).href
      try {
        await navigator.clipboard.writeText(url)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      } catch {
        setFallback(url)
      }
    } catch {
      setMessage('공유 링크를 만들지 못했어요.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex max-w-[65%] flex-col items-end">
      <button
        type="button"
        onClick={handleShare}
        disabled={loading}
        className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-soft hover:text-body transition-colors disabled:opacity-50"
      >
        {copied ? (
          <>
            <svg className="h-4 w-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
            <span className="text-success">복사됨</span>
          </>
        ) : (
          <>
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            <span>{loading ? '…' : '공유'}</span>
          </>
        )}
      </button>
      {message && <p role="alert" className="text-xs text-error">{message}</p>}
      {fallback && (
        <label className="w-full text-xs text-muted">
          링크를 직접 복사해주세요
          <input className="w-full rounded border border-field p-1" readOnly value={fallback}
            onFocus={e => e.target.select()} />
        </label>
      )}
    </div>
  )
}
