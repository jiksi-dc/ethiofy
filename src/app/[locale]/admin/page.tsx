'use client'
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useLocale } from 'next-intl'
import { createClient } from '@/lib/supabase'

// Only this Supabase account can open the dashboard. The same check is
// enforced again on the server for every read and every action (/api/admin).
const OWNER_ID = 'f4e58c4a-8753-4967-a60b-fb89b0094807'
const SEEN_KEY = 'ethiofy_admin_seen_at'
const POLL_MS = 60000

type Tab = 'overview' | 'growth' | 'messages' | 'listings' | 'sellers' | 'verify' | 'reports' | 'checks' | 'revenue' | 'access'
type Person = { id: string; name: string; email: string; phone: string; joined: string | null; lastSeen: string | null; banned: boolean; isOwner: boolean }

const fmt = (n: number) => n.toLocaleString()
const money = (n: number) => 'ETB ' + n.toLocaleString()
const dateStr = (d?: string | null) => d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
const timeStr = (d?: string | null) => d ? new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''
function ago(d?: string | null) {
  if (!d) return '—'
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return Math.floor(s / 60) + ' min ago'
  if (s < 86400) return Math.floor(s / 3600) + ' h ago'
  if (s < 86400 * 30) return Math.floor(s / 86400) + ' d ago'
  return dateStr(d)
}

