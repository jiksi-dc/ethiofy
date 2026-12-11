import { NextRequest } from 'next/server'
import { serviceDb } from '../_lib/session'

// GET /api/seller?id=… — the public part of a member's profile: name and member since.
// Phone number and country are never sent.
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id') || ''
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return Response.json({ profile: null }, { status: 400 })
  const db = serviceDb()
  if (!db) return Response.json({ profile: null }, { status: 503 })
  const { data } = await db.from('profiles').select('id, full_name, created_at').eq('id', id).maybeSingle()
  let verified = false
  if (data) {
    const { data: v } = await db.from('verifications').select('status').eq('user_id', id).maybeSingle()
    verified = v?.status === 'approved'
  }
  return Response.json({ profile: data ? { ...data, verified } : null })
}
