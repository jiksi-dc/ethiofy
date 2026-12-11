import { NextRequest } from 'next/server'
import { sessionUser, serviceDb } from '../_lib/session'
import { mailOwner } from '../_lib/mail'

const REASONS = ['Scam or fraud', 'Harassment or abuse', 'Fake or misleading', 'Spam', 'Prohibited content', 'Other']
const json = (b: any, status = 200) => Response.json(b, { status })

// GET /api/safety — the members the signed-in user has blocked.
export async function GET() {
  const user = await sessionUser()
  const db = serviceDb()
  if (!user || !db) return json({ blocked: [] })
  const { data } = await db.from('user_blocks').select('blocked_id').eq('blocker_id', user.id)
  const ids = (data || []).map(r => r.blocked_id)
  let names: Record<string, string> = {}
  if (ids.length) {
    const { data: p } = await db.from('profiles').select('id, full_name').in('id', ids)
    names = Object.fromEntries((p || []).map(x => [x.id, x.full_name || 'Member']))
  }
  return json({ blocked: ids.map(id => ({ id, name: names[id] || 'Member' })) })
}

// POST /api/safety — block or unblock a member; report a member or a comment.
// The person acting is always the signed-in user from the session cookie.
export async function POST(req: NextRequest) {
  const user = await sessionUser()
  if (!user) return json({ error: 'Please sign in first.' }, 401)
  const db = serviceDb()
  if (!db) return json({ error: 'Not available right now. Please try again shortly.' }, 503)
  let body: any = {}
  try { body = await req.json() } catch {}
  const action = String(body.action || '')
  const target = typeof body.user_id === 'string' ? body.user_id : ''
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

  if (action === 'block' || action === 'unblock') {
    if (!uuid.test(target)) return json({ error: 'Member not found.' }, 400)
    if (target === user.id) return json({ error: 'You cannot block yourself.' }, 400)
    if (action === 'block') {
      const { error } = await db.from('user_blocks').upsert({ blocker_id: user.id, blocked_id: target }, { onConflict: 'blocker_id,blocked_id' })
      if (error) return json({ error: 'Could not block this member. Please try again.' }, 500)
    } else {
      const { error } = await db.from('user_blocks').delete().eq('blocker_id', user.id).eq('blocked_id', target)
      if (error) return json({ error: 'Could not unblock this member. Please try again.' }, 500)
    }
    return json({ ok: true })
  }

  if (action === 'report') {
    const reason = String(body.reason || '')
    if (!REASONS.includes(reason)) return json({ error: 'Please choose a reason.' }, 400)
    const details = String(body.details || '').slice(0, 1000)
    const commentId = typeof body.comment_id === 'string' && uuid.test(body.comment_id) ? body.comment_id : null
    const listingId = typeof body.listing_id === 'string' && uuid.test(body.listing_id) ? body.listing_id : null
    let reported = uuid.test(target) ? target : null
    let commentText: string | null = null
    if (commentId) {
      const { data: c } = await db.from('listing_comments').select('id, body, user_id, listing_id').eq('id', commentId).maybeSingle()
      if (!c) return json({ error: 'This comment is no longer available.' }, 404)
      commentText = String(c.body || '').slice(0, 1000)
      reported = c.user_id
    }
    if (!reported) return json({ error: 'Nothing to report.' }, 400)
    if (reported === user.id) return json({ error: 'You cannot report yourself.' }, 400)

    // At most 20 reports per member per day.
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
    const { count } = await db.from('reports').select('id', { count: 'exact', head: true }).eq('reporter_id', user.id).gte('created_at', since)
    if ((count || 0) >= 20) return json({ error: 'You have sent many reports today. Please try again tomorrow.' }, 429)

    const { error } = await db.from('reports').insert({
      listing_id: commentId ? null : listingId, reporter_id: user.id, reason, details,
      reported_user_id: reported, comment_id: commentId, comment_text: commentText,
    })
    if (error) return json({ error: 'Could not send the report. Please try again.' }, 500)
    await mailOwner({
      subject: `[Ethiofy · Report] ${commentId ? 'Comment' : 'Member'} reported: ${reason}`,
      text: `A ${commentId ? 'comment' : 'member'} was reported.\n\nReason: ${reason}\nDetails: ${details || '-'}\n${commentText ? `Comment: ${commentText}\n` : ''}\nReview it in the admin console, Reports tab.`,
    })
    return json({ ok: true })
  }

  return json({ error: 'Unknown action.' }, 400)
}
