import { createHash } from 'crypto'

// The bot's key lives only in the server settings (TELEGRAM_BOT_TOKEN).
export const tgToken = () => process.env.TELEGRAM_BOT_TOKEN || ''
export const tgReady = () => !!tgToken()

// Telegram sends this value back with every message, so the server knows a message really came from Telegram.
// It is derived from keys the server already holds, so nothing extra has to be stored.
export const tgSecret = () => createHash('sha256').update('tg-webhook|' + tgToken() + '|' + (process.env.SUPABASE_SERVICE_ROLE_KEY || '')).digest('hex').slice(0, 48)

export async function tg(method: string, payload: any = {}): Promise<any> {
  try {
    const r = await fetch(`https://api.telegram.org/bot${tgToken()}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    })
    return await r.json()
  } catch { return { ok: false } }
}

let cachedName = ''
export async function tgBotName(): Promise<string> {
  if (cachedName) return cachedName
  const me = await tg('getMe')
  cachedName = me?.result?.username || ''
  return cachedName
}
