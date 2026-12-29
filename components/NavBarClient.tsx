'use client'

import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'

interface Props {
  isLoggedIn: boolean
}

export default function NavBarClient({ isLoggedIn }: Props) {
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
    <nav aria-label="Main navigation" className="flex h-13 items-center justify-between bg-[#1a1a2e] px-5">
      <div className="flex items-center gap-4">
        <Link href={pathname === '/stats' ? '/' + query : '/'} className="text-lg font-bold text-white tracking-tight">
          Minton<span className="text-violet-400">Log</span>
        </Link>
        <Link
          href={'/stats' + query}
          className="rounded-lg px-3 py-1.5 text-sm text-gray-300 hover:bg-white/10 hover:text-white transition-colors"
        >
          분석
        </Link>
      </div>
      {isLoggedIn ? (
        <button
          type="button"
          onClick={handleLogout}
          className="rounded-lg bg-violet-700 px-3 py-1.5 text-sm text-white hover:bg-violet-600 transition-colors"
        >
          로그아웃
        </button>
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
