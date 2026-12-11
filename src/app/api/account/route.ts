import { sessionUser, serviceDb } from '../_lib/session'
import { SAMPLE_OWNER_ID } from '@/lib/samples'

// Removes everything stored under one account, then the account itself. Returns an error message or null.
async function purge(db: any, uid: string): Promise<string | null> {

  // Photos: every upload is stored in a folder named after the user.
  try {
    for (let i = 0; i < 20; i++) {
      const { data: files } = await db.storage.from('listings').list(uid, { limit: 100 })
      if (!files || !files.length) break
      await db.storage.from('listings').remove(files.map((f: any) => `${uid}/${f.name}`))
    }
  } catch {}

  // What other people attached to this user's ads goes with the ads.
  const { data: own } = await db.from('listings').select('id').eq('user_id', uid)
  const ids = (own || []).map((l: any) => l.id)
  if (ids.length) {
    await db.from('listing_comments').delete().in('listing_id', ids)
    await db.from('saved_listings').delete().in('listing_id', ids)
    await db.from('reports').delete().in('listing_id', ids)
  }

  // What this user wrote or saved elsewhere.
  await db.from('listing_comments').delete().eq('user_id', uid)
  await db.from('saved_listings').delete().eq('user_id', uid)
  await db.from('reviews').delete().eq('reviewer_id', uid)
  await db.from('reviews').delete().eq('seller_id', uid)
  await db.from('reports').update({ reporter_id: null }).eq('reporter_id', uid)
  try {
    const { data: vf } = await db.storage.from('verification').list(uid, { limit: 100 })
    if (vf && vf.length) await db.storage.from('verification').remove(vf.map((f: any) => `${uid}/${f.name}`))
  } catch {}
  await db.from('verifications').delete().eq('user_id', uid)
  await db.from('user_blocks').delete().eq('blocker_id', uid)
  await db.from('user_blocks').delete().eq('blocked_id', uid)

  const { error: listErr } = await db.from('listings').delete().eq('user_id', uid)
  if (listErr) return 'Your ads could not be removed, so the account was not deleted. Please contact info@ethiofy.com.'

  await db.from('profiles').delete().eq('id', uid)

  const { error } = await db.auth.admin.deleteUser(uid)
  return error ? 'The account could not be deleted. Please contact info@ethiofy.com.' : null
}

// DELETE /api/account — the signed-in user deletes their own account and everything stored under it.
// The account is always the one in the session cookie; nothing sent by the browser chooses it.
export async function DELETE(req: Request) {
  const user = await sessionUser()
  if (!user) return Response.json({ error: 'Please sign in first.' }, { status: 401 })
  if (user.id === SAMPLE_OWNER_ID) return Response.json({ error: 'The site owner account cannot be deleted here.' }, { status: 400 })
  const db = serviceDb()
  if (!db) return Response.json({ error: 'Account deletion is not available right now. Please try again later.' }, { status: 503 })

  // Test accounts (qa-test-…@ethiofy.com) can clear away the other test accounts. Nobody else can.
  const isQa = (e?: string | null) => !!e && /^qa-test-\d+@ethiofy\.com$/.test(e)
  if (new URL(req.url).searchParams.get('qa') === 'others') {
    if (!isQa(user.email)) return Response.json({ error: 'forbidden' }, { status: 403 })
    const { data } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 })
    const others = (data?.users || []).filter((u: any) => isQa(u.email) && u.id !== user.id)
    for (const u of others) await purge(db, u.id)
    return Response.json({ ok: true, removed: others.length })
  }

  const err = await purge(db, user.id)
  if (err) return Response.json({ error: err }, { status: 500 })
  return Response.json({ ok: true })
}
