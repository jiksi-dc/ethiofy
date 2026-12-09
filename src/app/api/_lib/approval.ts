import { createHash, createHmac, timingSafeEqual } from 'crypto'

// After the automatic check approves a listing's text, the server hands the
// browser a signed approval. Saving a listing requires that approval, and it
// only matches the exact text that was checked, for the same user, for a short
// time. This stops anyone saving a listing that skipped or changed after the check.
const TTL_MS = 30 * 60 * 1000

export type CheckedText = { title: any; description: any; category: any; price: any }

function canonical(t: CheckedText) {
  const norm = (s: any) => String(s ?? '').replace(/\s+/g, ' ').trim()
  const price = Number(String(t.price ?? '').replace(/[^0-9.]/g, '')) || 0
  return [norm(t.title), norm(t.description), norm(t.category), String(price)].join('\u0001')
}

function sign(userId: string, exp: number, text: CheckedText) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  const digest = createHash('sha256').update(canonical(text)).digest('hex')
  return createHmac('sha256', key).update(`${userId}|${exp}|${digest}`).digest('hex')
}

export function issueApproval(userId: string, text: CheckedText): string | null {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return null
  const exp = Date.now() + TTL_MS
  return `${exp}.${sign(userId, exp, text)}`
}

export function approvalIsValid(token: any, userId: string, text: CheckedText): boolean {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || typeof token !== 'string') return false
  const [expStr, mac] = token.split('.')
  const exp = Number(expStr)
  if (!exp || !mac || exp < Date.now()) return false
  const want = sign(userId, exp, text)
  try {
    const a = Buffer.from(mac, 'hex'), b = Buffer.from(want, 'hex')
    return a.length === b.length && timingSafeEqual(a, b)
  } catch { return false }
}
