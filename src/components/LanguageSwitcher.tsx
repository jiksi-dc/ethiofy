'use client'
import {useLocale} from 'next-intl'
import {useRouter, usePathname} from 'next/navigation'

const LANGS = [
  {code:'en', label:'English'},
  {code:'am', label:'አማርኛ'},
  {code:'ar', label:'العربية'},
  {code:'fr', label:'Français'},
]

export default function LanguageSwitcher({compact=false}:{compact?:boolean}) {
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()

  const switchLocale = (newLocale: string) => {
    const segments = pathname.split('/')
    if (['en','am','ar','fr'].includes(segments[1])) {
      segments[1] = newLocale
    } else {
      segments.splice(1, 0, newLocale)
    }
    router.push(segments.join('/'))
  }

  if (compact) return (
    <div style={{position:'relative',width:'40px',height:'28px',border:'1px solid #E5E7EB',borderRadius:'10px',background:'#fff',color:'#111',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'10px',fontWeight:700,gap:'2px'}}>
      <span aria-hidden="true">{locale.toUpperCase()}</span><span aria-hidden="true" style={{fontSize:'8px'}}>{'\u25BC'}</span>
      <select aria-label="Language" value={locale} onChange={e=>switchLocale(e.target.value)}
        style={{position:'absolute',inset:0,width:'100%',height:'100%',opacity:0,cursor:'pointer',fontSize:'16px'}}>
        {LANGS.map(l=><option key={l.code} value={l.code}>{l.label}</option>)}
      </select>
    </div>
  )

  return (
    <div style={{position:'relative'}}>
      <select
        value={locale}
        onChange={e=>switchLocale(e.target.value)}
        style={{background:'#F3F4F6',color:'#111',border:'1px solid #E5E7EB',borderRadius:'8px',padding:'8px 12px',fontSize:'13px',fontWeight:500,cursor:'pointer',fontFamily:'inherit',outline:'none'}}>
        {LANGS.map(l=><option key={l.code} value={l.code}>{l.label}</option>)}
      </select>
    </div>
  )
}
