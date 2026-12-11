import { createHash } from 'crypto'
import { serviceDb } from '../_lib/session'
import { mailOwner } from '../_lib/mail'

// Receives the Contact Us and Advertise with Us forms: saves the message for the
// admin Messages page and emails it to the owner's inbox.
const PER_VISITOR_PER_HOUR = 5
const clip = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n)

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const type = body.type === 'advertise' ? 'advertise' : 'contact'
    const name = clip(body.name, 120), email = clip(body.email, 200), company = clip(body.company, 160)
    const subject = clip(body.subject, 200), message = clip(body.message, 5000)
    if (!name || !message || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return Response.json({ error: 'Please fill in your name, email, and message.' }, { status: 400 })

    const db = serviceDb()
    if (!db) return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })

    // A few messages per visitor per hour, so the form cannot be used to flood the inbox.
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
    const who = createHash('sha256').update(ip + '|' + (process.env.SUPABASE_SERVICE_ROLE_KEY || '')).digest('hex').slice(0, 24)
    const bucket = `inquiry:${who}:${new Date().toISOString().slice(0, 13)}`
    const { data: used } = await db.from('ai_usage').select('count').eq('bucket', bucket).maybeSingle()
    if ((used?.count || 0) >= PER_VISITOR_PER_HOUR) return Response.json({ error: 'You have sent several messages already. Please try again later.' }, { status: 429 })
    await db.from('ai_usage').upsert({ bucket, count: (used?.count || 0) + 1, updated_at: new Date().toISOString() })

    const { error } = await db.from('inquiries').insert({ type, name, email, subject, message, ...(type === 'advertise' ? { company } : {}) })
    if (error) return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })

    const label = type === 'advertise' ? 'Advertise with Us' : 'Contact Us'
    const emailed = await mailOwner({
      subject: `[Ethiofy · ${label}] ${subject || 'New message'}`,
      text: `New message from the ${label} form on ethiofy.com\n\nName: ${name}${company ? '\nCompany: ' + company : ''}\nEmail: ${email}\nSubject: ${subject || '-'}\n\n${message}\n\n—\nReply to this email to answer ${name} directly.\nAll messages: https://www.ethiofy.com/admin`,
      replyTo: email,
    })
    return Response.json({ ok: true, emailed })
  } catch {
    return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
