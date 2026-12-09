// Listings posted by the owner account are demo samples: they show visitors
// how an ad looks, are not real items, and must never offer a way to contact.
export const SAMPLE_OWNER_ID = 'f4e58c4a-8753-4967-a60b-fb89b0094807'
export const SAMPLE_LABEL = 'DEMO SAMPLE · NOT A REAL AD'
export const isSample = (l: any): boolean => !!l && l.user_id === SAMPLE_OWNER_ID
