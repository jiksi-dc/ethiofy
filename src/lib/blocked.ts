'use client'
import { useEffect, useState } from 'react'

export type Blocked = { id: string; name: string }
let cache: Blocked[] | null = null
let pending: Promise<Blocked[]> | null = null
const listeners = new Set<(b: Blocked[]) => void>()

function load(): Promise<Blocked[]> {
  if (cache) return Promise.resolve(cache)
  if (!pending) pending = fetch('/api/safety').then(r => r.json()).then(d => (cache = d.blocked || [])).catch(() => (cache = []))
  return pending
}
function publish(next: Blocked[]) { cache = next; listeners.forEach(f => f(next)) }

// The members the signed-in visitor has blocked, shared by every part of the page.
export function useBlocked() {
  const [blocked, setBlocked] = useState<Blocked[]>(cache || [])
  useEffect(() => {
    listeners.add(setBlocked)
    load().then(setBlocked)
    return () => { listeners.delete(setBlocked) }
  }, [])
  return { blocked, isBlocked: (id?: string | null) => !!id && blocked.some(b => b.id === id) }
}

export async function setBlock(userId: string, name: string, on: boolean): Promise<string | null> {
  const r = await fetch('/api/safety', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: on ? 'block' : 'unblock', user_id: userId }) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) return d.error || 'Something went wrong. Please try again.'
  const cur = (cache || []).filter(b => b.id !== userId)
  publish(on ? [...cur, { id: userId, name }] : cur)
  return null
}

export async function sendReport(p: { user_id?: string; comment_id?: string; listing_id?: string; reason: string; details: string }): Promise<string | null> {
  const r = await fetch('/api/safety', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'report', ...p }) })
  const d = await r.json().catch(() => ({}))
  return r.ok ? null : (d.error || 'Something went wrong. Please try again.')
}
