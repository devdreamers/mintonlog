'use client'

import NameEditor from './NameEditor'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'

interface Props {
  name: string | null
}

export default function NavBarClient({ name }: Props) {
  const router = useRouter()
  const pathname = usePathname()

  const search = useSearchParams()
  const filters = new URLSearchParams()
  if (pathname === '/' || pathname === '/stats') {
    for (const key of ['year', 'event', 'scope']) {
      const value = search.get(key)
      if (value && value !== 'award') filters.set(key, value)
    }
  }
  const query = filters.size ? '?' + filters : ''

  if (pathname === '/login') return null

  async function handleLogout() {
    const supabase = createClient()
    const { error } = await supabase.auth.signOut()
    if (error) {
      console.error('Sign-out failed:', error.message)
      return
    }
    router.refresh()
  }

  return (
    <nav aria-label="Main navigation" className="flex h-13 items-center justify-between gap-2 bg-header px-3 sm:px-5">
      <div className="flex shrink-0 items-center gap-1 sm:gap-4">
        <Link href={pathname === '/stats' ? '/' + query : '/'} className="text-lg font-bold text-white tracking-tight">
          Minton<span className="text-violet-400">Log</span>
        </Link>
        {!pathname.startsWith('/s/') && (
          <Link
            href={'/stats' + query}
            className="rounded-lg px-1 sm:px-3 py-1.5 text-sm text-gray-300 hover:bg-white/10 hover:text-white transition-colors"
          >
            분석
          </Link>
        )}
      </div>
      {name ? (
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <NameEditor name={name} />
          <button
            type="button"
            onClick={handleLogout}
            className="shrink-0 rounded-lg bg-violet-700 px-3 py-1.5 text-sm text-white hover:bg-violet-600 transition-colors"
          >
            로그아웃
          </button>
        </div>
      ) : (
        <Link
          href="/login"
          className="rounded-lg bg-violet-700 px-3 py-1.5 text-sm text-white hover:bg-violet-600 transition-colors"
        >
          로그인
        </Link>
      )}
    </nav>
  )
}
