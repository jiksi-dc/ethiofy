import { MetadataRoute } from 'next'

const BASE = 'https://www.ethiofy.com'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/dashboard', '/messages', '/api/', '/auth'],
    },
    sitemap: `${BASE}/sitemap.xml`,
    host: BASE,
  }
}
