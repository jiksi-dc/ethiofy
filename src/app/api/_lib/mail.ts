// Sends an email to the site owner's inbox (info@ethiofy.com).
// Needs an email-sending key (RESEND_API_KEY) in the site's settings on Vercel.
// Until that key exists nothing is sent and nothing breaks: the message is still saved.
const OWNER_INBOX = process.env.OWNER_INBOX || 'info@ethiofy.com'
const FROM = process.env.MAIL_FROM || 'Ethiofy <notifications@ethiofy.com>'

export function mailIsSetUp() { return !!process.env.RESEND_API_KEY }

export async function mailOwner(m: { subject: string; text: string; replyTo?: string }): Promise<boolean> {
  const key = process.env.RESEND_API_KEY
  if (!key) return false
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: [OWNER_INBOX], subject: m.subject.slice(0, 200), text: m.text.slice(0, 20000), ...(m.replyTo ? { reply_to: m.replyTo } : {}) }),
    })
    if (!res.ok) console.error('mailOwner failed', res.status, (await res.text()).slice(0, 300))
    return res.ok
  } catch (e) {
    console.error('mailOwner error', e)
    return false
  }
}