export default function Admin() {
  const locale = useLocale()
  const [authState, setAuthState] = useState<'checking' | 'denied' | 'ok'>('checking')
  const [tab, setTab] = useState<Tab>('overview')
  const [listings, setListings] = useState<any[]>([])
  const [boosts, setBoosts] = useState<any[]>([])
  const [reports, setReports] = useState<any[]>([])
  const [modlog, setModlog] = useState<any[]>([])
  const [stats, setStats] = useState<any[]>([])
  const [inquiries, setInquiries] = useState<any[]>([])
  const [verifications, setVerifications] = useState<any[]>([])
  const [verifyNote, setVerifyNote] = useState<Record<string, string>>({})
  const [fMsg, setFMsg] = useState('new')
  const [statsReady, setStatsReady] = useState(true)
  const [modlogReady, setModlogReady] = useState(true)
  const [users, setUsers] = useState<any[]>([])
  const [profiles, setProfiles] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [lastSync, setLastSync] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<{ msg: string; bad?: boolean } | null>(null)
  const [seenAt, setSeenAt] = useState<string>(() => new Date(Date.now() - 7 * 86400000).toISOString())
  const [alerts, setAlerts] = useState<'unsupported' | 'default' | 'granted' | 'denied'>('default')
  // listings filters
  const [q, setQ] = useState('')
  const [fStatus, setFStatus] = useState('all')
  const [fCat, setFCat] = useState('all')
  const [fOwner, setFOwner] = useState('all')
  const [fSeller, setFSeller] = useState('')
  const [sort, setSort] = useState('newest')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [detail, setDetail] = useState<any | null>(null)
  const [confirm, setConfirm] = useState<{ title: string; body: string; danger?: boolean; label: string; run: () => Promise<void> } | null>(null)
  // other tab filters
  const [fReport, setFReport] = useState('open')
  const [fCheck, setFCheck] = useState('blocked')
  // Site Access (gate credentials)
  const [gateUser, setGateUser] = useState('')
  const [gatePwd, setGatePwd] = useState('')
  const [gateLoaded, setGateLoaded] = useState(false)
  const [gateSaving, setGateSaving] = useState(false)
  const [gateMsg, setGateMsg] = useState('')
  const knownIds = useRef<Set<string> | null>(null)

  const notify = (msg: string, bad = false) => { setToast({ msg, bad }); setTimeout(() => setToast(null), 4500) }

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await fetch('/api/admin', { cache: 'no-store' })
      if (res.status === 403) { setAuthState('denied'); return }
      const d = await res.json()
      if (!res.ok) {
        setLoadError(d.error === 'service_key_missing'
          ? 'The server is missing its database service key (SUPABASE_SERVICE_ROLE_KEY in Vercel). The console cannot load data until it is set.'
          : 'Could not load data: ' + (d.error || res.status))
        return
      }
      setLoadError('')
      const ls: any[] = d.listings || []
      // announce listings that arrived while the console was open
      if (knownIds.current) {
        const fresh = ls.filter(l => !knownIds.current!.has(l.id) && l.user_id !== OWNER_ID)
        if (fresh.length) {
          notify(fresh.length === 1 ? 'New listing: ' + fresh[0].title : fresh.length + ' new listings just arrived')
          try {
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              new Notification(fresh.length === 1 ? 'New listing on Ethiofy' : fresh.length + ' new listings on Ethiofy', { body: fresh.map(f => f.title).slice(0, 3).join('\n'), icon: '/icon.png' })
            }
          } catch {}
        }
      }
      knownIds.current = new Set(ls.map(l => l.id))
      setListings(ls)
      setReports(d.reports || [])
      setBoosts(d.boosts || [])
      setModlog(d.modlog || [])
      setStats(d.stats || [])
      setInquiries(d.inquiries || [])
      setVerifications(d.verifications || [])
      setStatsReady(d.stats_ready !== false)
      setModlogReady(d.modlog_ready !== false)
      setUsers(d.users || [])
      setProfiles(d.profiles || [])
      if (!silent || !gateLoaded) {
        setGateUser(d.gate?.gate_user || '')
        setGatePwd(d.gate?.gate_pwd || '')
        setGateLoaded(true)
      }
      setLastSync(new Date().toISOString())
    } catch (e: any) {
      if (!silent) setLoadError('Could not reach the server. Check your connection and refresh.')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [gateLoaded])

  useEffect(() => {
    try { const s = localStorage.getItem(SEEN_KEY); if (s) setSeenAt(s) } catch {}
    try { setAlerts(typeof Notification === 'undefined' ? 'unsupported' : (Notification.permission as any)) } catch { setAlerts('unsupported') }
    const supabase = createClient()
    supabase.auth.getUser().then(({ data }) => {
      if (data.user && data.user.id === OWNER_ID) { setAuthState('ok'); loadAll() }
      else setAuthState('denied')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (authState !== 'ok') return
    const id = setInterval(() => { if (!document.hidden) loadAll(true) }, POLL_MS)
    return () => clearInterval(id)
  }, [authState, loadAll])

  async function act(action: string, payload: any, okMsg: string) {
    setBusy(true)
    try {
      const res = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...payload }) })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) { notify(d.error || 'Action failed', true); return null }
      await loadAll(true)
      notify(okMsg)
      return d
    } catch { notify('Could not reach the server', true); return null }
    finally { setBusy(false) }
  }

  // ---- People (account + profile + contact details from listings) ----
  const people = useMemo(() => {
    const m: Record<string, Person> = {}
    const get = (id: string) => (m[id] = m[id] || { id, name: '', email: '', phone: '', joined: null, lastSeen: null, banned: false, isOwner: id === OWNER_ID })
    for (const u of users) {
      const p = get(u.id)
      p.email = u.email || ''; p.phone = u.phone || ''; p.name = u.name || ''
      p.joined = u.created_at || null; p.lastSeen = u.last_sign_in_at || null
      p.banned = !!(u.banned_until && new Date(u.banned_until) > new Date())
    }
    for (const pr of profiles) {
      const p = get(pr.id)
      if (pr.full_name) p.name = pr.full_name
      if (pr.phone && !p.phone) p.phone = pr.phone
      if (!p.joined) p.joined = pr.created_at || null
    }
    for (const l of listings) {
      if (!l.user_id) continue
      const p = get(l.user_id)
      if (!p.name && l.contact_name) p.name = l.contact_name
      if (!p.phone && l.contact_phone) p.phone = l.contact_phone
    }
    return m
  }, [users, profiles, listings])
  const who = (id?: string | null): Person => (id && people[id]) || { id: id || '', name: '', email: '', phone: '', joined: null, lastSeen: null, banned: false, isOwner: false }
  const whoLabel = (id?: string | null) => { const p = who(id); return p.name || p.email || (id ? 'User ' + id.slice(0, 8) : 'Unknown') }

  // ---- Derived stats ----
  const isNew = (d?: string | null) => !!d && new Date(d) > new Date(seenAt)
  const stOf = (l: any) => l.status || 'active'
  const total = listings.length
  const active = listings.filter(l => stOf(l) === 'active').length
  const hidden = listings.filter(l => l.status === 'hidden').length
  const expired = listings.filter(l => l.status === 'expired').length
  const featured = listings.filter(l => l.is_featured).length
  const boostedLive = listings.filter(l => l.boost_expires_at && new Date(l.boost_expires_at) > new Date()).length
  const totalViews = listings.reduce((s, l) => s + (l.views || 0), 0)
  const byCategory = listings.reduce((m: Record<string, number>, l) => { m[l.category] = (m[l.category] || 0) + 1; return m }, {})
  const revenue = boosts.reduce((s, b) => s + (Number(b.amount) || Number(b.amount_etb) || 0), 0)
  // Totals per currency, so dollars and birr are never added together.
  const revenueByCurrency = (rows: any[]) => { const m: Record<string, number> = {}; rows.forEach(b => { const c = (b.currency || 'ETB').toUpperCase(); m[c] = (m[c] || 0) + (Number(b.amount) || Number(b.amount_usd) || Number(b.amount_etb) || 0) }); return m }
  const revenueText = (rows: any[]) => { const m = revenueByCurrency(rows); const parts = Object.keys(m).sort().map(c => c + ' ' + m[c].toLocaleString()); return parts.length ? parts.join(' + ') : 'ETB 0' }
  const realListings = listings.filter(l => l.user_id !== OWNER_ID)
  const newListings = realListings.filter(l => isNew(l.created_at))
  const openReports = reports.filter(r => (r.status || 'open') === 'open')
  const blocked = modlog.filter(m => !m.approved)
  const newBlocked = blocked.filter(m => isNew(m.created_at))
  const newMessages = inquiries.filter(m => (m.status || 'new') === 'new')
  const pendingVerify = verifications.filter(v => v.status === 'pending')
  const attention = newListings.length + openReports.length + newBlocked.length + newMessages.length + pendingVerify.length
  const categories = Object.keys(byCategory).sort()
  useEffect(() => {
    if (authState === 'ok') document.title = (attention ? `(${attention}) ` : '') + 'Ethiofy Admin'
  }, [attention, authState])

  const sellerRows = useMemo(() => {
    const stats: Record<string, { count: number; active: number; views: number; last: string | null }> = {}
    for (const l of listings) {
      const k = l.user_id || 'unknown'
      const s = (stats[k] = stats[k] || { count: 0, active: 0, views: 0, last: null })
      s.count++; s.views += (l.views || 0)
      if (stOf(l) === 'active') s.active++
      if (!s.last || l.created_at > s.last) s.last = l.created_at
    }
    const ids = new Set<string>([...Object.keys(people), ...Object.keys(stats)])
    return [...ids].map(id => ({ p: who(id), ...(stats[id] || { count: 0, active: 0, views: 0, last: null }) }))
      .sort((a, b) => (b.count - a.count) || String(b.p.joined || '').localeCompare(String(a.p.joined || '')))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings, people])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    let rows = listings.filter(l => {
      if (fStatus !== 'all' && stOf(l) !== fStatus) return false
      if (fCat !== 'all' && l.category !== fCat) return false
      if (fOwner === 'real' && l.user_id === OWNER_ID) return false
      if (fOwner === 'sample' && l.user_id !== OWNER_ID) return false
      if (fOwner === 'new' && !(isNew(l.created_at) && l.user_id !== OWNER_ID)) return false
      if (fSeller && l.user_id !== fSeller) return false
      if (needle) {
        const p = who(l.user_id)
        const hay = [l.title, l.description, l.city, l.category, l.subcategory, l.price_label, l.contact_phone, l.contact_name, p.name, p.email, p.phone, l.id].join(' ').toLowerCase()
        if (!hay.includes(needle)) return false
      }
      return true
    })
    if (sort === 'oldest') rows = [...rows].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
    else if (sort === 'views') rows = [...rows].sort((a, b) => (b.views || 0) - (a.views || 0))
    else rows = [...rows].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    return rows
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings, q, fStatus, fCat, fOwner, fSeller, sort, seenAt, people])

  const markSeen = () => {
    const now = new Date().toISOString()
    setSeenAt(now)
    try { localStorage.setItem(SEEN_KEY, now) } catch {}
    notify('Marked as seen')
  }
  const enableAlerts = async () => {
    try { const r = await Notification.requestPermission(); setAlerts(r as any); if (r === 'granted') notify('Alerts are on. Keep this tab open to be notified of new listings.') } catch { setAlerts('unsupported') }
  }
  const goListings = (o: { owner?: string; status?: string; seller?: string; search?: string }) => {
    setFOwner(o.owner || 'all'); setFStatus(o.status || 'all'); setFSeller(o.seller || ''); setQ(o.search || ''); setFCat('all'); setSelected(new Set()); setTab('listings')
  }
  const toggleSel = (id: string) => setSelected(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const selIds = [...selected].filter(id => shown.some(l => l.id === id))

  const askDelete = (ids: string[], label: string) => setConfirm({
    title: ids.length === 1 ? 'Delete this listing?' : `Delete ${ids.length} listings?`,
    body: label + ' — this permanently removes it from the database and can’t be undone.',
    danger: true, label: 'Delete permanently',
    run: async () => { await act('delete', { ids }, ids.length === 1 ? 'Listing deleted' : ids.length + ' listings deleted'); setSelected(new Set()); setDetail(null) },
  })
  const askBan = (p: Person, count: number) => setConfirm({
    title: `Ban ${p.name || p.email || 'this seller'}?`,
    body: `They will be signed out and unable to sign in or post. Their ${count} active listing${count === 1 ? '' : 's'} will be hidden from the site. You can unban them later.`,
    danger: true, label: 'Ban seller',
    run: async () => { await act('ban', { user_id: p.id }, 'Seller banned and listings hidden') },
  })
  const askUnban = (p: Person) => setConfirm({
    title: `Unban ${p.name || p.email || 'this seller'}?`,
    body: 'They will be able to sign in and post again. Their hidden listings stay hidden until you activate them.',
    label: 'Unban seller',
    run: async () => { await act('unban', { user_id: p.id }, 'Seller unbanned') },
  })

  async function saveGate() {
    setGateSaving(true); setGateMsg('')
    const res = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'gate', gate_user: gateUser, gate_pwd: gatePwd }) })
    const d = await res.json().catch(() => ({}))
    setGateSaving(false)
    setGateMsg(res.ok ? 'Saved.' : ('Could not save: ' + (d.error || res.status)))
  }

  // ---- Styles ----
  const GREEN = '#078754'
  const shell: React.CSSProperties = { minHeight: '100vh', background: '#F6F7F9', fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif', display: 'flex' }
  const card: React.CSSProperties = { background: '#fff', border: '1px solid #ECECEC', borderRadius: '14px' }
  const th: React.CSSProperties = { textAlign: 'left', fontSize: '11px', fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase', color: '#9CA3AF', padding: '10px 14px', borderBottom: '1px solid #F0F0F0', whiteSpace: 'nowrap' }
  const td: React.CSSProperties = { fontSize: '13px', color: '#222', padding: '12px 14px', borderBottom: '1px solid #F5F5F5', verticalAlign: 'middle' }
  const pill = (bg: string, c: string): React.CSSProperties => ({ fontSize: '11px', fontWeight: 700, background: bg, color: c, padding: '2px 9px', borderRadius: '20px', whiteSpace: 'nowrap', display: 'inline-block' })
  const btn = (bg: string, c = '#fff'): React.CSSProperties => ({ fontSize: '12px', fontWeight: 600, background: bg, color: c, border: 'none', borderRadius: '8px', padding: '6px 12px', cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', opacity: busy ? 0.6 : 1 })
  const input: React.CSSProperties = { height: '36px', padding: '0 12px', border: '1.5px solid #E5E7EB', borderRadius: '9px', fontSize: '13px', fontFamily: 'inherit', outline: 'none', background: '#fff', color: '#111' }
  const note: React.CSSProperties = { ...card, padding: '12px 16px', marginBottom: '14px', fontSize: '12px', color: '#6B7280', background: '#FBFBFC' }
  const sub: React.CSSProperties = { fontSize: '11px', color: '#9CA3AF', marginTop: '2px' }
  const statusPill = (st: string) => st === 'active' ? pill('#ECFDF3', '#067647') : st === 'hidden' ? pill('#F0F2F4', '#374151') : st === 'sold' ? pill('#EFF6FF', '#1D4ED8') : pill('#FEF3F2', '#B42318')
  const chip = (on: boolean): React.CSSProperties => ({ fontSize: '12px', fontWeight: 600, background: on ? '#111' : '#fff', color: on ? '#fff' : '#444', border: '1px solid ' + (on ? '#111' : '#E5E7EB'), borderRadius: '20px', padding: '5px 12px', cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' })

  // ---- Guard states ----
  if (authState === 'checking') {
    return <div style={{ ...shell, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ color: '#9CA3AF', fontSize: '14px' }}>Checking access…</div>
    </div>
  }
  if (authState === 'denied') {
    return <div style={{ ...shell, alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '14px', textAlign: 'center', padding: '20px' }}>
      <div style={{ fontSize: '40px' }}>🔒</div>
      <h1 style={{ fontSize: '20px', fontWeight: 800, color: '#111', margin: 0 }}>Admin access only</h1>
      <p style={{ fontSize: '14px', color: '#6B7280', maxWidth: '360px', margin: 0 }}>
        This area is restricted to the Ethiofy owner account. Sign in with the owner account to continue.
      </p>
      <a href={`/${locale}/login`} style={{ ...btn(GREEN), padding: '10px 20px', textDecoration: 'none', fontSize: '13px' }}>Go to login</a>
    </div>
  }

  const NAV: { key: Tab; label: string; icon: string; badge?: number }[] = [
    { key: 'overview', label: 'Overview', icon: '▦', badge: attention },
    { key: 'growth', label: 'Growth', icon: '↗' },
    { key: 'messages', label: 'Messages', icon: '✉', badge: newMessages.length },
    { key: 'listings', label: 'Listings', icon: '▤', badge: newListings.length },
    { key: 'sellers', label: 'Sellers', icon: '◍' },
    { key: 'verify', label: 'Verification', icon: '✓', badge: pendingVerify.length },
    { key: 'reports', label: 'Reports', icon: '⚑', badge: openReports.length },
    { key: 'checks', label: 'AI Checks', icon: '🛡', badge: newBlocked.length },
    { key: 'revenue', label: 'Boosts & Revenue', icon: '◆' },
    { key: 'access', label: 'Site Access', icon: '🔑' },
  ]

  const Stat = ({ label, value, sub: s, onClick }: { label: string; value: string; sub?: string; onClick?: () => void }) => (
    <div onClick={onClick} style={{ ...card, padding: '16px 18px', flex: '1 1 150px', minWidth: 0, cursor: onClick ? 'pointer' : 'default' }}>
      <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase', color: '#9CA3AF', marginBottom: '8px' }}>{label}</div>
      <div style={{ fontSize: '26px', fontWeight: 800, color: '#111', lineHeight: 1 }}>{value}</div>
      {s && <div style={{ fontSize: '12px', color: '#9CA3AF', marginTop: '6px' }}>{s}</div>}
    </div>
  )
  const Thumb = ({ l, size = 44 }: { l: any; size?: number }) => {
    const src = Array.isArray(l?.image_urls) && l.image_urls[0]
    return <div style={{ width: size, height: size, borderRadius: '8px', background: '#F0F2F4', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#9CA3AF' }}>
      {src ? <img src={src} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => { e.currentTarget.style.display = 'none' }} /> : 'No photo'}
    </div>
  }
  const SellerCell = ({ id }: { id?: string | null }) => {
    const p = who(id)
    return <div style={{ minWidth: 0 }}>
      <button onClick={() => id && goListings({ seller: id })} title="Show this seller’s listings" style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: '13px', fontWeight: 600, color: '#111', textAlign: 'left', maxWidth: '190px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>{whoLabel(id)}</button>
      <div style={{ ...sub, maxWidth: '190px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.email && p.name ? p.email : (p.phone || '')}</div>
      <div style={{ display: 'flex', gap: '4px', marginTop: '3px', flexWrap: 'wrap' }}>
        {p.isOwner && <span style={pill('#EEF2FF', '#3730A3')}>You · sample</span>}
        {p.banned && <span style={pill('#FEF3F2', '#B42318')}>Banned</span>}
      </div>
    </div>
  }

  return (
    <div style={shell} className="adm-shell">
      {/* On phones the side menu becomes a bar across the top that scrolls sideways. */}
      <style>{`@media (max-width: 820px){
        .adm-shell{flex-direction:column !important}
        .adm-side{width:100% !important;height:auto !important;top:0;z-index:50;flex-direction:row !important;overflow-x:auto;padding:8px 10px !important;gap:6px !important;align-items:center !important;box-sizing:border-box}
        .adm-side > div:first-child{display:none !important}
        .adm-side > button{flex:none !important;white-space:nowrap;width:auto !important}
        .adm-side > div:last-child{margin-top:0 !important;flex-direction:row !important;flex:none !important;align-items:center !important}
        .adm-side > div:last-child > div{display:none !important}
        .adm-main{padding:16px 12px !important}
      }`}</style>
      {/* Sidebar */}
      <aside className="adm-side" style={{ width: '220px', background: '#0F1115', color: '#fff', padding: '20px 14px', display: 'flex', flexDirection: 'column', gap: '4px', position: 'sticky', top: 0, height: '100vh', flexShrink: 0 }}>
        <div style={{ padding: '4px 10px 18px' }}>
          <div style={{ fontSize: '16px', fontWeight: 900, letterSpacing: '2px' }}>ETHIOFY</div>
          <div style={{ fontSize: '9px', color: '#6B7280', letterSpacing: '1.5px', marginTop: '2px' }}>ADMIN CONSOLE</div>
        </div>
        {NAV.map(n => (
          <button key={n.key} onClick={() => setTab(n.key)}
            style={{ display: 'flex', alignItems: 'center', gap: '10px', textAlign: 'left', background: tab === n.key ? '#1C1F26' : 'transparent', color: tab === n.key ? '#fff' : '#9CA3AF', border: 'none', borderRadius: '9px', padding: '10px 12px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, fontFamily: 'inherit' }}>
            <span style={{ width: '16px', textAlign: 'center' }}>{n.icon}</span>
            <span style={{ flex: 1 }}>{n.label}</span>
            {!!n.badge && <span style={{ background: '#EF4444', color: '#fff', fontSize: '10px', fontWeight: 800, borderRadius: '20px', padding: '1px 7px', minWidth: '18px', textAlign: 'center' }}>{n.badge > 99 ? '99+' : n.badge}</span>}
          </button>
        ))}
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '10px', color: '#6B7280', textAlign: 'center' }}>{lastSync ? 'Updated ' + timeStr(lastSync) + ' · auto-refreshes' : ''}</div>
          <button onClick={() => loadAll()} style={{ ...btn('#1C1F26'), padding: '9px', textAlign: 'center' }}>↻ Refresh data</button>
          <a href={`/${locale}`} style={{ fontSize: '12px', color: '#6B7280', textDecoration: 'none', textAlign: 'center', padding: '4px' }}>← Back to site</a>
        </div>
      </aside>

      {/* Main */}
      <main className="adm-main" style={{ flex: 1, padding: '24px 28px', minWidth: 0, overflowX: 'auto' }}>
        <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#111', margin: '0 0 4px' }}>
          {NAV.find(n => n.key === tab)!.label}
        </h1>
        <p style={{ fontSize: '13px', color: '#9CA3AF', margin: '0 0 22px' }}>
          {loading ? 'Loading live data…' : `Live from your database · ${fmt(total)} listings · ${fmt(Object.keys(people).length)} accounts`}
        </p>
        {loadError && <div style={{ ...card, padding: '14px 16px', marginBottom: '16px', fontSize: '13px', color: '#B42318', background: '#FEF3F2', borderColor: '#FECDCA' }}>{loadError}</div>}

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <>
            <div style={{ ...card, padding: '18px 20px', marginBottom: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#111' }}>{attention ? 'Needs your attention' : 'All clear'}</div>
                  <div style={sub}>Since you last marked as seen · {dateStr(seenAt)} {timeStr(seenAt)}</div>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {alerts === 'default' && <button onClick={enableAlerts} style={btn('#111')}>🔔 Turn on alerts</button>}
                  {alerts === 'granted' && <span style={pill('#ECFDF3', '#067647')}>🔔 Alerts on</span>}
                  {alerts === 'denied' && <span style={pill('#F0F2F4', '#6B7280')}>Alerts blocked in browser</span>}
                  <button onClick={markSeen} style={btn('#F0F2F4', '#111')}>✓ Mark all as seen</button>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                {[
                  { n: newListings.length, label: 'New listings from sellers', go: () => goListings({ owner: 'new' }), c: '#067647', bg: '#ECFDF3' },
                  { n: newMessages.length, label: 'New messages from Contact Us and Advertise', go: () => { setFMsg('new'); setTab('messages') }, c: '#175CD3', bg: '#EFF8FF' },
                  { n: pendingVerify.length, label: 'Members waiting to be verified', go: () => setTab('verify'), c: '#6941C6', bg: '#F4F3FF' },
                  { n: openReports.length, label: 'Open reports from users', go: () => { setFReport('open'); setTab('reports') }, c: '#B42318', bg: '#FEF3F2' },
                  { n: newBlocked.length, label: 'Blocked by the automatic check', go: () => { setFCheck('blocked'); setTab('checks') }, c: '#B54708', bg: '#FFFAEB' },
                ].map((x, i) => (
                  <button key={i} onClick={x.go} style={{ flex: '1 1 200px', textAlign: 'left', background: x.n ? x.bg : '#FAFAFA', border: '1px solid ' + (x.n ? 'transparent' : '#F0F0F0'), borderRadius: '12px', padding: '14px 16px', cursor: 'pointer', fontFamily: 'inherit' }}>
                    <div style={{ fontSize: '24px', fontWeight: 800, color: x.n ? x.c : '#9CA3AF', lineHeight: 1 }}>{fmt(x.n)}</div>
                    <div style={{ fontSize: '12px', color: x.n ? x.c : '#9CA3AF', marginTop: '6px', fontWeight: 600 }}>{x.label} →</div>
                  </button>
                ))}
              </div>
              {newListings.length > 0 && (
                <div style={{ marginTop: '16px', borderTop: '1px solid #F0F0F0', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {newListings.slice(0, 6).map(l => (
                    <div key={l.id} onClick={() => setDetail(l)} style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                      <Thumb l={l} size={40} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: '#111', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.title}</div>
                        <div style={sub}>{whoLabel(l.user_id)} · {l.category} · {l.city} · {l.price_label}</div>
                      </div>
                      <div style={{ fontSize: '12px', color: '#9CA3AF', whiteSpace: 'nowrap' }}>{ago(l.created_at)}</div>
                    </div>
                  ))}
                  {newListings.length > 6 && <button onClick={() => goListings({ owner: 'new' })} style={{ ...btn('#F0F2F4', '#111'), alignSelf: 'flex-start' }}>See all {newListings.length} new listings</button>}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', marginBottom: '22px' }}>
              <Stat label="Total listings" value={fmt(total)} sub={`${fmt(active)} active · ${fmt(hidden)} hidden · ${fmt(expired)} expired`} onClick={() => goListings({})} />
              <Stat label="From real sellers" value={fmt(realListings.length)} sub={`${fmt(total - realListings.length)} are your samples`} onClick={() => goListings({ owner: 'real' })} />
              <Stat label="Accounts" value={fmt(Object.keys(people).length)} sub={`${fmt(sellerRows.filter(s => s.count > 0).length)} have posted`} onClick={() => setTab('sellers')} />
              <Stat label="Total views" value={fmt(totalViews)} />
              <Stat label="Featured" value={fmt(featured)} sub={`${fmt(boostedLive)} boost live`} />
              <Stat label="Boost revenue" value={revenueText(boosts)} sub={boosts.length ? `${boosts.length} payments` : 'No payments yet'} onClick={() => setTab('revenue')} />
            </div>
            <div style={{ ...card, padding: '18px 20px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#111', marginBottom: '14px' }}>Listings by category</div>
              {Object.keys(byCategory).length === 0 ? (
                <div style={{ fontSize: '13px', color: '#9CA3AF' }}>No listings yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {Object.entries(byCategory).sort((a, b) => b[1] - a[1]).map(([cat, n]) => {
                    const pct = total ? Math.round((n / total) * 100) : 0
                    return (
                      <div key={cat} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ width: '120px', fontSize: '13px', color: '#444', flexShrink: 0 }}>{cat}</div>
                        <div style={{ flex: 1, background: '#F0F2F4', borderRadius: '6px', height: '10px', overflow: 'hidden' }}>
                          <div style={{ width: `${pct}%`, background: GREEN, height: '100%' }} />
                        </div>
                        <div style={{ width: '54px', textAlign: 'right', fontSize: '13px', fontWeight: 700, color: '#111' }}>{fmt(n)}</div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* LISTINGS */}
        {tab === 'listings' && (
          <>
            <div style={{ ...card, padding: '12px 14px', marginBottom: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search title, seller, phone, email, city…" style={{ ...input, flex: '1 1 260px' }} />
                <select value={fCat} onChange={e => setFCat(e.target.value)} style={input}>
                  <option value="all">All categories</option>
                  {categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={sort} onChange={e => setSort(e.target.value)} style={input}>
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="views">Most viewed</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                {[['all', 'All'], ['active', 'Active'], ['hidden', 'Hidden'], ['expired', 'Expired'], ['sold', 'Sold']].map(([k, label]) => (
                  <button key={k} onClick={() => setFStatus(k)} style={chip(fStatus === k)}>{label} {k === 'all' ? fmt(total) : fmt(listings.filter(l => stOf(l) === k).length)}</button>
                ))}
                <span style={{ width: '1px', height: '20px', background: '#E5E7EB', margin: '0 4px' }} />
                {[['all', 'Everyone'], ['real', 'Real sellers'], ['sample', 'Your samples'], ['new', 'New']].map(([k, label]) => (
                  <button key={k} onClick={() => setFOwner(k)} style={chip(fOwner === k)}>{label}{k === 'new' && newListings.length ? ' ' + newListings.length : ''}</button>
                ))}
                {fSeller && <button onClick={() => setFSeller('')} style={chip(true)}>Seller: {whoLabel(fSeller)} ✕</button>}
              </div>
            </div>

            {selIds.length > 0 && (
              <div style={{ ...card, padding: '10px 14px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', background: '#111', borderColor: '#111' }}>
                <span style={{ color: '#fff', fontSize: '13px', fontWeight: 700, marginRight: '6px' }}>{selIds.length} selected</span>
                <button disabled={busy} onClick={() => act('status', { ids: selIds, status: 'hidden' }, selIds.length + ' hidden').then(() => setSelected(new Set()))} style={btn('#374151')}>Hide</button>
                <button disabled={busy} onClick={() => act('status', { ids: selIds, status: 'active' }, selIds.length + ' activated').then(() => setSelected(new Set()))} style={btn(GREEN)}>Activate</button>
                <button disabled={busy} onClick={() => askDelete(selIds, selIds.length + ' selected listings')} style={btn('#FEE4E2', '#B42318')}>Delete</button>
                <button onClick={() => setSelected(new Set())} style={{ ...btn('transparent', '#9CA3AF'), marginLeft: 'auto' }}>Clear</button>
              </div>
            )}

            <div style={{ ...card, overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '1180px' }}>
                  <thead><tr>
                    <th style={{ ...th, width: '34px' }}>
                      <input type="checkbox" checked={shown.length > 0 && selIds.length === shown.length} onChange={e => setSelected(e.target.checked ? new Set(shown.map(l => l.id)) : new Set())} />
                    </th>
                    <th style={th}>Listing</th><th style={th}>Posted by</th><th style={th}>Price</th>
                    <th style={th}>Status</th><th style={th}>Views</th><th style={th}>Posted</th><th style={th}>Actions</th>
                  </tr></thead>
                  <tbody>
                    {shown.length === 0 && !loading && (
                      <tr><td style={{ ...td, textAlign: 'center', color: '#9CA3AF', padding: '40px' }} colSpan={8}>{total ? 'No listings match these filters.' : 'No listings yet.'}</td></tr>
                    )}
                    {shown.map(l => {
                      const st = stOf(l)
                      return (
                        <tr key={l.id} style={{ background: selected.has(l.id) ? '#FAFBFF' : undefined }}>
                          <td style={td}><input type="checkbox" checked={selected.has(l.id)} onChange={() => toggleSel(l.id)} /></td>
                          <td style={td}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <div onClick={() => setDetail(l)} style={{ cursor: 'pointer' }}><Thumb l={l} /></div>
                              <div style={{ minWidth: 0 }}>
                                <div onClick={() => setDetail(l)} style={{ fontWeight: 600, maxWidth: '210px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer' }}>{l.title}</div>
                                <div style={sub}>{l.category}{l.subcategory ? ' · ' + l.subcategory : ''} · {l.city}</div>
                                <div style={{ display: 'flex', gap: '4px', marginTop: '3px', flexWrap: 'wrap' }}>
                                  {isNew(l.created_at) && l.user_id !== OWNER_ID && <span style={pill('#ECFDF3', '#067647')}>NEW</span>}
                                  {l.is_featured && <span style={pill('#FFF7E6', '#B7791F')}>★ Featured</span>}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td style={td}><SellerCell id={l.user_id} /></td>
                          <td style={td}>{l.price_label}</td>
                          <td style={td}><span style={statusPill(st)}>{st}</span></td>
                          <td style={td}>{fmt(l.views || 0)}</td>
                          <td style={td}><div style={{ whiteSpace: 'nowrap' }}>{ago(l.created_at)}</div>{ago(l.created_at) !== dateStr(l.created_at) && <div style={sub}>{dateStr(l.created_at)}</div>}</td>
                          <td style={td}>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'nowrap' }}>
                              <button onClick={() => setDetail(l)} style={btn('#F0F2F4', '#111')}>View</button>
                              <button disabled={busy} onClick={() => act('feature', { ids: [l.id], value: !l.is_featured }, l.is_featured ? 'Removed from featured' : 'Featured')} style={btn(l.is_featured ? '#6B7280' : '#FBBF24', l.is_featured ? '#fff' : '#111')}>{l.is_featured ? 'Unfeature' : 'Feature'}</button>
                              {st === 'active'
                                ? <button disabled={busy} onClick={() => act('status', { ids: [l.id], status: 'hidden' }, 'Listing hidden')} style={btn('#374151')}>Hide</button>
                                : <button disabled={busy} onClick={() => act('status', { ids: [l.id], status: 'active' }, 'Listing activated')} style={btn(GREEN)}>Activate</button>}
                              <button disabled={busy} onClick={() => askDelete([l.id], l.title)} style={btn('#FEE4E2', '#B42318')}>Delete</button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            <div style={{ ...sub, marginTop: '10px' }}>Showing {fmt(shown.length)} of {fmt(total)} listings</div>
          </>
        )}

        {/* SELLERS */}
        {tab === 'sellers' && (
          <>
            <div style={note}>
              Every account registered on the site. Banning a seller signs them out, stops them signing in or posting, and hides their active listings. You can unban at any time.
            </div>
            <div style={{ ...card, overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '900px' }}>
                  <thead><tr>
                    <th style={th}>Seller</th><th style={th}>Phone</th><th style={th}>Joined</th><th style={th}>Last sign-in</th>
                    <th style={th}>Listings</th><th style={th}>Views</th><th style={th}>Status</th><th style={th}>Actions</th>
                  </tr></thead>
                  <tbody>
                    {sellerRows.length === 0 && !loading && (
                      <tr><td style={{ ...td, textAlign: 'center', color: '#9CA3AF', padding: '40px' }} colSpan={8}>No accounts yet.</td></tr>
                    )}
                    {sellerRows.map(s => (
                      <tr key={s.p.id || 'unknown'}>
                        <td style={td}>
                          <div style={{ fontWeight: 600 }}>{whoLabel(s.p.id)} {s.p.isOwner && <span style={pill('#EEF2FF', '#3730A3')}>You</span>}</div>
                          <div style={sub}>{s.p.email || '—'}</div>
                        </td>
                        <td style={td}>{s.p.phone || '—'}</td>
                        <td style={td}>{dateStr(s.p.joined)}</td>
                        <td style={td}>{s.p.lastSeen ? ago(s.p.lastSeen) : '—'}</td>
                        <td style={td}>{fmt(s.count)}<span style={{ color: '#9CA3AF' }}> · {fmt(s.active)} active</span></td>
                        <td style={td}>{fmt(s.views)}</td>
                        <td style={td}>{s.p.banned ? <span style={pill('#FEF3F2', '#B42318')}>Banned</span> : <span style={pill('#ECFDF3', '#067647')}>Active</span>}</td>
                        <td style={td}>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {s.count > 0 && <button onClick={() => goListings({ seller: s.p.id })} style={btn('#F0F2F4', '#111')}>Listings</button>}
                            {s.p.id && <a href={`/${locale}/seller/${s.p.id}`} target="_blank" rel="noreferrer" style={{ ...btn('#F0F2F4', '#111'), textDecoration: 'none' }}>Profile</a>}
                            {!s.p.isOwner && s.p.id && s.p.id !== 'unknown' && (s.p.banned
                              ? <button disabled={busy} onClick={() => askUnban(s.p)} style={btn(GREEN)}>Unban</button>
                              : <button disabled={busy} onClick={() => askBan(s.p, s.active)} style={btn('#FEE4E2', '#B42318')}>Ban</button>)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* REPORTS */}
        {tab === 'verify' && (
          <div>
            <div style={{ fontSize: '13px', color: '#6B7280', marginBottom: '14px', maxWidth: '720px', lineHeight: 1.6 }}>
              Compare the face in the selfie with the photo on the ID, and check the ID looks genuine and readable. Approving shows the Verified badge on the member's profile and ads. The two photos are deleted as soon as you approve or decline.
            </div>
            {verifications.length === 0 ? (
              <div style={{ ...card, padding: '48px', textAlign: 'center' }}>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#111', marginBottom: '6px' }}>No verification requests</div>
                <div style={{ fontSize: '13px', color: '#6B7280' }}>When a member submits an ID and a selfie, it shows up here for review.</div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {verifications.map(v => (
                  <div key={v.user_id} style={{ ...card, padding: '18px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '12px' }}>
                      <div>
                        <div style={{ fontWeight: 700, color: '#111' }}>{whoLabel(v.user_id)}</div>
                        <div style={sub}>{who(v.user_id).email} · {v.id_type || 'ID'} · sent {ago(v.submitted_at)}</div>
                      </div>
                      <span style={v.status === 'approved' ? pill('#ECFDF3', '#067647') : v.status === 'rejected' ? pill('#FEF3F2', '#B42318') : pill('#F4F3FF', '#6941C6')}>
                        {v.status === 'approved' ? 'Verified' : v.status === 'rejected' ? 'Declined' : 'Waiting for review'}
                      </span>
                    </div>
                    {v.status === 'pending' && (
                      <>
                        <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginBottom: '14px' }}>
                          {[{ label: 'ID document', url: v.id_url }, { label: 'Selfie', url: v.selfie_url }].map(ph => (
                            <div key={ph.label} style={{ flex: '1 1 260px', maxWidth: '420px' }}>
                              <div style={{ ...sub, marginBottom: '6px', fontWeight: 600 }}>{ph.label}</div>
                              {ph.url
                                ? <a href={ph.url} target="_blank" rel="noopener noreferrer"><img src={ph.url} alt={ph.label} style={{ width: '100%', maxHeight: '320px', objectFit: 'contain', background: '#F5F6F8', borderRadius: '10px', border: '1px solid #ECECEC' }} /></a>
                                : <div style={{ padding: '40px', textAlign: 'center', background: '#F5F6F8', borderRadius: '10px', color: '#9CA3AF', fontSize: '13px' }}>Photo not available</div>}
                            </div>
                          ))}
                        </div>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                          <button disabled={busy} onClick={() => act('verify_approve', { user_id: v.user_id }, 'Member verified')} style={btn(GREEN)}>Approve</button>
                          <input value={verifyNote[v.user_id] || ''} onChange={e => setVerifyNote(n => ({ ...n, [v.user_id]: e.target.value }))} placeholder="Reason shown to the member (optional)" style={{ flex: '1 1 220px', maxWidth: '360px', padding: '7px 10px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '12px', fontFamily: 'inherit' }} />
                          <button disabled={busy} onClick={() => act('verify_reject', { user_id: v.user_id, note: verifyNote[v.user_id] || '' }, 'Request declined')} style={btn('#FEE4E2', '#B42318')}>Decline</button>
                        </div>
                      </>
                    )}
                    {v.status !== 'pending' && (
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={sub}>{v.status === 'approved' ? 'Approved' : 'Declined'} {ago(v.decided_at)}{v.note ? ' · ' + v.note : ''}</span>
                        <button disabled={busy} onClick={() => act('verify_revoke', { user_id: v.user_id }, v.status === 'approved' ? 'Verification removed' : 'Request cleared')} style={btn('#F0F2F4', '#111')}>{v.status === 'approved' ? 'Remove verification' : 'Clear'}</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'reports' && (
          <>
            <div style={{ display: 'flex', gap: '6px', marginBottom: '12px', flexWrap: 'wrap' }}>
              {[['open', 'Open'], ['resolved', 'Resolved'], ['all', 'All']].map(([k, label]) => (
                <button key={k} onClick={() => setFReport(k)} style={chip(fReport === k)}>{label} {fmt(k === 'all' ? reports.length : reports.filter(r => (r.status || 'open') === k).length)}</button>
              ))}
            </div>
            {reports.filter(r => fReport === 'all' || (r.status || 'open') === fReport).length === 0 ? (
              <div style={{ ...card, padding: '40px', textAlign: 'center' }}>
                <div style={{ fontSize: '32px', marginBottom: '10px' }}>⚑</div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#111', marginBottom: '6px' }}>{fReport === 'open' ? 'No open reports' : 'No reports'}</div>
                <div style={{ fontSize: '13px', color: '#6B7280' }}>When a user reports a listing, a member or a comment, it shows up here for review.</div>
              </div>
            ) : (
              <div style={{ ...card, overflow: 'hidden' }}>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '900px' }}>
                    <thead><tr>
                      <th style={th}>When</th><th style={th}>What was reported</th><th style={th}>Reason</th><th style={th}>Details</th><th style={th}>Reported by</th><th style={th}>Actions</th>
                    </tr></thead>
                    <tbody>
                      {reports.filter(r => fReport === 'all' || (r.status || 'open') === fReport).map((r, i) => {
                        const l = listings.find(x => x.id === r.listing_id)
                        const open = (r.status || 'open') === 'open'
                        return (
                          <tr key={r.id || i}>
                            <td style={td}><div style={{ whiteSpace: 'nowrap' }}>{ago(r.created_at)}</div><div style={sub}>{dateStr(r.created_at)}</div></td>
                            <td style={td}>
                              {l ? (
                                <div onClick={() => setDetail(l)} style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                                  <Thumb l={l} size={40} />
                                  <div style={{ minWidth: 0 }}>
                                    <div style={{ fontWeight: 600, maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.title}</div>
                                    <div style={sub}>{whoLabel(l.user_id)} · <span style={statusPill(stOf(l))}>{stOf(l)}</span></div>
                                  </div>
                                </div>
                              ) : r.reported_user_id ? (
                                <div style={{ maxWidth: '240px', whiteSpace: 'normal' }}>
                                  <div style={{ fontWeight: 600 }}>{r.comment_id ? 'Comment by ' : 'Member: '}{whoLabel(r.reported_user_id)}</div>
                                  <div style={sub}>{who(r.reported_user_id).email}</div>
                                  {r.comment_text && <div style={{ ...sub, marginTop: '4px', fontStyle: 'italic' }}>“{r.comment_text}”</div>}
                                </div>
                              ) : <span style={{ fontSize: '12px', color: '#9CA3AF' }}>Listing removed</span>}
                            </td>
                            <td style={td}><span style={pill('#FEF3F2', '#B42318')}>{r.reason || '—'}</span></td>
                            <td style={{ ...td, maxWidth: '240px', whiteSpace: 'normal' }}>{r.details || '—'}</td>
                            <td style={td}>{r.reporter_id ? whoLabel(r.reporter_id) : '—'}<div style={sub}>{who(r.reporter_id).email}</div></td>
                            <td style={td}>
                              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                {l && stOf(l) === 'active' && <button disabled={busy} onClick={() => act('status', { ids: [l.id], status: 'hidden' }, 'Listing hidden')} style={btn('#374151')}>Hide listing</button>}
                                {l && <button disabled={busy} onClick={() => askDelete([l.id], l.title)} style={btn('#FEE4E2', '#B42318')}>Delete listing</button>}
                                {r.comment_id && <button disabled={busy} onClick={() => act('comment_delete', { ids: [r.comment_id] }, 'Comment removed')} style={btn('#FEE4E2', '#B42318')}>Remove comment</button>}
                                {r.id && (open
                                  ? <button disabled={busy} onClick={() => act('report_status', { ids: [r.id], status: 'resolved' }, 'Report resolved')} style={btn(GREEN)}>Mark resolved</button>
                                  : <button disabled={busy} onClick={() => act('report_status', { ids: [r.id], status: 'open' }, 'Report reopened')} style={btn('#F0F2F4', '#111')}>Reopen</button>)}
                                                              {r.id && !open && <button disabled={busy} onClick={() => act('report_delete', { ids: [r.id] }, 'Report deleted')} style={btn('#FEE4E2', '#B42318')}>Delete report</button>}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {/* AI CHECKS */}
        {tab === 'checks' && (
          <>
            <div style={note}>
              Every listing and photo is checked automatically before it is published. Blocked items never reach the site. Review them here to catch repeat offenders, or an honest seller who was blocked by mistake.
            </div>
            {!modlogReady && <div style={{ ...card, padding: '14px 16px', marginBottom: '14px', fontSize: '13px', color: '#B54708', background: '#FFFAEB', borderColor: '#FEDF89' }}>The check history table is not set up in the database yet, so nothing is being recorded.</div>}
            <div style={{ display: 'flex', gap: '6px', marginBottom: '12px', flexWrap: 'wrap' }}>
              {[['blocked', 'Blocked', blocked.length], ['approved', 'Approved', modlog.length - blocked.length], ['all', 'All', modlog.length]].map(([k, label, n]) => (
                <button key={k as string} onClick={() => setFCheck(k as string)} style={chip(fCheck === k)}>{label} {fmt(n as number)}</button>
              ))}
            </div>
            {modlog.filter(m => fCheck === 'all' || (fCheck === 'blocked' ? !m.approved : m.approved)).length === 0 ? (
              <div style={{ ...card, padding: '40px', textAlign: 'center' }}>
                <div style={{ fontSize: '32px', marginBottom: '10px' }}>🛡</div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#111', marginBottom: '6px' }}>Nothing here yet</div>
                <div style={{ fontSize: '13px', color: '#6B7280' }}>Checks are recorded from the moment this page was added. Each new posting attempt will appear here.</div>
              </div>
            ) : (
              <div style={{ ...card, overflow: 'hidden' }}>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '940px' }}>
                    <thead><tr>
                      <th style={th}>When</th><th style={th}>Submitted by</th><th style={th}>What was submitted</th><th style={th}>Result</th><th style={th}>Why</th><th style={th}>Actions</th>
                    </tr></thead>
                    <tbody>
                      {modlog.filter(m => fCheck === 'all' || (fCheck === 'blocked' ? !m.approved : m.approved)).map((m, i) => {
                        const p = who(m.user_id)
                        return (
                          <tr key={m.id || i}>
                            <td style={td}><div style={{ whiteSpace: 'nowrap' }}>{ago(m.created_at)}</div><div style={sub}>{dateStr(m.created_at)} {timeStr(m.created_at)}</div></td>
                            <td style={td}>{m.user_id ? <SellerCell id={m.user_id} /> : <span style={{ color: '#9CA3AF' }}>Not signed in</span>}</td>
                            <td style={{ ...td, maxWidth: '300px', whiteSpace: 'normal' }}>
                              <div style={{ fontWeight: 600 }}>{m.title || '—'} {isNew(m.created_at) && !m.approved && <span style={pill('#FFFAEB', '#B54708')}>NEW</span>}</div>
                              <div style={sub}>{[m.source === 'image' ? 'Photo' : 'Listing text', m.category, m.price].filter(Boolean).join(' · ')}</div>
                              {m.description && <div style={{ fontSize: '12px', color: '#6B7280', marginTop: '4px', maxHeight: '54px', overflow: 'hidden' }}>{m.description}</div>}
                            </td>
                            <td style={td}>{m.approved ? <span style={pill('#ECFDF3', '#067647')}>Approved</span> : <span style={pill('#FEF3F2', '#B42318')}>Blocked</span>}{m.risk_level && <div style={sub}>{m.risk_level} risk</div>}</td>
                            <td style={{ ...td, maxWidth: '260px', whiteSpace: 'normal' }}>
                              {m.reason || '—'}
                              {Array.isArray(m.flags) && m.flags.length > 0 && <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '5px' }}>{m.flags.map((f: string, j: number) => <span key={j} style={pill('#F0F2F4', '#374151')}>{f}</span>)}</div>}
                            </td>
                            <td style={td}>
                              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                {m.user_id && <button onClick={() => goListings({ seller: m.user_id })} style={btn('#F0F2F4', '#111')}>Their listings</button>}
                                {m.id && <button disabled={busy} onClick={() => act('modlog_delete', { ids: [m.id] }, 'Entry removed')} style={btn('#F0F2F4', '#111')}>Remove</button>}
                                {m.user_id && !p.isOwner && !p.banned && !m.approved && <button disabled={busy} onClick={() => askBan(p, listings.filter(l => l.user_id === m.user_id && stOf(l) === 'active').length)} style={btn('#FEE4E2', '#B42318')}>Ban</button>}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {/* REVENUE */}
        {tab === 'revenue' && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', marginBottom: '22px' }}>
              <Stat label="Boost revenue" value={revenueText(boosts)} sub={`${boosts.length} payments`} />
              <Stat label="Live boosts" value={fmt(boostedLive)} sub="active right now" />
              <Stat label="Featured listings" value={fmt(featured)} />
            </div>
            {boosts.length === 0 ? (
              <div style={{ ...card, padding: '40px', textAlign: 'center' }}>
                <div style={{ fontSize: '32px', marginBottom: '10px' }}>◆</div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#111', marginBottom: '6px' }}>No boost payments yet</div>
                <div style={{ fontSize: '13px', color: '#6B7280', maxWidth: '420px', margin: '0 auto' }}>
                  When sellers pay to boost listings, each payment appears here.
                </div>
              </div>
            ) : (<>
              <div style={{ ...card, overflow: 'hidden', marginBottom: '16px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr><th style={th}>Month</th><th style={th}>Payments</th><th style={th}>Revenue</th></tr></thead>
                  <tbody>
                    {Object.entries(boosts.reduce((m: Record<string, any[]>, b) => { const k = String(b.created_at || '').slice(0, 7); (m[k] = m[k] || []).push(b); return m }, {})).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12).map(([month, rows]) => (
                      <tr key={month}><td style={td}>{month ? new Date(month + '-15').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : '—'}</td><td style={td}>{fmt(rows.length)}</td><td style={{ ...td, fontWeight: 700 }}>{revenueText(rows)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ ...card, overflow: 'hidden' }}>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '760px' }}>
                    <thead><tr>
                      <th style={th}>Date</th><th style={th}>Listing</th><th style={th}>Seller</th><th style={th}>Tier</th><th style={th}>Amount</th><th style={th}>Paid via</th><th style={th}>Boost ends</th>
                    </tr></thead>
                    <tbody>
                      {boosts.map((b, i) => {
                        const l = listings.find(x => x.id === b.listing_id)
                        return (
                          <tr key={b.id || i}>
                            <td style={td}>{dateStr(b.created_at)}</td>
                            <td style={td}>{l ? <span onClick={() => setDetail(l)} style={{ cursor: 'pointer', fontWeight: 600 }}>{l.title}</span> : <span style={{ color: '#9CA3AF' }}>Listing removed</span>}</td>
                            <td style={td}>{l ? whoLabel(l.user_id) : '—'}</td>
                            <td style={td}>{b.tier || '—'}</td>
                            <td style={td}>{b.currency && b.currency !== 'ETB' ? `${b.currency} ${fmt(Number(b.amount) || Number(b.amount_usd) || 0)}` : money(Number(b.amount) || 0)}</td>
                            <td style={td}>{b.provider || '—'}</td>
                            <td style={td}>{dateStr(b.boost_expires_at)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>)}
          </>
        )}

        {/* SITE ACCESS */}
        {tab === 'messages' && (
          <>
            <div style={{ fontSize: '12px', color: '#6B7280', marginBottom: '12px' }}>Everything sent through the Contact Us and Advertise with Us forms. These are not emailed to you yet, so this page is where to read them.</div>
            <div style={{ display: 'flex', gap: '6px', marginBottom: '12px', flexWrap: 'wrap' }}>
              {[['new', 'New'], ['handled', 'Handled'], ['all', 'All']].map(([k, label]) => (
                <button key={k} onClick={() => setFMsg(k)} style={chip(fMsg === k)}>{label} {fmt(k === 'all' ? inquiries.length : inquiries.filter(m => (m.status || 'new') === k).length)}</button>
              ))}
            </div>
            {inquiries.filter(m => fMsg === 'all' || (m.status || 'new') === fMsg).length === 0 ? (
              <div style={{ ...card, padding: '40px', textAlign: 'center' }}>
                <div style={{ fontSize: '32px', marginBottom: '10px' }}>✉</div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#111', marginBottom: '6px' }}>{fMsg === 'new' ? 'No new messages' : 'No messages'}</div>
                <div style={{ fontSize: '13px', color: '#6B7280' }}>When someone uses Contact Us or Advertise with Us, the message shows up here.</div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {inquiries.filter(m => fMsg === 'all' || (m.status || 'new') === fMsg).map((m, i) => {
                  const isNew = (m.status || 'new') === 'new'
                  const adv = m.type === 'advertise'
                  return (
                    <div key={m.id || i} style={{ ...card, padding: '16px 18px', borderLeft: `4px solid ${isNew ? '#2563EB' : '#E5E7EB'}` }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={pill(adv ? '#FFFAEB' : '#EFF8FF', adv ? '#B54708' : '#175CD3')}>{adv ? 'Advertise with Us' : 'Contact Us'}</span>
                        {isNew && <span style={pill('#EEF2FF', '#3730A3')}>New</span>}
                        <span style={{ fontSize: '12px', color: '#9CA3AF' }}>{ago(m.created_at)} · {dateStr(m.created_at)} {timeStr(m.created_at)}</span>
                      </div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: '#111' }}>{m.subject || '(no subject)'}</div>
                      <div style={{ fontSize: '13px', color: '#374151', margin: '6px 0 10px', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{m.message}</div>
                      <div style={{ fontSize: '13px', color: '#111' }}><strong>{m.name || '—'}</strong>{m.company ? ' · ' + m.company : ''} · <a href={`mailto:${m.email}`} style={{ color: '#2563EB' }}>{m.email}</a></div>
                      <div style={{ display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' }}>
                        <a href={`mailto:${m.email}?subject=${encodeURIComponent('Re: ' + (m.subject || 'Your message to Ethiofy'))}`} style={{ ...btn('#111', '#fff'), textDecoration: 'none', display: 'inline-block' }}>Reply by email</a>
                        {isNew
                          ? <button disabled={busy} onClick={() => act('inquiry_status', { ids: [m.id], status: 'handled' }, 'Marked as handled')} style={btn(GREEN)}>Mark as handled</button>
                          : <button disabled={busy} onClick={() => act('inquiry_status', { ids: [m.id], status: 'new' }, 'Moved back to new')} style={btn('#F0F2F4', '#111')}>Move back to new</button>}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

        {tab === 'growth' && (() => {
          const DAY = 86400000
          const monday = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime() }
          const weeks = Array.from({ length: 12 }, (_, i) => monday(new Date()) - (11 - i) * 7 * DAY)
          const inWeek = (t: number, w: number) => t >= w && t < w + 7 * DAY
          const perWeek = (items: any[], at: (x: any) => any) => weeks.map(w => items.filter(x => { const t = new Date(at(x)).getTime(); return inWeek(t, w) }).length)
          const realListings = listings.filter(l => !who(l.user_id).isOwner)
          const accounts = users.filter(u => !who(u.id).isOwner)
          const wkAccounts = perWeek(accounts, u => u.created_at)
          const wkListings = perWeek(realListings, l => l.created_at)
          const visitRows = stats.filter(x => x.kind === 'visit')
          const wkVisits = weeks.map(w => visitRows.filter(x => inWeek(new Date(x.day + 'T12:00:00').getTime(), w)).reduce((a, x) => a + (x.count || 0), 0))
          const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
          const change = (a: number[]) => { const now = a[11], prev = a[10]; if (!prev && !now) return 'no change'; if (!prev) return 'up from 0 last week'; const pct = Math.round((now - prev) / prev * 100); return (pct >= 0 ? '+' : '') + pct + '% vs last week' }
          const label = (w: number) => new Date(w).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
          const Bars = ({ title, data, color }: { title: string; data: number[]; color: string }) => {
            const max = Math.max(1, ...data)
            return (
              <div style={{ ...card, padding: '16px 18px', flex: '1 1 300px', minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '4px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#111' }}>{title}</div>
                  <div style={{ fontSize: '11px', color: '#9CA3AF' }}>last 12 weeks</div>
                </div>
                <div style={{ fontSize: '24px', fontWeight: 800, color: '#111' }}>{fmt(data[11])} <span style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280' }}>this week · {change(data)}</span></div>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: '5px', height: '90px', marginTop: '12px' }}>
                  {data.map((v, i) => (
                    <div key={i} title={`Week of ${label(weeks[i])}: ${fmt(v)}`} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%' }}>
                      <div style={{ height: Math.max(2, Math.round(v / max * 84)) + 'px', background: v ? color : '#E5E7EB', borderRadius: '4px 4px 0 0' }} />
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#9CA3AF', marginTop: '5px' }}><span>{label(weeks[0])}</span><span>{label(weeks[11])}</span></div>
                <div style={{ fontSize: '11px', color: '#9CA3AF', marginTop: '6px' }}>{fmt(sum(data))} in 12 weeks</div>
              </div>
            )
          }
          // listing quality
          const live = listings.filter(l => l.status === 'active' && !who(l.user_id).isOwner)
          const quality: { label: string; rows: any[] }[] = [
            { label: 'No photo', rows: live.filter(l => !Array.isArray(l.image_urls) || l.image_urls.length === 0) },
            { label: 'No price', rows: live.filter(l => !Number(l.price_amount)) },
            { label: 'Very short description (under 40 characters)', rows: live.filter(l => String(l.description || '').trim().length < 40) },
            { label: 'No contact phone', rows: live.filter(l => !String(l.contact_phone || '').trim()) },
            { label: 'Older than 60 days and still live', rows: live.filter(l => Date.now() - new Date(l.created_at).getTime() > 60 * DAY) },
          ]
          // demand
          const agg = (kind: string) => { const m: Record<string, number> = {}; stats.filter(x => x.kind === kind).forEach(x => { m[x.key] = (m[x.key] || 0) + (x.count || 0) }); return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 15) }
          const topSearch = agg('search'), noResult = agg('search_none')
          const List = ({ title, note, rows, empty }: { title: string; note: string; rows: [string, number][]; empty: string }) => (
            <div style={{ ...card, padding: '16px 18px', flex: '1 1 300px', minWidth: 0 }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#111' }}>{title}</div>
              <div style={{ fontSize: '11px', color: '#9CA3AF', marginBottom: '10px' }}>{note}</div>
              {rows.length === 0 ? <div style={{ fontSize: '13px', color: '#9CA3AF', padding: '14px 0' }}>{empty}</div> : rows.map(([k, n]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', fontSize: '13px', padding: '6px 0', borderBottom: '1px solid #F5F5F5' }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{k}</span><span style={{ fontWeight: 700, color: '#111' }}>{fmt(n)}</span>
                </div>
              ))}
            </div>
          )
          return (
            <>
              <div style={{ fontSize: '12px', color: '#6B7280', marginBottom: '14px' }}>Your demo samples and your own account are left out of every number on this page.</div>
              {!statsReady && <div style={{ ...card, padding: '12px 16px', marginBottom: '14px', fontSize: '13px', color: '#B54708', background: '#FFFAEB' }}>Visit and search counting is not set up yet in the database.</div>}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', marginBottom: '22px' }}>
                <Bars title="Visits" data={wkVisits} color="#2563EB" />
                <Bars title="New accounts" data={wkAccounts} color="#16A34A" />
                <Bars title="New listings" data={wkListings} color="#D97706" />
              </div>
              <div style={{ fontSize: '11px', color: '#9CA3AF', margin: '-12px 0 22px' }}>A visit is one browser session. Counting started on 10 December 2026; earlier weeks show no visits.</div>

              <div style={{ fontSize: '14px', fontWeight: 800, color: '#111', marginBottom: '10px' }}>Listing quality <span style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280' }}>· {fmt(live.length)} live listings from sellers</span></div>
              <div style={{ ...card, marginBottom: '22px', overflow: 'hidden' }}>
                {quality.map(qr => (
                  <div key={qr.label} style={{ padding: '12px 16px', borderBottom: '1px solid #F5F5F5' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                      <span>{qr.label}</span><span style={{ fontWeight: 800, color: qr.rows.length ? '#B54708' : '#16A34A' }}>{fmt(qr.rows.length)}</span>
                    </div>
                    {qr.rows.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                        {qr.rows.slice(0, 12).map(l => <span key={l.id} onClick={() => setDetail(l)} style={{ ...pill('#F3F4F6', '#111'), cursor: 'pointer', maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.title}</span>)}
                        {qr.rows.length > 12 && <span style={{ fontSize: '12px', color: '#9CA3AF' }}>and {fmt(qr.rows.length - 12)} more</span>}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div style={{ fontSize: '14px', fontWeight: 800, color: '#111', marginBottom: '10px' }}>What buyers search for <span style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280' }}>· last 90 days</span></div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', marginBottom: '22px' }}>
                <List title="Most searched" note="How many times each was searched" rows={topSearch} empty="No searches recorded yet." />
                <List title="Searched but nothing found" note="Demand you have no listings for yet" rows={noResult} empty="No empty searches recorded yet." />
              </div>
            </>
          )
        })()}

        {tab === 'access' && (
          <>
            <div style={note}>
              This is the shared username and password testers type to open the whole site. Changing it here updates it everywhere within about 30 seconds — share the new values with your testers.
            </div>
            <div style={{ ...card, padding: '22px', maxWidth: '440px' }}>
              {!gateLoaded ? (
                <div style={{ fontSize: '13px', color: '#9CA3AF' }}>Loading current credentials…</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#444', display: 'block', marginBottom: '6px' }}>Username</label>
                    <input value={gateUser} onChange={e => setGateUser(e.target.value)}
                      style={{ width: '100%', padding: '10px 12px', border: '1.5px solid #E5E7EB', borderRadius: '9px', fontSize: '14px', fontFamily: 'inherit', outline: 'none' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#444', display: 'block', marginBottom: '6px' }}>Password</label>
                    <input value={gatePwd} onChange={e => setGatePwd(e.target.value)}
                      style={{ width: '100%', padding: '10px 12px', border: '1.5px solid #E5E7EB', borderRadius: '9px', fontSize: '14px', fontFamily: 'inherit', outline: 'none' }} />
                  </div>
                  <button disabled={gateSaving || !gateUser || !gatePwd} onClick={saveGate}
                    style={{ ...btn(GREEN), padding: '11px', fontSize: '14px', opacity: (gateSaving || !gateUser || !gatePwd) ? 0.6 : 1 }}>
                    {gateSaving ? 'Saving…' : 'Save credentials'}
                  </button>
                  {gateMsg && (
                    <div style={{ fontSize: '13px', color: gateMsg.startsWith('Saved') ? '#067647' : '#B42318' }}>{gateMsg}</div>
                  )}
                  <div style={{ fontSize: '11px', color: '#9CA3AF', lineHeight: 1.5, borderTop: '1px solid #F0F0F0', paddingTop: '12px' }}>
                    Testers will be prompted for these when they open the site. They take effect on the next page load after saving.
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {/* Listing detail */}
      {detail && (() => {
        const l = listings.find(x => x.id === detail.id) || detail
        const p = who(l.user_id)
        const st = stOf(l)
        const imgs: string[] = Array.isArray(l.image_urls) ? l.image_urls : []
        const facts: [string, any][] = [
          ['Category', [l.category, l.subcategory].filter(Boolean).join(' · ')], ['Location', [l.neighbourhood, l.city].filter(Boolean).join(', ')],
          ['Posted', dateStr(l.created_at) + ' ' + timeStr(l.created_at)], ['Views', fmt(l.views || 0)],
          ['Contact phone', l.contact_phone], ['Boost ends', l.boost_expires_at ? dateStr(l.boost_expires_at) : ''], ['Listing ID', l.id],
        ]
        const their = listings.filter(x => x.user_id === l.user_id)
        return (
          <div onClick={() => setDetail(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', justifyContent: 'flex-end', zIndex: 150 }}>
            <div onClick={e => e.stopPropagation()} style={{ width: '520px', maxWidth: '100%', height: '100%', background: '#fff', overflowY: 'auto', padding: '22px 24px', boxShadow: '-10px 0 30px rgba(0,0,0,0.15)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', marginBottom: '14px' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '18px', fontWeight: 800, color: '#111', lineHeight: 1.25 }}>{l.title}</div>
                  <div style={{ fontSize: '15px', fontWeight: 700, color: '#111', marginTop: '6px' }}>{l.price_label}</div>
                  <div style={{ display: 'flex', gap: '5px', marginTop: '8px', flexWrap: 'wrap' }}>
                    <span style={statusPill(st)}>{st}</span>
                    {l.is_featured && <span style={pill('#FFF7E6', '#B7791F')}>★ Featured</span>}
                    {isNew(l.created_at) && l.user_id !== OWNER_ID && <span style={pill('#ECFDF3', '#067647')}>NEW</span>}
                  </div>
                </div>
                <button onClick={() => setDetail(null)} style={{ ...btn('#F0F2F4', '#111'), fontSize: '14px' }}>✕</button>
              </div>

              {imgs.length > 0 ? (
                <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', marginBottom: '16px', paddingBottom: '4px' }}>
                  {imgs.map((src, i) => <a key={i} href={src} target="_blank" rel="noreferrer" style={{ flexShrink: 0 }}><img src={src} alt="" style={{ height: '170px', borderRadius: '10px', display: 'block', background: '#F0F2F4' }} onError={e => { e.currentTarget.style.display = 'none' }} /></a>)}
                </div>
              ) : <div style={{ ...note, marginBottom: '16px' }}>This listing has no photos.</div>}

              <div style={{ ...card, padding: '14px 16px', marginBottom: '14px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase', color: '#9CA3AF', marginBottom: '8px' }}>Posted by</div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#111' }}>{whoLabel(l.user_id)} {p.isOwner && <span style={pill('#EEF2FF', '#3730A3')}>You · sample</span>} {p.banned && <span style={pill('#FEF3F2', '#B42318')}>Banned</span>}</div>
                <div style={{ fontSize: '13px', color: '#444', marginTop: '4px', lineHeight: 1.6 }}>
                  {p.email && <div>{p.email}</div>}
                  {(p.phone || l.contact_phone) && <div>{p.phone || l.contact_phone}</div>}
                  <div style={{ color: '#9CA3AF' }}>Joined {dateStr(p.joined)} · {their.length} listing{their.length === 1 ? '' : 's'}{p.lastSeen ? ' · last sign-in ' + ago(p.lastSeen) : ''}</div>
                </div>
                <div style={{ display: 'flex', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
                  <button onClick={() => { setDetail(null); goListings({ seller: l.user_id }) }} style={btn('#F0F2F4', '#111')}>All their listings</button>
                  {!p.isOwner && l.user_id && (p.banned
                    ? <button disabled={busy} onClick={() => askUnban(p)} style={btn(GREEN)}>Unban</button>
                    : <button disabled={busy} onClick={() => askBan(p, their.filter(x => stOf(x) === 'active').length)} style={btn('#FEE4E2', '#B42318')}>Ban seller</button>)}
                </div>
              </div>

              <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase', color: '#9CA3AF', marginBottom: '6px' }}>Description</div>
              <div style={{ fontSize: '13px', color: '#222', lineHeight: 1.6, whiteSpace: 'pre-wrap', marginBottom: '16px' }}>{l.description || '—'}</div>

              <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', rowGap: '7px', fontSize: '13px', marginBottom: '20px' }}>
                {facts.filter(f => f[1]).map(([k, v]) => <div key={k} style={{ display: 'contents' }}><div style={{ color: '#9CA3AF' }}>{k}</div><div style={{ color: '#222', wordBreak: 'break-word' }}>{String(v)}</div></div>)}
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderTop: '1px solid #F0F0F0', paddingTop: '14px' }}>
                {st === 'active' && <a href={`/${locale}/listing/${l.id}`} target="_blank" rel="noreferrer" style={{ ...btn('#111'), textDecoration: 'none' }}>Open on site ↗</a>}
                <button disabled={busy} onClick={() => act('feature', { ids: [l.id], value: !l.is_featured }, l.is_featured ? 'Removed from featured' : 'Featured')} style={btn(l.is_featured ? '#6B7280' : '#FBBF24', l.is_featured ? '#fff' : '#111')}>{l.is_featured ? 'Unfeature' : 'Feature'}</button>
                {st === 'active'
                  ? <button disabled={busy} onClick={() => act('status', { ids: [l.id], status: 'hidden' }, 'Listing hidden')} style={btn('#374151')}>Hide</button>
                  : <button disabled={busy} onClick={() => act('status', { ids: [l.id], status: 'active' }, 'Listing activated')} style={btn(GREEN)}>Activate</button>}
                <button disabled={busy} onClick={() => askDelete([l.id], l.title)} style={btn('#FEE4E2', '#B42318')}>Delete</button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Confirm */}
      {confirm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: '20px' }}>
          <div style={{ ...card, padding: '24px', maxWidth: '400px', width: '100%' }}>
            <div style={{ fontSize: '16px', fontWeight: 800, color: '#111', marginBottom: '8px' }}>{confirm.title}</div>
            <div style={{ fontSize: '13px', color: confirm.danger ? '#B42318' : '#6B7280', marginBottom: '20px', lineHeight: 1.5 }}>{confirm.body}</div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button onClick={() => setConfirm(null)} style={btn('#F0F2F4', '#111')}>Cancel</button>
              <button disabled={busy} onClick={async () => { const c = confirm; await c.run(); setConfirm(null) }} style={btn(confirm.danger ? '#D92D20' : GREEN)}>{confirm.label}</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div style={{ position: 'fixed', bottom: '22px', left: '50%', transform: 'translateX(-50%)', background: toast.bad ? '#B42318' : '#111', color: '#fff', fontSize: '13px', fontWeight: 600, padding: '10px 18px', borderRadius: '10px', zIndex: 300, boxShadow: '0 8px 24px rgba(0,0,0,0.2)', maxWidth: '90vw' }}>{toast.msg}</div>
      )}
    </div>
  )
}
