import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname
  if (path === '/preview' || path.startsWith('/preview/')) {
    return process.env.VERCEL_ENV === 'preview' ? NextResponse.next() : new NextResponse(null, { status: 404 })
  }
  // The OAuth callback establishes its own session from the authorization code.
  if (request.nextUrl.pathname === '/auth/callback') return NextResponse.next()

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  // Authenticated: redirect /login → home
  if (user && pathname === '/login') {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    return NextResponse.redirect(url)
  }

  // Unauthenticated: redirect everything except /login, /auth/*, /s/* → /login?next=...
  if (!user && pathname !== '/login' && !pathname.startsWith('/auth') && !pathname.startsWith('/s/')) {
    const url = request.nextUrl.clone()
    const next = pathname + (request.nextUrl.search || '')
    url.pathname = '/login'
    url.search = `?next=${encodeURIComponent(next)}`
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon\\.ico$|apple-touch-icon\\.png$|minton-(?:192|512)\\.png$|manifest\\.webmanifest$).*)'],
}
