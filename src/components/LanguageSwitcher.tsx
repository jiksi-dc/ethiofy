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
    <div role="group" aria-label="Language" style={{display:'flex',justifyContent:'center',alignItems:'center',gap:'5px',width:'100%'}}>
      <span aria-hidden="true" style={{fontSize:'11px',lineHeight:1}}>{'\u{1F310}'}</span>
      {LANGS.map(l=>{
        const on=l.code===locale
        return <button key={l.code} type="button" onClick={()=>{ if(!on) switchLocale(l.code) }} aria-pressed={on}
          style={{height:'20px',padding:'0 8px',borderRadius:'999px',border:on?'1px solid #17532A':'1px solid #D1D5DB',background:on?'#17532A':'#fff',color:on?'#fff':'#111',fontSize:'10px',fontWeight:700,fontFamily:'inherit',cursor:'pointer',whiteSpace:'nowrap',lineHeight:1}}>{l.label}</button>
      })}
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
