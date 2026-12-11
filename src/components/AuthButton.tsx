'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'

export default function AuthButton() {
  const [user, setUser] = useState<any>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null)
    })
    return () => subscription.unsubscribe()
  }, [])

  // The menu is drawn on top of the whole page, placed under the avatar, so no section of the page can
  // cut it off and it always stays on screen. It closes on a click elsewhere, Esc, scroll or resize.
  const boxRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  useLayoutEffect(() => {
    if (!menuOpen || !boxRef.current) { setPos(null); return }
    const r = boxRef.current.getBoundingClientRect()
    const W = 180
    const left = Math.max(8, Math.min(r.right - W, window.innerWidth - W - 8))
    setPos({ top: r.bottom + 8, left })
  }, [menuOpen])
  useEffect(() => {
    if (!menuOpen) return
    const away = (e: MouseEvent) => {
      const t = e.target as Node
      if (boxRef.current?.contains(t) || menuRef.current?.contains(t)) return
      setMenuOpen(false)
    }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }
    const close = () => setMenuOpen(false)
    document.addEventListener('mousedown', away)
    document.addEventListener('keydown', esc)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc)
      window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close)
    }
  }, [menuOpen])

  async function signOut() {
    await supabase.auth.signOut()
    setMenuOpen(false)
    // Leave the page: what was on screen belonged to the signed-in account.
    window.location.href = '/'
  }

  if (!user) return (
    <a href="/login" style={{fontSize:'13px',fontWeight:600,padding:'9px 18px',background:'#fff',color:'#111',borderRadius:'8px',textDecoration:'none',border:'1.5px solid #E5E7EB',whiteSpace:'nowrap'}}>Sign in</a>
  )

  const meta = user.user_metadata
  const initials = meta?.first_name && meta?.last_name
    ? (meta.first_name[0] + meta.last_name[0]).toUpperCase()
    : user.email?.slice(0,2).toUpperCase() ?? 'U'

  return (
    <div ref={boxRef} style={{position:'relative'}}>
      <button onClick={()=>setMenuOpen(o=>!o)} style={{width:'36px',height:'36px',borderRadius:'50%',background:'#2563EB',color:'white',fontSize:'13px',fontWeight:700,border:'none',cursor:'pointer',fontFamily:'inherit'}}>
        {initials}
      </button>
      {menuOpen && pos && createPortal(
        <div ref={menuRef} style={{position:'fixed',top:pos.top,left:pos.left,fontFamily:'-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',background:'white',border:'1px solid #E5E7EB',borderRadius:'12px',boxShadow:'0 4px 20px rgba(0,0,0,0.12)',width:'180px',padding:'8px',zIndex:10000}}>
          <p style={{fontSize:'11px',color:'#9CA3AF',padding:'4px 8px',margin:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{user.email}</p>
          <hr style={{margin:'6px 0',border:'none',borderTop:'1px solid #F3F4F6'}}/>
          <a href='/dashboard' style={{display:'block',padding:'8px',fontSize:'13px',color:'#111',textDecoration:'none',borderRadius:'8px'}}>Dashboard</a>
          <hr style={{margin:'4px 0',border:'none',borderTop:'1px solid #F3F4F6'}}/>
          <button onClick={signOut} style={{width:'100%',textAlign:'left',padding:'8px',fontSize:'13px',color:'#EF4444',background:'none',border:'none',cursor:'pointer',borderRadius:'8px',fontFamily:'inherit'}}>Sign out</button>
        </div>,
        document.body
      )}
    </div>
  )
}
