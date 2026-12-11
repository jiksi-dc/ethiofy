import { NextRequest } from 'next/server'
import { serviceDb } from '../_lib/session'
import { tg, tgReady, tgSecret } from '../_lib/telegram'
import { VERIFY_ON } from '@/lib/features'

// POST /api/telegram — messages Telegram forwards from the Ethiofy bot.
// Step 1: the member opens the bot from the site (the link carries a one-time code) and is asked to share their number.
// Step 2: the member taps "Share my phone number"; Telegram sends the number registered to that Telegram account.
export async function POST(req: NextRequest) {
  if (!VERIFY_ON || !tgReady() || req.headers.get('x-telegram-bot-api-secret-token') !== tgSecret()) return new Response('forbidden', { status: 403 })
  const db = serviceDb()
  let u: any = {}
  try { u = await req.json() } catch {}
  const m = u.message
  if (!db || !m || !m.from || m.chat?.type !== 'private') return Response.json({ ok: true })
  const chat = m.chat.id
  const fromId = m.from.id

  const text: string = typeof m.text === 'string' ? m.text : ''
  if (text.startsWith('/start')) {
    const code = text.split(' ')[1] || ''
    const { data: row } = /^[0-9a-f]{24}$/.test(code)
      ? await db.from('verifications').select('user_id, phone_code_expires').eq('phone_code', code).maybeSingle()
      : { data: null as any }
    if (!row || !row.phone_code_expires || new Date(row.phone_code_expires).getTime() < Date.now()) {
      await tg('sendMessage', { chat_id: chat, text: 'Welcome to Ethiofy. To confirm your phone number, open ethiofy.com, go to Dashboard, Profile, Get verified, and tap "Confirm with Telegram". That link expires after 15 minutes.' })
      return Response.json({ ok: true })
    }
    await db.from('verifications').update({ tg_user_id: fromId }).eq('user_id', row.user_id)
    await tg('sendMessage', {
      chat_id: chat,
      text: 'Tap the button below to confirm your phone number with Ethiofy. Only the number of this Telegram account is shared.',
      reply_markup: { keyboard: [[{ text: 'Share my phone number', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
    })
    return Response.json({ ok: true })
  }

  if (m.contact) {
    // Only the sender's own number counts; a forwarded contact card of someone else is refused.
    if (m.contact.user_id !== fromId) {
      await tg('sendMessage', { chat_id: chat, text: 'Please use the "Share my phone number" button so your own number is sent.' })
      return Response.json({ ok: true })
    }
    const { data: row } = await db.from('verifications').select('user_id, phone_code_expires').eq('tg_user_id', fromId).not('phone_code', 'is', null).maybeSingle()
    if (!row || !row.phone_code_expires || new Date(row.phone_code_expires).getTime() < Date.now()) {
      await tg('sendMessage', { chat_id: chat, text: 'That link has expired. Please start again from ethiofy.com, Dashboard, Profile, Get verified.', reply_markup: { remove_keyboard: true } })
      return Response.json({ ok: true })
    }
    const phone = '+' + String(m.contact.phone_number || '').replace(/[^0-9]/g, '')
    await db.from('verifications').update({
      phone, phone_verified: true, phone_verified_at: new Date().toISOString(), phone_code: null, phone_code_expires: null,
    }).eq('user_id', row.user_id)
    await tg('sendMessage', { chat_id: chat, text: 'Your phone number is confirmed. You can go back to Ethiofy now.', reply_markup: { remove_keyboard: true } })
    return Response.json({ ok: true })
  }

  await tg('sendMessage', { chat_id: chat, text: 'To confirm your phone number, start from ethiofy.com: Dashboard, Profile, Get verified.' })
  return Response.json({ ok: true })
}
