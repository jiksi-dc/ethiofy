import { NextRequest } from 'next/server'
import { sessionUser, serviceDb } from '../_lib/session'
import { mailOwner } from '../_lib/mail'

const MAX_BYTES = 8 * 1024 * 1024
const ID_TYPES = ['National ID (Fayda)', 'Kebele ID', 'Passport', 'Driving licence']
const json = (b: any, status = 200) => Response.json(b, { status })

// Real image type from the file's first bytes; the file name and the type the browser sends are not trusted.
function sniff(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' }
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ext: 'png', mime: 'image/png' }
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp' }
  if (buf.length > 12 && buf.toString('ascii', 4, 8) === 'ftyp') return { ext: 'heic', mime: 'image/heic' }
  return null
}

// GET /api/verify — the signed-in member's own verification status.
export async function GET() {
  const user = await sessionUser()
  const db = serviceDb()
  if (!user || !db) return json({ status: 'none' })
  const { data } = await db.from('verifications').select('status, id_type, note, phone_verified, submitted_at, decided_at').eq('user_id', user.id).maybeSingle()
  return json(data ? data : { status: 'none' })
}

// POST /api/verify — submit an ID document photo and a selfie for review.
// The two photos go to private storage that only the Ethiofy team can open, and are deleted once reviewed.
export async function POST(req: NextRequest) {
  const user = await sessionUser()
  if (!user) return json({ error: 'Please sign in first.' }, 401)
  const db = serviceDb()
  if (!db) return json({ error: 'Not available right now. Please try again shortly.' }, 503)

  const { data: cur } = await db.from('verifications').select('status, id_path, selfie_path').eq('user_id', user.id).maybeSingle()
  if (cur?.status === 'approved') return json({ error: 'Your identity is already verified.' }, 400)
  if (cur?.status === 'pending') return json({ error: 'Your documents are already being reviewed.' }, 400)

  let form: FormData
  try { form = await req.formData() } catch { return json({ error: 'Could not read the upload. Please try again.' }, 400) }
  const idType = String(form.get('id_type') || '')
  if (!ID_TYPES.includes(idType)) return json({ error: 'Please choose the type of ID.' }, 400)
  const files: Record<string, { buf: Buffer; ext: string; mime: string }> = {}
  for (const key of ['id', 'selfie']) {
    const f = form.get(key)
    if (!(f instanceof File) || !f.size) return json({ error: key === 'id' ? 'Please add a photo of your ID.' : 'Please add a selfie.' }, 400)
    if (f.size > MAX_BYTES) return json({ error: 'Each photo must be under 8 MB.' }, 400)
    const buf = Buffer.from(await f.arrayBuffer())
    const kind = sniff(buf)
    if (!kind) return json({ error: 'Photos must be JPG, PNG, WEBP or HEIC.' }, 400)
    files[key] = { buf, ...kind }
  }

  const stamp = Date.now()
  const idPath = `${user.id}/id-${stamp}.${files.id.ext}`
  const selfiePath = `${user.id}/selfie-${stamp}.${files.selfie.ext}`
  const up1 = await db.storage.from('verification').upload(idPath, files.id.buf, { contentType: files.id.mime, upsert: false })
  const up2 = await db.storage.from('verification').upload(selfiePath, files.selfie.buf, { contentType: files.selfie.mime, upsert: false })
  if (up1.error || up2.error) {
    await db.storage.from('verification').remove([idPath, selfiePath])
    return json({ error: 'The photos could not be saved. Please try again.' }, 500)
  }
  // An earlier, rejected submission's photos are no longer needed.
  const old = [cur?.id_path, cur?.selfie_path].filter(Boolean) as string[]
  if (old.length) await db.storage.from('verification').remove(old)

  const { error } = await db.from('verifications').upsert({
    user_id: user.id, status: 'pending', id_type: idType, id_path: idPath, selfie_path: selfiePath,
    note: null, submitted_at: new Date().toISOString(), decided_at: null,
  }, { onConflict: 'user_id' })
  if (error) {
    await db.storage.from('verification').remove([idPath, selfiePath])
    return json({ error: 'Your request could not be saved. Please try again.' }, 500)
  }
  await mailOwner({
    subject: '[Ethiofy · Verification] A member asked to be verified',
    text: `A member submitted an ID (${idType}) and a selfie for verification.\n\nMember: ${user.email}\n\nReview it in the admin console, Verification tab.`,
  })
  return json({ ok: true, status: 'pending' })
}
