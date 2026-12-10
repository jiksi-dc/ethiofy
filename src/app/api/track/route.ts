import { createHash } from 'crypto'
import { serviceDb, sessionUser } from '../_lib/session'
import { SAMPLE_OWNER_ID } from '@/lib/samples'

// Counts visits and searches for the owner's Growth page.
// Stores only daily totals: no names, emails or internet addresses.
const PER_VISITOR_PER_HOUR = 120

export async function POST(req: Request) {
  try {
    const { kind, query, results } = await req.json()
    const db = serviceDb()
    if (!db) return Response.json({ ok: false })

    // The owner's own browsing is not counted.
    const me = await sessionUser()
    if (me && me.id === SAMPLE_OWNER_ID) return Response.json({ ok: false })

    // A per-visitor hourly cap, so nobody can flood the counters.
    const hour = new Date().toISOString().slice(0, 13)
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
    const who = createHash('sha256').update(ip + '|' + (process.env.SUPABASE_SERVICE_ROLE_KEY || '')).digest('hex').slice(0, 24)
    const bucket = `track:${who}:${hour}`
    const { data: used } = await db.from('ai_usage').select('count').eq('bucket', bucket).maybeSingle()
    if ((used?.count || 0) >= PER_VISITOR_PER_HOUR) return Response.json({ ok: false })
    await db.from('ai_usage').upsert({ bucket, count: (used?.count || 0) + 1, updated_at: new Date().toISOString() })

    if (kind === 'visit') {
      await db.rpc('bump_stat', { p_kind: 'visit', p_key: '' })
    } else if (kind === 'search') {
      const q = String(query || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 60)
      if (q.length < 3) return Response.json({ ok: false })
      await db.rpc('bump_stat', { p_kind: 'search', p_key: q })
      if (Number(results) === 0) await db.rpc('bump_stat', { p_kind: 'search_none', p_key: q })
    } else {
      return Response.json({ ok: false })
    }
    return Response.json({ ok: true })
  } catch {
    return Response.json({ ok: false })
  }
}
