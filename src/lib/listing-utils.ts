// Shared helpers used by the home page, listing page, post form and dashboard.

// Approximate USD -> ETB rate used for sorting/filtering mixed-currency prices and
// for the "≈ ETB" hint on the post form. Override with NEXT_PUBLIC_USD_ETB_RATE.
export const USD_ETB_RATE = Number(process.env.NEXT_PUBLIC_USD_ETB_RATE) || 160

export const SITE_URL = (process.env.NEXT_PUBLIC_BASE_URL || 'https://www.ethiofy.com').replace(/\/$/, '')

type Priced = { price_amount?: number | string | null; price_currency?: string | null; price_label?: string | null }

/** Listing price expressed in ETB so USD and ETB listings compare correctly. */
export function priceInEtb(l: Priced): number {
  const label = l.price_label || ''
  const raw = l.price_amount != null && l.price_amount !== '' ? Number(l.price_amount) : Number(label.replace(/[^0-9.]/g, ''))
  const amount = Number.isFinite(raw) ? raw : 0
  const currency = (l.price_currency || (/usd|\$/i.test(label) ? 'USD' : 'ETB')).toUpperCase()
  return currency === 'USD' ? amount * USD_ETB_RATE : amount
}

/** "Bole, Addis Ababa" — without a stray comma when the neighbourhood is empty. */
export function formatLocation(neighbourhood?: string | null, city?: string | null): string {
  return [neighbourhood, city].map(s => (s || '').trim()).filter(Boolean).join(', ')
}

/** Normalise an Ethiopian or international phone number to +<digits>. */
export function normalizePhone(phone?: string | null): string {
  let d = (phone || '').replace(/[^0-9+]/g, '')
  if (!d) return ''
  if (d.startsWith('00')) d = '+' + d.slice(2)
  if (d.startsWith('+')) return '+' + d.slice(1).replace(/\+/g, '')
  d = d.replace(/\+/g, '')
  if (d.startsWith('0') && d.length === 10) return '+251' + d.slice(1) // 09XXXXXXXX
  if ((d.startsWith('9') || d.startsWith('7')) && d.length === 9) return '+251' + d // 9XXXXXXXX
  return '+' + d
}

/** True when the number has a plausible length once normalised. */
export function isValidPhone(phone?: string | null): boolean {
  const n = normalizePhone(phone)
  const digits = n.replace(/\D/g, '')
  if (n.startsWith('+251')) return digits.length === 12
  return digits.length >= 8 && digits.length <= 15
}

export const telHref = (phone?: string | null) => `tel:${normalizePhone(phone)}`
export const waHref = (phone?: string | null) => `https://wa.me/${normalizePhone(phone).replace(/\D/g, '')}`

/**
 * Subcategory names differ slightly between older listings, the post form and the
 * browse filters ("Commercial" vs "Commercial for Rent", "Construction" vs
 * "Construction Machinery", "Used Cars" vs "Cars"). Treat them as the same thing.
 */
export function subcatMatches(listingSubcat?: string | null, wanted?: string | null): boolean {
  const norm = (s?: string | null) => (s || '').trim().toLowerCase().replace(/^(used|new)\s+/, '')
  const a = norm(listingSubcat), b = norm(wanted)
  if (!b) return true
  if (!a) return false
  return a === b || a.startsWith(b) || b.startsWith(a)
}

export const VEHICLE_MAKES = ['Audi','BMW','BYD','Changan','Chery','Chevrolet','Citroën','Daihatsu','Dongfeng','Fiat','Ford','Foton','Geely','Great Wall','Haval','Hino','Honda','Hyundai','Isuzu','JAC','Jeep','Kia','Land Rover','Lexus','Mahindra','Mazda','Mercedes','MG','Mitsubishi','Nissan','Opel','Peugeot','Renault','Scania','Škoda','Subaru','Suzuki','Tata','Tesla','Toyota','Volkswagen','Volvo','Other']

/** Makes were stored under slightly different names over time. */
export function makeMatches(listingMake?: string | null, wanted?: string | null): boolean {
  const norm = (s?: string | null) => (s || '').trim().toLowerCase().replace(/-benz$/, '')
  return !wanted || norm(listingMake) === norm(wanted)
}

export const FUEL_TYPES = ['Petrol','Diesel','Hybrid','Plug-in Hybrid','Electric']

export const CITIES = ['Addis Ababa','Dire Dawa','Hawassa','Bahir Dar','Mekelle','Adama','Gondar','Jimma','Dessie','Jijiga']

/** Model years from next year back `span` years, newest first. */
export function modelYears(span = 35): string[] {
  const y = new Date().getFullYear() + 1
  return Array.from({ length: span + 1 }, (_, i) => String(y - i))
}
