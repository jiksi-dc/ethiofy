import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import createMiddleware from 'next-intl/middleware'

const intlMiddleware = createMiddleware({
  locales: ['en', 'am', 'ar', 'fr'],
  defaultLocale: 'en',
  localePrefix: 'as-needed'
})

export async function middleware(req: NextRequest) {
  let supabaseResponse = NextResponse.next({ request: req })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return req.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request: req })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options))
        },
      },
    }
  )

  await supabase.auth.getUser()

  const res = intlMiddleware(req)
  // Pass a renewed sign-in on to the browser, so the server keeps recognising the visitor.
  supabaseResponse.cookies.getAll().forEach(c => res.cookies.set(c))
  // A language redirect depends on the visitor's current language choice, so the browser must not
  // remember it. A remembered redirect sent visitors pressing Back to a language they had left.
  if (res.headers.get('location')) res.headers.set('Cache-Control', 'no-store')
  return res
}

export const config = {
  matcher: ['/((?!api|auth|_next|_vercel|.*\\..*).*)']
}
