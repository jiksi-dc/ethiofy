import { createClient as createServiceClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'

// Owner-only admin API. Every request is checked on the server against the
// signed-in session, then runs with the service-role key so the owner can see
// and manage everything (other sellers' listings, reports, payments, users).
const OWNER_ID = 'f4e58c4a-8753-4967-a60b-fb89b0094807'

export const dynamic = 'force-dynamic'

const json = (body: any, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

async function ownerOrNull() {
  const cookieStore = await cookies()
  const auth = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll() { return cookieStore.getAll() }, setAll() {} } }
  )
  const { data: { user } } = await auth.auth.getUser()
  return user && user.id === OWNER_ID ? user : null
}

function service() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) return null
  return createServiceClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export async function GET() {
  const owner = await ownerOrNull()
  if (!owner) return json({ error: 'forbidden' }, 403)
  const db = service()
  if (!db) return json({ error: 'service_key_missing' }, 500)

  const [l, r, b, m, p, g] = await Promise.all([
    db.from('listings').select('*').order('created_at', { ascending: false }).limit(2000),
    db.from('reports').select('*').order('created_at', { ascending: false }).limit(1000),
    db.from('boost_payments').select('*').order('created_at', { ascending: false }).limit(1000),
    db.from('moderation_log').select('*').order('created_at', { ascending: false }).limit(1000),
    db.from('profiles').select('id, full_name, phone, country, created_at').limit(5000),
    db.from('site_settings').select('gate_user, gate_pwd').eq('id', 1).maybeSingle(),
  ])
  // Daily totals of visits and searches for the last 90 days (Growth page).
  // Messages sent through the Contact Us and Advertise with Us forms.
  const inq = await db.from('inquiries').select('*').order('created_at', { ascending: false }).limit(1000)
  // Identity verification requests. Photos of requests still waiting get a link that works for one hour.
  const ver = await db.from('verifications').select('*').order('submitted_at', { ascending: false }).limit(1000)
  const verifications = await Promise.all((ver.data || []).map(async (v: any) => {
    if (v.status !== 'pending') return { ...v, id_url: null, selfie_url: null }
    const [a, b2] = await Promise.all([
      v.id_path ? db.storage.from('verification').createSignedUrl(v.id_path, 3600) : null,
      v.selfie_path ? db.storage.from('verification').createSignedUrl(v.selfie_path, 3600) : null,
    ])
    return { ...v, id_url: a?.data?.signedUrl || null, selfie_url: b2?.data?.signedUrl || null }
  }))
  const st = await db.from('site_stats').select('day, kind, key, count').gte('day', new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10)).limit(20000)

  // Accounts (email, sign-in, ban state) live in Supabase Auth.
  const users: any[] = []
  try {
    for (let page = 1; page <= 10; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 })
      if (error || !data?.users?.length) break
      for (const u of data.users as any[]) {
        users.push({
          id: u.id,
          email: u.email || null,
          phone: u.phone || null,
          created_at: u.created_at,
          last_sign_in_at: u.last_sign_in_at || null,
          banned_until: u.banned_until || null,
          name: u.user_metadata?.full_name || u.user_metadata?.name || null,
        })
      }
      if (data.users.length < 1000) break
    }
  } catch {}

  return json({
    owner_id: OWNER_ID,
    listings: l.data || [],
    reports: r.data || [],
    boosts: b.data || [],
    modlog: m.data || [],
    modlog_ready: !m.error,
    stats: st.data || [],
    inquiries: inq.data || [],
    verifications,
    verifications_ready: !ver.error,
    stats_ready: !st.error,
    profiles: p.data || [],
    users,
    gate: g.data || null,
    server_time: new Date().toISOString(),
  })
}

