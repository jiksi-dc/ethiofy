import { NextRequest } from 'next/server'
import { serviceDb } from '../_lib/session'

// GET /api/seller?id=… — the public part of a member's profile: name, verified badge, member since.
// Phone number and country are never sent.
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id') || ''
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return Response.json({ profile: null }, { status: 400 })
  const db = serviceDb()
  if (!db) return Response.json({ profile: null }, { status: 503 })
  const { data } = await db.from('profiles').select('id, full_name, verified, created_at').eq('id', id).maybeSingle()
  return Response.json({ profile: data || null })
}
