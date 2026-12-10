import { createClient } from '@supabase/supabase-js'
import { NextRequest } from 'next/server'
import { sessionUser } from '../_lib/session'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// GET /api/comments?listing_id=xxx
export async function GET(req: NextRequest) {
  const listing_id = req.nextUrl.searchParams.get('listing_id')
  if (!listing_id) return Response.json({ error: 'listing_id required' }, { status: 400 })

  const { data, error } = await supabase
    .from('listing_comments')
    .select('id, body, rating, created_at, is_seller_reply, user_id')
    .eq('listing_id', listing_id)
    .order('created_at', { ascending: true })

  if (error) return Response.json({ error: error.message }, { status: 500 })

  const comments = data || []
  const userIds = [...new Set(comments.map(c => c.user_id).filter(Boolean))]
  let nameById: Record<string, string> = {}
  if (userIds.length) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name')
      .in('id', userIds)
    nameById = Object.fromEntries((profiles || []).map(p => [p.id, p.full_name]))
  }
  const withNames = comments.map(c => ({ ...c, profiles: { full_name: nameById[c.user_id] || null } }))

  return Response.json({ comments: withNames })
}

// POST /api/comments
export async function POST(req: NextRequest) {
  // The author is always the signed-in user. A user id sent by the browser is ignored.
  const me = await sessionUser()
  if (!me) return Response.json({ error: 'Sign in to comment' }, { status: 401 })
  const user_id = me.id
  const { listing_id, body, rating: rawRating } = await req.json()
  if (!listing_id) {
    return Response.json({ error: 'listing_id required' }, { status: 400 })
  }
  const { data: target } = await supabase.from('listings').select('user_id').eq('id', listing_id).single()
  if (!target) return Response.json({ error: 'Listing not found' }, { status: 404 })
  const is_seller_reply = target.user_id === user_id
  const r = Number(rawRating)
  const rating = !is_seller_reply && r >= 1 && r <= 5 ? Math.round(r) : null
  if (!String(body || '').trim() && rating == null) {
    return Response.json({ error: 'Please write a comment first.' }, { status: 400 })
  }
  if (body && body.length > 500) {
    return Response.json({ error: 'Comment too long (max 500 chars)' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('listing_comments')
    .insert({ listing_id, body: String(body || '').trim(), user_id, is_seller_reply, rating })
    .select('id, body, rating, created_at, is_seller_reply, user_id')
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', user_id)
    .single()

  return Response.json({ comment: { ...data, profiles: { full_name: profile?.full_name || null } } })
}
