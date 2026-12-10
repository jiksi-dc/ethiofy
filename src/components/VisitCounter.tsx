'use client'
import { useEffect } from 'react'

// Counts one visit per browser session for the owner's Growth page. Shows nothing.
export default function VisitCounter() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem('ethiofy_visit')) return
      sessionStorage.setItem('ethiofy_visit', '1')
      fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'visit' }), keepalive: true }).catch(() => {})
    } catch {}
  }, [])
  return null
}