export async function POST(req: NextRequest) {
  const owner = await ownerOrNull()
  if (!owner) return json({ error: 'forbidden' }, 403)
  const db = service()
  if (!db) return json({ error: 'service_key_missing' }, 500)

  let body: any = {}
  try { body = await req.json() } catch {}
  const action = String(body.action || '')
  const ids: string[] = Array.isArray(body.ids) ? body.ids.filter((x: any) => typeof x === 'string').slice(0, 500) : []

  try {
    // A throwaway account for testing the site as an ordinary member. Only addresses that start with
    // "qa-test-" can be created or signed into this way, and it sends no email.
    if (action === 'qa_account') {
      const email = `qa-test-${Date.now()}@ethiofy.com`
      const { error: cErr } = await db.auth.admin.createUser({ email, email_confirm: true, user_metadata: { first_name: 'QA', last_name: 'Test' } })
      if (cErr) throw cErr
      const { data: link, error: lErr } = await db.auth.admin.generateLink({ type: 'magiclink', email })
      if (lErr) throw lErr
      const hash = (link as any)?.properties?.hashed_token
      if (!hash) return json({ error: 'no sign-in link' }, 500)
      return json({ ok: true, email, path: `/auth/confirm?token_hash=${encodeURIComponent(hash)}&type=magiclink&next=/dashboard` })
    }

    if (action === 'feature') {
      if (!ids.length) return json({ error: 'ids required' }, 400)
      const { error } = await db.from('listings').update({ is_featured: !!body.value }).in('id', ids)
      if (error) throw error
      return json({ ok: true })
    }

    if (action === 'status') {
      const status = String(body.status || '')
      if (!ids.length || !['active', 'hidden', 'expired', 'sold'].includes(status)) return json({ error: 'bad request' }, 400)
      const { error } = await db.from('listings').update({ status }).in('id', ids)
      if (error) throw error
      return json({ ok: true })
    }

    if (action === 'delete') {
      if (!ids.length) return json({ error: 'ids required' }, 400)
      const { error } = await db.from('listings').delete().in('id', ids)
      if (error) throw error
      return json({ ok: true })
    }

    if (action === 'ban' || action === 'unban') {
      const userId = String(body.user_id || '')
      if (!userId) return json({ error: 'user_id required' }, 400)
      if (userId === OWNER_ID) return json({ error: 'The owner account cannot be banned.' }, 400)
      const { error } = await db.auth.admin.updateUserById(userId, {
        ban_duration: action === 'ban' ? '876000h' : 'none',
      } as any)
      if (error) throw error
      let hidden = 0
      if (action === 'ban') {
        const { data } = await db.from('listings').update({ status: 'hidden' })
          .eq('user_id', userId).eq('status', 'active').select('id')
        hidden = data?.length || 0
      }
      return json({ ok: true, hidden })
    }

    if (action === 'comment_delete') {
      if (!ids.length) return json({ error: 'ids required' }, 400)
      const { error } = await db.from('listing_comments').delete().in('id', ids)
      if (error) throw error
      return json({ ok: true })
    }

    // Identity verification: approve or decline, then delete the two photos (they are kept only for the review).
    if (action === 'verify_approve' || action === 'verify_reject') {
      const userId = String(body.user_id || '')
      if (!userId) return json({ error: 'user_id required' }, 400)
      const { data: v } = await db.from('verifications').select('id_path, selfie_path').eq('user_id', userId).maybeSingle()
      if (!v) return json({ error: 'not found' }, 404)
      const paths = [v.id_path, v.selfie_path].filter(Boolean) as string[]
      if (paths.length) await db.storage.from('verification').remove(paths)
      const { error } = await db.from('verifications').update({
        status: action === 'verify_approve' ? 'approved' : 'rejected',
        note: action === 'verify_reject' ? String(body.note || '').slice(0, 300) : null,
        id_path: null, selfie_path: null, decided_at: new Date().toISOString(),
      }).eq('user_id', userId)
      if (error) throw error
      return json({ ok: true })
    }
    if (action === 'verify_revoke') {
      const userId = String(body.user_id || '')
      const { error } = await db.from('verifications').delete().eq('user_id', userId)
      if (error) throw error
      return json({ ok: true })
    }

    if (action === 'report_delete') {
      if (!ids.length) return json({ error: 'ids required' }, 400)
      const { error } = await db.from('reports').delete().in('id', ids)
      if (error) throw error
      return json({ ok: true })
    }

    if (action === 'report_status') {
      const status = String(body.status || '')
      if (!ids.length || !['open', 'resolved'].includes(status)) return json({ error: 'bad request' }, 400)
      const { error } = await db.from('reports').update({ status }).in('id', ids)
      if (error) throw error
      return json({ ok: true })
    }

    if (action === 'inquiry_status') {
      const status = String(body.status || '')
      if (!ids.length || !['new', 'handled'].includes(status)) return json({ error: 'bad request' }, 400)
      const { error } = await db.from('inquiries').update({ status }).in('id', ids)
      if (error) throw error
      return json({ ok: true })
    }

    if (action === 'inquiry_delete') {
      if (!ids.length) return json({ error: 'bad request' }, 400)
      const { error } = await db.from('inquiries').delete().in('id', ids)
      if (error) throw error
      return json({ ok: true })
    }

    if (action === 'modlog_delete') {
      if (!ids.length) return json({ error: 'ids required' }, 400)
      const { error } = await db.from('moderation_log').delete().in('id', ids)
      if (error) throw error
      return json({ ok: true })
    }

    if (action === 'gate') {
      const gate_user = String(body.gate_user || '')
      const gate_pwd = String(body.gate_pwd || '')
      if (!gate_user || !gate_pwd) return json({ error: 'Both fields are required.' }, 400)
      const { error } = await db.from('site_settings')
        .update({ gate_user, gate_pwd, updated_at: new Date().toISOString() }).eq('id', 1)
      if (error) throw error
      return json({ ok: true })
    }

    // Change the owner's own sign-in email. The password stays the same.
    if (action === 'owner_email') {
      const email = String(body.email || '').trim().toLowerCase()
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Enter a valid email address.' }, 400)
      const { data, error } = await db.auth.admin.updateUserById(OWNER_ID, { email, email_confirm: true })
      if (error) throw error
      return json({ ok: true, email: data.user?.email || null })
    }

    return json({ error: 'unknown action' }, 400)
  } catch (e: any) {
    return json({ error: e?.message || 'Action failed' }, 500)
  }
}
