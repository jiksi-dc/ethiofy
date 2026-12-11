import { sessionUser, serviceDb } from '../_lib/session'
import { tgReady } from '../_lib/telegram'
import { VERIFY_ON } from '@/lib/features'

// GET /api/verify — the signed-in member's own verification status.
// Verified means two things are done: phone number confirmed, and a selfie on file.
export async function GET() {
  const user = await sessionUser()
  const db = serviceDb()
  const none = { phone: false, selfie: false, verified: false, phone_on: tgReady() }
  if (!VERIFY_ON || !user || !db) return Response.json(none)
  const { data } = await db.from('verifications').select('phone_verified, selfie_ok, revoked').eq('user_id', user.id).maybeSingle()
  if (!data) return Response.json(none)
  const phone = !!data.phone_verified, selfie = !!data.selfie_ok
  return Response.json({ phone, selfie, verified: phone && selfie && !data.revoked, revoked: !!data.revoked, phone_on: tgReady() })
}
