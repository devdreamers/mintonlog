'use client'
import { PendingLink } from './RouteLoading'

import AccountSettings from './AccountSettings'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'

interface Props {
  providers?: string[]
  name: string | null
  accountId: string | undefined
}

export default function NavBarClient({ name, accountId, providers }: Props) {
  const pathname = usePathname()

  const search = useSearchParams()
  const filters = new URLSearchParams()
  if (pathname === '/stats') {
    for (const key of ['year', 'event', 'scope']) {
      const value = search.get(key)
      if (value && value !== 'award') filters.set(key, value)
    }
  }
  const query = filters.size ? '?' + filters : ''

  if (pathname === '/login' || pathname === '/preview' || pathname.startsWith('/preview/')) return null

  return (
    <nav aria-label="Main navigation" className="flex h-13 items-center justify-between gap-2 bg-header px-3 sm:px-5">
      <Link prefetch={false} href={pathname === '/stats' ? '/' + query : '/'} className="shrink-0 text-lg font-bold text-white tracking-tight">
        <PendingLink target="home" />
        Minton <span className="text-violet-400">Log</span>
      </Link>
      {name && accountId ? (
        <AccountSettings providers={providers} linkResult={search.get('linkResult')} key={accountId} name={name} accountId={accountId} />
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
