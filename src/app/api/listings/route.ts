import { NextRequest, NextResponse } from 'next/server'
import { sessionUser, serviceDb } from '../_lib/session'
import { approvalIsValid } from '../_lib/approval'
import { mailOwner } from '../_lib/mail'
import { SAMPLE_OWNER_ID } from '@/lib/samples'

// Creates or edits a listing. This is the only way a listing's content gets
// saved: the seller must be signed in, the text must carry a valid approval
// from the automatic check, and photos must be ones that passed the photo check.
const TEXT_FIELDS = ['subcategory', 'city', 'neighbourhood', 'address', 'make', 'model', 'year', 'mileage', 'fuel_type', 'body_type',
  'body_condition', 'mechanical_condition', 'seller_type', 'transmission', 'purpose', 'bedrooms', 'bathrooms', 'area_sqm', 'company',
  'employment_type', 'salary', 'condition', 'capacity', 'event_time', 'venue', 'website', 'organizer', 'region', 'admission_fee', 'contact_phone']
const DATE_FIELDS = ['event_date', 'event_end_date']
const CATEGORIES = ['Properties', 'Vehicles', 'Classifieds', 'Machinery', 'Jobs', 'Discover Ethiopia']

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status })

export async function POST(req: NextRequest) {
  const user = await sessionUser()
  if (!user) return bad('Sign in to post a listing.', 401)
  const db = serviceDb()
  if (!db) return bad('Posting is temporarily unavailable. Please try again shortly.', 503)

  let body: any = {}
  try { body = await req.json() } catch {}
  const row = body.row || {}
  const editId: string | null = typeof body.editId === 'string' && body.editId ? body.editId : null

  const title = String(row.title || '').trim()
  const description = String(row.description || '').trim()
  const category = String(row.category || '').trim()
  const amount = Number(row.price_amount)
  const currency = row.price_currency === 'USD' ? 'USD' : 'ETB'
  if (!title || !description || !category) return bad('Please fill in all required fields.')
  if (title.length > 200 || description.length > 6000) return bad('Title or description is too long.')
  if (!CATEGORIES.includes(category)) return bad('Unknown category.')
  if (!Number.isFinite(amount) || amount < 0) return bad('Please enter a valid price.')

  if (!approvalIsValid(body.approval, user.id, { title, description, category, price: amount })) {
    return bad('This listing has not passed the automatic check, or it changed after the check. Please submit it again.', 403)
  }

  let existing: any = null
  if (editId) {
    const { data } = await db.from('listings').select('id, user_id, image_urls').eq('id', editId).single()
    if (!data || data.user_id !== user.id) return bad('You can only edit your own listing.', 403)
    existing = data
  }

  // Photos must come from our own storage (they pass the photo check on upload), in this seller's folder,
  // or already be on the listing being edited.
  const ownPrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/listings/${user.id}/`
  const kept: string[] = Array.isArray(existing?.image_urls) ? existing.image_urls : []
  const images: string[] = Array.isArray(row.image_urls) ? row.image_urls.filter((u: any) => typeof u === 'string').slice(0, 12) : []
  if (images.some(u => !u.startsWith(ownPrefix) && !kept.includes(u))) return bad('One or more photos could not be verified. Please upload them again.')

  const clean: Record<string, any> = {
    title, description, category,
    price_amount: amount, price_currency: currency,
    price_label: `${currency} ${amount.toLocaleString('en-US')}`,
    image_urls: images,
    amenities: Array.isArray(row.amenities) ? row.amenities.filter((a: any) => typeof a === 'string').slice(0, 40).map((a: string) => a.slice(0, 80)) : [],
  }
  for (const f of TEXT_FIELDS) clean[f] = row[f] == null || String(row[f]).trim() === '' ? null : String(row[f]).slice(0, 300)
  for (const f of DATE_FIELDS) clean[f] = row[f] ? String(row[f]).slice(0, 30) : null

  if (editId) {
    const { error } = await db.from('listings').update(clean).eq('id', editId)
    if (error) return bad('Failed to save: ' + error.message, 500)
    return NextResponse.json({ id: editId })
  }
  const { data, error } = await db.from('listings').insert({ ...clean, status: 'active', user_id: user.id }).select('id').single()
  if (error) return bad('Failed to save: ' + error.message, 500)
  // Tell the owner a new ad was posted (the owner's own demo samples are skipped).
  if (user.id !== SAMPLE_OWNER_ID) {
    await mailOwner({
      subject: `[Ethiofy · New listing] ${clean.title}`,
      text: `A new ad was posted on ethiofy.com\n\nTitle: ${clean.title}\nCategory: ${clean.category}${clean.subcategory ? ' · ' + clean.subcategory : ''}\nPrice: ${clean.price_label}\nPlace: ${[clean.neighbourhood, clean.city].filter(Boolean).join(', ') || '-'}\nSeller: ${user.email || user.id}\n\nView it: https://www.ethiofy.com/listing/${data.id}\nManage it: https://www.ethiofy.com/admin`,
    })
  }
  return NextResponse.json({ id: data.id })
}

// Counts one view of an active listing. Visitors cannot write to the listings
// table themselves, so the count is recorded here.
export async function PATCH(req: NextRequest) {
  try {
    const { id } = await req.json()
    const db = serviceDb()
    if (!db || typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ ok: false })
    const { data } = await db.from('listings').select('views').eq('id', id).eq('status', 'active').single()
    if (!data) return NextResponse.json({ ok: false })
    await db.from('listings').update({ views: (data.views || 0) + 1 }).eq('id', id)
    return NextResponse.json({ ok: true })
  } catch { return NextResponse.json({ ok: false }) }
}
