'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import BackHomeBar from '@/components/BackHomeBar'

// Reached from the password-reset email (via /auth/callback, which signs the user in).
export default function ResetPasswordPage() {
  const supabase = createClient()
  const [ready, setReady] = useState<'checking'|'ok'|'nosession'>('checking')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setReady(data.user ? 'ok' : 'nosession'))
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
    if (password !== confirm) { setError('The two passwords do not match.'); return }
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (error) setError(error.message)
    else setDone(true)
  }

  const input: React.CSSProperties = {width:'100%',padding:'8px 12px',border:'1px solid #e5e7eb',borderRadius:'8px',fontSize:'14px',outline:'none',boxSizing:'border-box'}
  const label: React.CSSProperties = {display:'block',fontSize:'14px',fontWeight:500,marginBottom:'4px'}

  return (
    <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',background:'#f9fafb',padding:'16px'}}>
      <div style={{position:'absolute',top:0,left:0,right:0}}><BackHomeBar/></div>
      <div style={{background:'white',borderRadius:'16px',padding:'32px',maxWidth:'360px',width:'100%',boxShadow:'0 1px 3px rgba(0,0,0,0.1)'}}>
        <div style={{height:'4px',borderRadius:'4px',marginBottom:'24px',background:'linear-gradient(90deg,#22c55e,#facc15,#ef4444)'}}/>
        <h1 style={{fontSize:'24px',fontWeight:700,marginBottom:'4px'}}>Set a new password</h1>
        <p style={{fontSize:'14px',color:'#6b7280',marginBottom:'24px'}}>Choose a new password for your Ethiofy account.</p>
        {ready === 'checking' && <p style={{fontSize:'14px',color:'#6b7280'}}>Loading…</p>}
        {ready === 'nosession' && (
          <p style={{fontSize:'14px',color:'#6b7280'}}>This reset link has expired or was already used. <Link href="/login" style={{color:'#ca8a04',fontWeight:500}}>Request a new one</Link>.</p>
        )}
        {ready === 'ok' && done && (
          <p style={{fontSize:'14px',color:'#047857'}}>Your password has been updated. <Link href="/" style={{color:'#ca8a04',fontWeight:500}}>Continue to Ethiofy</Link>.</p>
        )}
        {ready === 'ok' && !done && (
          <form onSubmit={handleSubmit}>
            {error && <div style={{marginBottom:'16px',padding:'12px',background:'#fef2f2',color:'#b91c1c',fontSize:'14px',borderRadius:'8px'}}>{error}</div>}
            <div style={{marginBottom:'16px'}}>
              <label style={label}>New password</label>
              <input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="new-password" style={input}/>
            </div>
            <div style={{marginBottom:'16px'}}>
              <label style={label}>Confirm new password</label>
              <input type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} required autoComplete="new-password" style={input}/>
            </div>
            <button type="submit" disabled={loading}
              style={{width:'100%',padding:'10px',background:'#facc15',border:'none',borderRadius:'8px',fontSize:'14px',fontWeight:600,cursor:'pointer',opacity:loading?0.5:1}}>
              {loading ? 'Saving…' : 'Update password'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
