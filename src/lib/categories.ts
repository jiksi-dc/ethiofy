// The types a seller can choose when posting, by category.
// The home page filters use this same list, so every type that can be posted can also be found.
export const SUBCATEGORIES: Record<string, string[]> = {
Discover: ['Tourist Attraction','National Park','Nature & Wildlife','Museum & Heritage','Religious Site','Festival & Cultural Event','Concert & Entertainment','Sports Event','Food & Dining Experience','Market & Shopping','Tour Package','Other Experience'],
  Properties: ['Residential for Rent','Residential for Sale','Commercial for Rent','Commercial for Sale','Land & Plots'],
  Vehicles: ['Cars','Trucks & LGVs','Motorcycles','Auto Parts & Accessories','Heavy Vehicles'],
  Machinery: ['Farm Equipment','Construction Machinery','Generators','Industrial Equipment','Other Machinery'],
  Classifieds: ['Mobile Phones','Electronics','Furniture & Home','Clothing & Accessories','Sports Equipment','Other'],
  Jobs: ['Accounting & Finance','Engineering','IT & Technology','Healthcare','Education','Sales & Marketing','Other'],
}

// Older names still stored on some listings, and the current name each one belongs to.
const OLDER_NAMES: Record<string,string> = {
  'Used Cars':'Cars', 'New Cars':'Cars',
  'Construction':'Construction Machinery', 'Industrial':'Industrial Equipment',
  'Clothing':'Clothing & Accessories',
}
const current = (name:string) => OLDER_NAMES[name] || name

// True when a listing's type belongs under the chosen filter, including listings saved under an older name.
export function typeMatches(listingType: string | null | undefined, chosen: string): boolean {
  const a = current((listingType || '').trim()), f = current(chosen.trim())
  if (a === f) return true
  if (a === 'Commercial' && f.startsWith('Commercial')) return true
  if (f === 'Commercial' && a.startsWith('Commercial')) return true
  return false
}
