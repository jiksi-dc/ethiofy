import { NextRequest } from 'next/server'
import { sessionUser, serviceDb } from '../../_lib/session'
import { VERIFY_ON } from '@/lib/features'

const MAX_BYTES = 8 * 1024 * 1024
const json = (b: any, status = 200) => Response.json(b, { status })

function sniff(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' }
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ext: 'png', mime: 'image/png' }
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp' }
  return null
}

// Checks what kind of picture this is. It does not try to work out who the person is.
async function looksLikeSelfie(base64: string, mime: string): Promise<{ ok: boolean; reason: string }> {
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY!, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: 'claude-sonnet-5-5', max_tokens: 300,
        messages: [{ role: 'user', content: [
          { type: 'image', source: { type: 'base64', media_type: mime, data: base64 } },
          { type: 'text', text: `This image was submitted as a selfie for a marketplace account. Do not identify the person or describe who they might be. Decide only whether the image is acceptable as a selfie.

Acceptable: a photograph of exactly one real person, face clearly visible and unobstructed (no sunglasses, mask or heavy shadow), reasonably sharp, appearing to be taken directly by a camera.
Not acceptable: no face; more than one person; face hidden or too small; a drawing, cartoon, avatar or computer-generated picture; a photo of a screen, of a printed picture or of an ID card; a screenshot; nudity or anything inappropriate.

Reply with JSON only: {"ok": true or false, "reason": "one short sentence for the member, saying what to fix"}` },
        ] }],
      }),
    })
    const data = await res.json()
    const text = (data?.content || []).map((c: any) => c.text || '').join('')
    const m = text.match(/\{[\s\S]*\}/)
    if (!m) return { ok: false, reason: 'The selfie could not be checked. Please try again.' }
    const v = JSON.parse(m[0])
    return { ok: v.ok === true, reason: String(v.reason || '').slice(0, 200) }
  } catch { return { ok: false, reason: 'The selfie could not be checked. Please try again.' } }
}

// POST /api/verify/selfie — the member's selfie. Checked automatically, stored privately, never shown on the site.
export async function POST(req: NextRequest) {
  if (!VERIFY_ON) return Response.json({ error: 'Verification is not available.' }, { status: 404 })
  const user = await sessionUser()
  if (!user) return json({ error: 'Please sign in first.' }, 401)
  const db = serviceDb()
  if (!db) return json({ error: 'Not available right now. Please try again shortly.' }, 503)

  // At most 6 tries a day per member.
  const bucket = `selfie:${user.id}:${new Date().toISOString().slice(0, 10)}`
  const { data: use } = await db.from('ai_usage').select('count').eq('bucket', bucket).maybeSingle()
  if ((use?.count || 0) >= 6) return json({ error: 'You have tried several times today. Please try again tomorrow.' }, 429)
  await db.from('ai_usage').upsert({ bucket, count: (use?.count || 0) + 1, updated_at: new Date().toISOString() }, { onConflict: 'bucket' })

  let form: FormData
  try { form = await req.formData() } catch { return json({ error: 'Could not read the upload. Please try again.' }, 400) }
  const f = form.get('selfie')
  if (!(f instanceof File) || !f.size) return json({ error: 'Please add a selfie.' }, 400)
  if (f.size > MAX_BYTES) return json({ error: 'The photo must be under 8 MB.' }, 400)
  const buf = Buffer.from(await f.arrayBuffer())
  const kind = sniff(buf)
  if (!kind) return json({ error: 'Please use a JPG or PNG photo.' }, 400)

  const verdict = await looksLikeSelfie(buf.toString('base64'), kind.mime)
  if (!verdict.ok) return json({ error: verdict.reason || 'This photo cannot be used as a selfie. Please take a new one.' }, 422)

  const { data: cur } = await db.from('verifications').select('user_id, profile_selfie_path').eq('user_id', user.id).maybeSingle()
  const path = `${user.id}/face-${Date.now()}.${kind.ext}`
  const up = await db.storage.from('verification').upload(path, buf, { contentType: kind.mime, upsert: false })
  if (up.error) return json({ error: 'The selfie could not be saved. Please try again.' }, 500)
  const fields = { selfie_ok: true, profile_selfie_path: path, selfie_at: new Date().toISOString() }
  const res = cur
    ? await db.from('verifications').update(fields).eq('user_id', user.id)
    : await db.from('verifications').insert({ user_id: user.id, status: 'none', ...fields })
  if (res.error) { await db.storage.from('verification').remove([path]); return json({ error: 'The selfie could not be saved. Please try again.' }, 500) }
  if (cur?.profile_selfie_path) await db.storage.from('verification').remove([cur.profile_selfie_path])
  return json({ ok: true })
}
