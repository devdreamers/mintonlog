import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const link = searchParams.get('link')
  const linking = link === 'google' || link === 'kakao'
  const retry = new URL(linking ? '/?linkResult=failed' : '/login?error=oauth', origin)
  const next = searchParams.get('next') ?? '/'
  const safeNext = next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : '/'
  if (!linking && safeNext !== '/') retry.searchParams.set('next', safeNext)

  if (!code || searchParams.has('error')) return NextResponse.redirect(retry)

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) return NextResponse.redirect(retry)
  if (linking) return NextResponse.redirect(new URL('/?linkResult=' + link, origin))
  return NextResponse.redirect(`${origin}${safeNext}`)
}
