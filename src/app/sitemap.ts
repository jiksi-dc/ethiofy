import { MetadataRoute } from 'next'
import { SAMPLE_OWNER_ID } from '@/lib/samples'

const BASE = 'https://www.ethiofy.com'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let listings: { id: string; created_at: string }[] = []
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/listings?status=eq.active&user_id=neq.${SAMPLE_OWNER_ID}&select=id,created_at&order=created_at.desc&limit=1000`,
      {
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
          Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!}`,
        },
        next: { revalidate: 3600 },
      }
    )
    if (res.ok) listings = await res.json()
  } catch {}

  const listingUrls: MetadataRoute.Sitemap = listings.map(l => ({
    url: `${BASE}/en/listing/${l.id}`,
    lastModified: new Date(l.created_at),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }))

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE}/en`,          lastModified: new Date(), changeFrequency: 'daily',   priority: 1.0 },
    { url: `${BASE}/en/post`,     lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE}/en/boost`,    lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE}/en/discover`, lastModified: new Date(), changeFrequency: 'daily',   priority: 0.9 },
  ]

  return [...staticRoutes, ...listingUrls]
}
