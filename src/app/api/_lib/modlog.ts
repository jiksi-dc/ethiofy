import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

// Records every automatic check (text or image) so the owner can review what
// was blocked and what was approved in the Admin Console. Never throws: a
// logging problem must not affect the check itself.
export async function logModeration(entry: {
  source: 'text' | 'image'
  approved: boolean
  reason?: string
  risk_level?: string
  flags?: string[]
  title?: string
  description?: string
  category?: string
  price?: string
  user_id?: string | null
}) {
  try {
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!key) return
    let userId = entry.user_id ?? null
    if (!userId) {
      try {
        const cookieStore = await cookies()
        const auth = createServerClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
          { cookies: { getAll() { return cookieStore.getAll() }, setAll() {} } }
        )
        const { data } = await auth.auth.getUser()
        userId = data.user?.id || null
      } catch {}
    }
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const clip = (s: any, n: number) => (s == null ? null : String(s).slice(0, n))
    await db.from('moderation_log').insert({
      source: entry.source,
      approved: entry.approved,
      reason: clip(entry.reason, 1000),
      risk_level: clip(entry.risk_level, 20),
      flags: Array.isArray(entry.flags) ? entry.flags.slice(0, 20).map(f => String(f).slice(0, 120)) : [],
      title: clip(entry.title, 300),
      description: clip(entry.description, 4000),
      category: clip(entry.category, 80),
      price: clip(entry.price, 60),
      user_id: userId,
    })
  } catch {}
}
