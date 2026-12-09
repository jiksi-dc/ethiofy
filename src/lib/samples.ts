// Listings posted by the owner account are demo samples: they show visitors
// how an ad looks, are for display only, and must never offer a way to contact.
export const SAMPLE_OWNER_ID = 'f4e58c4a-8753-4967-a60b-fb89b0094807'
export const isSample = (l: any): boolean => !!l && l.user_id === SAMPLE_OWNER_ID

type SampleText = {
  band: string          // strip across a sample's photo
  barStrong: string     // listing page bar, bold part
  barRest: string       // listing page bar, rest of sentence
  noSellerStrong: string
  noSellerRest: string
  postButton: string
  cardCta: string       // replaces the Call button on homepage cards
  sellerStrong: string  // bar on the samples account page
  sellerRest: string
}

const TEXT: Record<string, SampleText> = {
  en: {
    band: 'DEMO SAMPLE · FOR DISPLAY ONLY',
    barStrong: 'This is a demo sample.',
    barRest: 'It shows how an ad looks on Ethiofy. It is for display only, so there is no one to contact.',
    noSellerStrong: 'Demo sample',
    noSellerRest: '— there is no seller to contact.',
    postButton: 'Post your own ad — free',
    cardCta: 'Demo sample — post yours →',
    sellerStrong: 'These are demo samples.',
    sellerRest: 'They show how ads look on Ethiofy. They are for display only, so there is no one to contact.',
  },
  am: {
    band: 'የማሳያ ናሙና · ለእይታ ብቻ',
    barStrong: 'ይህ የማሳያ ናሙና ነው።',
    barRest: 'ማስታወቂያ በEthiofy ላይ እንዴት እንደሚታይ ያሳያል። ለእይታ ብቻ ስለሆነ የሚገናኙት ሰው የለም።',
    noSellerStrong: 'የማሳያ ናሙና',
    noSellerRest: '— የሚገናኙት ሻጭ የለም።',
    postButton: 'የራስዎን ማስታወቂያ ይለጥፉ — በነጻ',
    cardCta: 'የማሳያ ናሙና — የእርስዎን ይለጥፉ →',
    sellerStrong: 'እነዚህ የማሳያ ናሙናዎች ናቸው።',
    sellerRest: 'ማስታወቂያዎች በEthiofy ላይ እንዴት እንደሚታዩ ያሳያሉ። ለእይታ ብቻ ስለሆኑ የሚገናኙት ሰው የለም።',
  },
  ar: {
    band: 'عينة تجريبية · للعرض فقط',
    barStrong: 'هذه عينة تجريبية.',
    barRest: 'توضّح كيف يظهر الإعلان على Ethiofy. وهي للعرض فقط، ولا يوجد أحد للتواصل معه.',
    noSellerStrong: 'عينة تجريبية',
    noSellerRest: '— لا يوجد بائع للتواصل معه.',
    postButton: 'انشر إعلانك — مجاناً',
    cardCta: 'عينة تجريبية — انشر إعلانك ←',
    sellerStrong: 'هذه عينات تجريبية.',
    sellerRest: 'توضّح كيف تظهر الإعلانات على Ethiofy. وهي للعرض فقط، ولا يوجد أحد للتواصل معه.',
  },
  fr: {
    band: 'EXEMPLE DÉMO · POUR AFFICHAGE UNIQUEMENT',
    barStrong: 'Ceci est un exemple de démonstration.',
    barRest: "Il montre à quoi ressemble une annonce sur Ethiofy. Il est affiché à titre d'exemple uniquement : il n'y a personne à contacter.",
    noSellerStrong: 'Exemple de démonstration',
    noSellerRest: "— il n'y a aucun vendeur à contacter.",
    postButton: 'Publiez votre annonce — gratuit',
    cardCta: 'Exemple démo — publiez la vôtre →',
    sellerStrong: 'Ce sont des exemples de démonstration.',
    sellerRest: "Ils montrent à quoi ressemblent les annonces sur Ethiofy. Ils sont affichés à titre d'exemple uniquement : il n'y a personne à contacter.",
  },
}

export const sampleText = (locale?: string | null): SampleText => TEXT[String(locale || 'en')] || TEXT.en

// Kept for existing imports: the English band text.
export const SAMPLE_LABEL = TEXT.en.band
