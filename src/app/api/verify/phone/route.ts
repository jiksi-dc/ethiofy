import { randomBytes } from 'crypto'
import { sessionUser, serviceDb } from '../../_lib/session'
import { tgReady, tgBotName } from '../../_lib/telegram'
import { VERIFY_ON } from '@/lib/features'

const json = (b: any, status = 200) => Response.json(b, { status })

// POST /api/verify/phone — start confirming a phone number through the Ethiofy Telegram bot.
// Returns a link that opens the bot with a one-time code tied to this member (valid 15 minutes).
export async function POST() {
  if (!VERIFY_ON) return Response.json({ error: 'Verification is not available.' }, { status: 404 })
  const user = await sessionUser()
  if (!user) return json({ error: 'Please sign in first.' }, 401)
  const db = serviceDb()
  if (!db) return json({ error: 'Not available right now. Please try again shortly.' }, 503)
  if (!tgReady()) return json({ error: 'Phone confirmation is not switched on yet.' }, 503)
  const name = await tgBotName()
  if (!name) return json({ error: 'Phone confirmation is not available right now. Please try again shortly.' }, 503)

  const code = randomBytes(12).toString('hex')
  const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString()
  const { data: cur } = await db.from('verifications').select('user_id').eq('user_id', user.id).maybeSingle()
  const res = cur
    ? await db.from('verifications').update({ phone_code: code, phone_code_expires: expires, tg_user_id: null }).eq('user_id', user.id)
    : await db.from('verifications').insert({ user_id: user.id, status: 'none', phone_code: code, phone_code_expires: expires })
  if (res.error) return json({ error: 'Could not start. Please try again.' }, 500)
  return json({ ok: true, url: `https://t.me/${name}?start=${code}` })
}
