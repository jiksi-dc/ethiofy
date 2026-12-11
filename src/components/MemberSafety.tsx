'use client'
import { useState } from 'react'
import { useBlocked, setBlock, sendReport } from '@/lib/blocked'

const REASONS = ['Scam or fraud', 'Harassment or abuse', 'Fake or misleading', 'Spam', 'Prohibited content', 'Other']

// Report and Block controls for another member. `commentId` turns the report into a report of that comment.
export default function MemberSafety({ userId, name, commentId, listingId, signedIn, size = 'small' }:
  { userId: string; name: string; commentId?: string; listingId?: string; signedIn: boolean; size?: 'small' | 'large' }) {
  const { isBlocked } = useBlocked()
  const [open, setOpen] = useState<null | 'report' | 'block'>(null)
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const blocked = isBlocked(userId)
  const what = commentId ? 'comment' : 'member'

  const link: React.CSSProperties = size === 'small'
    ? { background: 'none', border: 'none', padding: 0, fontSize: '11px', color: '#6B7280', cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'underline' }
    : { background: '#fff', border: '1.5px solid #E5E7EB', borderRadius: '8px', padding: '8px 14px', fontSize: '13px', fontWeight: 600, color: '#374151', cursor: 'pointer', fontFamily: 'inherit' }
  const need = () => { if (!signedIn) { window.location.href = '/login?next=' + encodeURIComponent(window.location.pathname); return true } return false }

  const doReport = async () => {
    if (!reason) { setErr('Please choose a reason.'); return }
    setBusy(true); setErr('')
    const e = await sendReport({ user_id: userId, comment_id: commentId, listing_id: listingId, reason, details })
    setBusy(false)
    if (e) { setErr(e); return }
    setOpen(null); setReason(''); setDetails(''); setMsg('Thank you. Your report was sent to the Ethiofy team.')
  }
  const doBlock = async (on: boolean) => {
    setBusy(true); setErr('')
    const e = await setBlock(userId, name, on)
    setBusy(false)
    if (e) { setErr(e); return }
    setOpen(null); setMsg(on ? `You blocked ${name}. You will no longer see their ads or comments.` : `You unblocked ${name}.`)
  }

  return (
    <span style={{ display: 'inline-flex', gap: size === 'small' ? '10px' : '8px', alignItems: 'center', flexWrap: 'wrap' }}>
      <button type="button" style={link} onClick={() => { if (need()) return; setMsg(''); setErr(''); setOpen('report') }}>{size === 'small' ? 'Report' : `Report this ${what}`}</button>
      {blocked
        ? <button type="button" style={link} disabled={busy} onClick={() => doBlock(false)}>{size === 'small' ? 'Unblock' : 'Unblock this member'}</button>
        : <button type="button" style={link} onClick={() => { if (need()) return; setMsg(''); setErr(''); setOpen('block') }}>{size === 'small' ? 'Block' : 'Block this member'}</button>}
      {msg && <span style={{ fontSize: '12px', color: '#047857', width: '100%' }}>{msg}</span>}
      {err && !open && <span style={{ fontSize: '12px', color: '#B91C1C', width: '100%' }}>{err}</span>}

      {open && (
        <div onClick={() => !busy && setOpen(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div onClick={e => e.stopPropagation()} style={{ background: '#fff', borderRadius: '14px', padding: '22px', width: '100%', maxWidth: '400px', textAlign: 'left' }}>
            {open === 'report' ? (
              <>
                <div style={{ fontSize: '16px', fontWeight: 700, color: '#111', marginBottom: '4px' }}>Report this {what}</div>
                <div style={{ fontSize: '13px', color: '#6B7280', marginBottom: '14px' }}>Tell us what is wrong. The Ethiofy team reviews every report.</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
                  {REASONS.map(r => (
                    <label key={r} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', color: '#111', cursor: 'pointer' }}>
                      <input type="radio" name="report-reason" checked={reason === r} onChange={() => setReason(r)} /> {r}
                    </label>
                  ))}
                </div>
                <textarea value={details} onChange={e => setDetails(e.target.value.slice(0, 1000))} placeholder="Add details (optional)" rows={3}
                  style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #E5E7EB', borderRadius: '8px', fontSize: '14px', fontFamily: 'inherit', outline: 'none', resize: 'vertical', boxSizing: 'border-box' }} />
                {err && <div style={{ marginTop: '8px', fontSize: '13px', color: '#B91C1C' }}>{err}</div>}
                <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
                  <button type="button" disabled={busy} onClick={doReport} style={{ flex: 1, padding: '10px', background: '#DC2626', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', opacity: busy ? 0.6 : 1 }}>{busy ? 'Sending...' : 'Send report'}</button>
                  <button type="button" disabled={busy} onClick={() => setOpen(null)} style={{ flex: 1, padding: '10px', background: '#fff', color: '#111', border: '1.5px solid #E5E7EB', borderRadius: '8px', fontSize: '14px', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
                </div>
              </>
            ) : (
              <>
                <div style={{ fontSize: '16px', fontWeight: 700, color: '#111', marginBottom: '4px' }}>Block {name}?</div>
                <div style={{ fontSize: '13px', color: '#6B7280', lineHeight: 1.6, marginBottom: '14px' }}>You will no longer see their ads or comments. They are not told. You can unblock them at any time from Dashboard, Profile.</div>
                {err && <div style={{ marginBottom: '8px', fontSize: '13px', color: '#B91C1C' }}>{err}</div>}
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" disabled={busy} onClick={() => doBlock(true)} style={{ flex: 1, padding: '10px', background: '#111', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', opacity: busy ? 0.6 : 1 }}>{busy ? 'Blocking...' : 'Block'}</button>
                  <button type="button" disabled={busy} onClick={() => setOpen(null)} style={{ flex: 1, padding: '10px', background: '#fff', color: '#111', border: '1.5px solid #E5E7EB', borderRadius: '8px', fontSize: '14px', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </span>
  )
}
