'use client'
import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useParams } from 'next/navigation'
import { uiText } from '@/lib/ui-text'

// How-to slot: one line of text with a "Watch how" link. Until the walkthrough
// videos exist it opens short written steps; when a video is ready, set its
// address in VIDEO below and the same slot plays it.
type Topic = 'post' | 'find' | 'contact' | 'boost'

const VIDEO: Record<Topic, string> = { post: '', find: '', contact: '', boost: '' }

const HOWTO: Record<Topic, { ask: string; title: string; steps: string[] }> = {
  post: {
    ask: 'Need help posting?',
    title: 'How to post an ad',
    steps: [
      'Tap + Post Ad. Sign in or create a free account if asked.',
      'Choose a category, then the type that fits what you are offering.',
      'Add photos, a title, the price, your phone number and a description.',
      'Tap Post your ad — FREE. Your ad is live straight away.',
    ],
  },
  find: {
    ask: 'Need help finding something?',
    title: 'How to find what you want',
    steps: [
      'Tap a category, or open Search.',
      'Type what you are looking for. Set a price range and a city to narrow it down.',
      'Tap an ad to see its photos and details.',
      'Tap the heart to save an ad and come back to it later.',
    ],
  },
  contact: {
    ask: 'Need help contacting a seller?',
    title: 'How to contact a seller',
    steps: [
      'Open the ad and tap Contact Seller. Sign in if asked.',
      'Tap Call now or WhatsApp to reach the seller directly.',
      'Meet in a public place and see the item before you pay.',
    ],
  },
  boost: {
    ask: 'Need help boosting your ad?',
    title: 'How to boost your ad',
    steps: [
      'Open your ad and tap Boost this listing.',
      'Choose a plan, by the week or by the month.',
      'Pay. Your ad moves to the top of its category for that time.',
    ],
  },
}

export default function HowTo({ topic, align = 'left', style }: { topic: Topic; align?: 'left' | 'center'; style?: React.CSSProperties }) {
  const params = useParams()
  const locale = (params?.locale as string) || 'en'
  const tx = (s: string) => uiText(locale, s)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  const h = HOWTO[topic]
  const video = VIDEO[topic]
  return (
    <div className="howto-slot" style={{ fontSize: '13px', color: '#6B7280', textAlign: align, ...style }}>
      {tx(h.ask)}{' '}
      <button type="button" onClick={() => setOpen(true)}
        style={{ background: 'none', border: 'none', padding: 0, color: '#17532A', fontWeight: 700, fontSize: 'inherit', fontFamily: 'inherit', textDecoration: 'underline', cursor: 'pointer' }}>
        {tx('Watch how')}
      </button>
      {open && typeof document !== 'undefined' && createPortal(
        <div onClick={() => setOpen(false)} dir={locale === 'ar' ? 'rtl' : 'ltr'}
          style={{ position: 'fixed', inset: 0, zIndex: 100000, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div onClick={e => e.stopPropagation()} role="dialog" aria-label={tx(h.title)}
            style={{ background: '#fff', borderRadius: '16px', padding: '24px', width: '100%', maxWidth: '420px', maxHeight: '86vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.25)', textAlign: 'start', fontFamily: 'inherit' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
              <div style={{ fontSize: '17px', fontWeight: 800, color: '#111' }}>{tx(h.title)}</div>
              <button type="button" onClick={() => setOpen(false)} aria-label={tx('Close')}
                style={{ background: 'none', border: 'none', fontSize: '22px', lineHeight: 1, cursor: 'pointer', color: '#6B7280' }}>×</button>
            </div>
            {video
              ? <video src={video} controls playsInline style={{ width: '100%', borderRadius: '10px', background: '#000' }} />
              : <>
                  <ol style={{ margin: 0, paddingInlineStart: '20px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '14px', color: '#374151', lineHeight: 1.5 }}>
                    {h.steps.map((s, i) => <li key={i}>{tx(s)}</li>)}
                  </ol>
                  <div style={{ marginTop: '16px', fontSize: '12px', color: '#9CA3AF' }}>{tx('Video coming soon.')}</div>
                </>}
          </div>
        </div>, document.body)}
    </div>
  )
}
