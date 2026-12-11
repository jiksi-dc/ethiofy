'use client'
import { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import { useTranslations, useLocale } from 'next-intl'
import { createClient } from '@/lib/supabase'
import { isSample, sampleText } from '@/lib/samples'
import SampleBand from '@/components/SampleBand'
import AuthButton from '@/components/AuthButton'
import { useBlocked } from '@/lib/blocked'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import { SUBCATEGORIES, typeMatches } from '@/lib/categories'
import { uiText } from '@/lib/ui-text'

// Remembers where the visitor was on the home page (category, filters, scroll position),
// so pressing Back from a listing returns them to the same place.
const HOME_STATE_KEY = 'ethiofy_home_state'
let cameBackToHome = false
if (typeof window !== 'undefined') window.addEventListener('popstate', () => { cameBackToHome = true })

function renderAiMarkdown(src: string){
  let s = src.replace(/[<>]/g, c => (c === '<' ? '&lt;' : '&gt;'))
  s = s.replace(/(?:^\|.*\|[ \t]*\n?)+/gm, block => {
    const rows = block.trim().split('\n').map(r => r.trim()).filter(Boolean)
    const cells = rows.map(r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim()))
    const body = cells.filter(row => !row.every(c => /^-+$/.test(c)))
    if (body.length === 0) return ''
    const head = body[0]; const rest = body.slice(1)
    const th = head.map(c => '<th style="text-align:left;padding:4px 8px;border-bottom:1px solid #ddd;font-weight:600;">'+c+'</th>').join('')
    const trs = rest.map(row => '<tr>' + row.map(c => '<td style="padding:4px 8px;border-bottom:1px solid #f0f0f0;">'+c+'</td>').join('') + '</tr>').join('')
    return '<table style="border-collapse:collapse;width:100%;margin:6px 0;font-size:12px;"><thead><tr>'+th+'</tr></thead><tbody>'+trs+'</tbody></table>'
  })
  s = s.replace(/^#{2,3}\s?(.*)$/gm, '<div style="font-weight:700;margin:8px 0 4px;">$1</div>')
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/^\s*---\s*$/gm, '<hr style="border:none;border-top:1px solid #eee;margin:8px 0;">')
  s = s.replace(/^\s*[-\u2022]\s+(.*)$/gm, '<li style="margin:2px 0;">$1</li>')
  s = s.replace(/(<li[\s\S]*?<\/li>)/g, '<ul style="margin:4px 0;padding-left:18px;">$1</ul>')
  s = s.replace(/<\/ul>\s*<ul[^>]*>/g, '')
  s = s.replace(/\n/g, '<br>')
  s = s.replace(/<br>\s*(<div|<hr|<ul|<table)/g, '$1')
  s = s.replace(/(<\/div>|<hr[^>]*>|<\/ul>|<\/table>)\s*<br>/g, '$1')
  return s
}

const POPULAR = [
  { key:'properties', name:'Properties', items:['Residential for Rent','Residential for Sale','Commercial','Land & Plots'] },
  { key:'vehicles',   name:'Vehicles',   items:['Used Cars','New Cars','Trucks & LGVs','Motorcycles'] },
  { key:'classifieds',name:'Classifieds',items:['Mobile Phones','Electronics','Furniture & Home','Clothing'] },
  { key:'machinery',  name:'Machinery',  items:['Farm Equipment','Construction','Generators','Industrial'] },
  { key:'jobs',       name:'Jobs',       items:['Accounting & Finance','Engineering','IT & Technology','Healthcare'] },
]

const SUBCATS: Record<string,string[]> = SUBCATEGORIES

const CITIES = ['Addis Ababa','Hawassa','Bahir Dar','Dire Dawa','Mekelle','Adama','Jimma','Gondar']

const IMGS: Record<string,string[]> = {
  Properties:['https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=600&q=85','https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=600&q=85'],
  Vehicles:  ['https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?w=600&q=85','https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=600&q=85'],
  Machinery: ['https://images.unsplash.com/photo-1592478411213-6153e4ebc07d?w=600&q=85','https://images.unsplash.com/photo-1530685932526-48ec92998eaa?w=600&q=85'],
  Classifieds:['https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=600&q=85','https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=600&q=85'],
  Jobs:      ['https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=600&q=85','https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=600&q=85'],
}

interface Listing {
  image_urls?:string[]; id:string; title:string; price_label:string; city:string
  neighbourhood:string; category:string; subcategory:string; created_at:string; user_id:string; verified?:boolean
}

const FeaturedCard = ({l, locale}: {l:any, locale:string}) => {
  const imgs = l.image_urls?.length ? l.image_urls : IMGS[l.category]||[]
  const img = imgs[0]||''
  return (
    <a href={`/${locale}/listing/${l.id}`} style={{textDecoration:'none',display:'block',marginBottom:'10px'}}>
      <div style={{background:'#fff',borderRadius:'14px',border:'1px solid #F3F4F6',overflow:'hidden',animation:'featuredshimmer 3s ease-in-out infinite',position:'relative'}}>
        <div style={{background:'linear-gradient(90deg,#B8860B,#DAA520,#B8860B)',height:'3px'}}/>
        <div style={{position:'absolute',top:'10px',right:'10px',background:'linear-gradient(135deg,#B8860B,#DAA520)',color:'white',fontSize:'9px',fontWeight:800,letterSpacing:'1px',padding:'2px 7px',borderRadius:'5px'}}>⭐ FEATURED</div>
        <div style={{height:'120px',background:'#F9FAFB',overflow:'hidden',position:'relative'}}>
          {isSample(l) && <SampleBand locale={locale}/>}
          {img && <img src={img} alt={l.title} loading="lazy" decoding="async" onError={(e)=>{const fb=(IMGS[l.category]||[])[0]; if(fb&&e.currentTarget.src!==fb){e.currentTarget.src=fb}else{e.currentTarget.style.visibility='hidden'}}} style={{width:'100%',height:'100%',objectFit:'cover'}}/>}
        </div>
        <div style={{padding:'10px 12px'}}>
          <div style={{fontSize:'10px',color:'#9CA3AF',marginBottom:'3px'}}>{l.subcategory||l.category} · {l.city}</div>
          <div style={{fontSize:'13px',fontWeight:700,color:'#111',marginBottom:'5px',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{l.title}</div>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
            <span style={{fontSize:'14px',fontWeight:800,color:'#111'}}>{l.price_label}</span>
            <span style={{fontSize:'11px',color:'#2563EB',fontWeight:600}}>View →</span>
          </div>
        </div>
      </div>
    </a>
  )
}

const BoostCTA = ({locale}: {locale:string}) => (
  <a href={`/${locale}/boost`} style={{textDecoration:'none',display:'block',marginBottom:'10px'}}>
    <div style={{background:'#fff',borderRadius:'14px',border:'1.5px dashed #E5E7EB',padding:'16px',textAlign:'center'}}>
      <div style={{fontSize:'18px',marginBottom:'6px'}}>⭐</div>
      <div style={{fontSize:'12px',fontWeight:700,color:'#111',marginBottom:'4px'}}>{uiText(locale,'Boost your listing')}</div>
      <div style={{fontSize:'11px',color:'#6B7280',lineHeight:1.5,marginBottom:'10px'}}>{uiText(locale,'Get 10× more views. Featured from $2/week.')}</div>
      <div style={{background:'#111',color:'white',fontSize:'11px',fontWeight:700,padding:'7px 14px',borderRadius:'8px',display:'inline-block'}}>{uiText(locale,'Learn more →')}</div>
    </div>
  </a>
)

const PUBLIC_COLS = 'id,title,description,price,price_label,category,subcategory,city,neighbourhood,status,views,created_at,user_id,image_urls,price_amount,price_currency,is_featured,is_top,boost_expires_at,admission_fee,event_date,event_end_date,event_time,venue,website,organizer,region,area_sqm,body_condition,body_type,employment_type,fuel_type,mechanical_condition,mileage,seller_type,bedrooms,bathrooms,make,model,year,transmission,purpose,company,salary,condition,capacity,address,amenities'
const CONTACT_COLS = PUBLIC_COLS + ',contact_phone,contact_name'

const HouseAdBanner = ({ locale }: { locale: string }) => (
  <a href={`/${locale}/advertise`} className="house-ad" style={{display:'block',position:'relative',width:'100%',borderRadius:'18px',overflow:'hidden',boxShadow:'0 6px 20px rgba(0,0,0,0.12)',textDecoration:'none'}}>
    <video ref={el=>{if(!el||el.dataset.lz)return;el.dataset.lz='1';el.muted=true;const io=new IntersectionObserver(es=>{if(es[0].isIntersecting){io.disconnect();el.src=window.matchMedia('(max-width:768px)').matches?'/ethiofy_ad_strip_phone.mp4':'/ethiofy_ad_strip_desktop_4.mp4';el.play().catch(()=>{})}},{rootMargin:'300px'});io.observe(el)}} preload="none" muted loop playsInline style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover'}}/>
    <div className="house-ad-sheen" style={{position:'absolute',inset:0,pointerEvents:'none'}}/>
  </a>
)

const AD_BANNERS: Record<string, (locale: string) => React.ReactNode> = {
  properties: (locale) => <HouseAdBanner locale={locale}/>,
  vehicles:   (locale) => <HouseAdBanner locale={locale}/>,
  machinery:  (locale) => <HouseAdBanner locale={locale}/>,
}

const filterLabel:React.CSSProperties = {fontSize:'11px',fontWeight:700,textTransform:'uppercase',letterSpacing:'1px',color:'#6B7280',marginBottom:'8px',display:'block'}
const filterSelect:React.CSSProperties = {width:'100%',padding:'8px 10px',border:'1.5px solid #E5E7EB',borderRadius:'8px',fontSize:'13px',color:'#111',background:'#fff',fontFamily:'inherit',outline:'none',cursor:'pointer'}
const filterInput:React.CSSProperties = {width:'100%',padding:'8px 10px',border:'1.5px solid #E5E7EB',borderRadius:'8px',fontSize:'13px',color:'#111',fontFamily:'inherit',outline:'none'}

const HERO_MAKES = ['Toyota','Suzuki','Hyundai','Kia','Nissan','Mitsubishi','Volkswagen','Ford','Honda','Mercedes-Benz','BMW','Lexus','Tesla','Isuzu','Mahindra','Other']
const HERO_FIELDS = SUBCATEGORIES.Jobs // same list as the post form, so every field can be found
const HERO_PURPOSE = ['For Sale','For Rent']
const HERO_FUEL = ['Petrol','Diesel','Hybrid','Electric','Plug-in Hybrid']
const HERO_TRANSMISSION = ['Automatic','Manual']
const HERO_CONDITION = ['New','Used','Refurbished','For Parts']
const HERO_EMPLOYMENT = ['Full-time','Part-time','Contract','Internship','Temporary']
const HERO_YEARS = (()=>{const y=new Date().getFullYear();const a=[];for(let v=y;v>=y-25;v--)a.push(String(v));return a})()
const heroLbl:React.CSSProperties = {fontSize:'10px',fontWeight:700,letterSpacing:'0.4px',textTransform:'uppercase',color:'#9CA3AF',marginBottom:'4px',display:'block'}
const heroField:React.CSSProperties = {width:'100%',height:'44px',padding:'0 12px',border:'1.5px solid #E5E7EB',borderRadius:'10px',fontSize:'14px',outline:'none',fontFamily:'inherit',background:'#fff',color:'#111'}


const DiscoverCard = ({l, locale}: {l: any, locale: string}) => {
const isUpcoming = l.event_date && new Date(l.event_date) >= new Date()
const isPast = l.event_date && new Date(l.event_date) < new Date()
const dateObj = l.event_date ? new Date(l.event_date) : null
const day = dateObj ? dateObj.getDate() : null
const month = dateObj ? dateObj.toLocaleString('en-ET',{month:'short'}) : null
return (
<div onClick={()=>window.location.href=`/${locale}/listing/${l.id}`}
style={{background:'#fff',borderRadius:'14px',overflow:'hidden',border:'1px solid #F3F4F6',cursor:'pointer',display:'flex',gap:'0',minHeight:'100px',transition:'box-shadow .15s'}}>
{dateObj && (
<div style={{width:'72px',minWidth:'72px',background:isUpcoming?'#0f3460':'#F3F4F6',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'12px 8px'}}>
<div style={{fontSize:'22px',fontWeight:900,color:isUpcoming?'white':'#6B7280',lineHeight:1}}>{day}</div>
<div style={{fontSize:'11px',fontWeight:700,color:isUpcoming?'rgba(255,255,255,0.8)':'#9CA3AF',textTransform:'uppercase',letterSpacing:'1px'}}>{month}</div>
</div>
)}
<div style={{flex:1,padding:'12px 14px',display:'flex',flexDirection:'column',justifyContent:'space-between'}}>
<div>
<div style={{display:'flex',alignItems:'center',gap:'6px',marginBottom:'4px',flexWrap:'wrap'}}>
<span style={{fontSize:'10px',fontWeight:700,background:isUpcoming?'#ECFDF5':isPast?'#F3F4F6':'#EFF6FF',color:isUpcoming?'#059669':isPast?'#9CA3AF':'#2563EB',padding:'2px 8px',borderRadius:'10px',letterSpacing:'0.5px'}}>
{isUpcoming?'Upcoming':isPast?'Past':l.subcategory}
</span>
{l.subcategory && <span style={{fontSize:'10px',color:'#9CA3AF'}}>{l.subcategory}</span>}
{isSample(l) && <span style={{fontSize:'10px',fontWeight:800,background:'#B45309',color:'#fff',padding:'2px 8px',borderRadius:'10px',letterSpacing:'0.5px'}}>{sampleText(locale).band}</span>}
</div>
<a href={`/${locale}/listing/${l.id}`} onClick={(e)=>e.stopPropagation()} style={{display:'block',fontSize:'13px',fontWeight:700,color:'#111',marginBottom:'3px',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',textDecoration:'none'}}>{l.title}</a>
<div style={{fontSize:'11px',color:'#6B7280'}}>{l.city}{l.event_time?' · '+l.event_time:''}</div>
</div>
<div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginTop:'8px'}}>
<span style={{fontSize:'12px',fontWeight:700,color:'#111'}}>{l.price_label}</span>
{l.admission_fee && <span style={{fontSize:'10px',background:'#FFFBEB',color:'#92400E',padding:'2px 7px',borderRadius:'10px',fontWeight:600}}>{l.admission_fee}</span>}
</div>
</div>
</div>
)
}

function EthiofyBrandLogo() {
  return (
    <span className="nav-logo">
      <Image
        src="/brand/ethiofy-lion-header-logo.png"
        alt="Ethiofy"
        width={1376}
        height={768}
        className="nav-logo-img"
        sizes="(max-width: 394px) 76vw, (max-width: 768px) 300px, 320px"
        priority
      />
    </span>
  )
}

export default function Home() {
  const t = useTranslations()
  const locale = useLocale()
  const tx = (english:string, vars?:Record<string,string|number>) => uiText(locale, english, vars)
  const [activeCat, setActiveCat] = useState('All')
  const homeRestore = useRef<any>(null)
  const fetchSeq = useRef(0)
  const resultCount = useRef(0)
  const homeScrollY = useRef(0)
  const [adMuted, setAdMuted] = useState(true)
  const [adPaused, setAdPaused] = useState(false)
  const adRef = useRef<HTMLVideoElement>(null)
  useEffect(()=>{
    const v = adRef.current
    if (v) { v.muted = true; v.play().then(()=>setAdPaused(false)).catch(()=>setAdPaused(true)) }
    const id = setInterval(()=>{
      const vv = adRef.current
      if (vv && vv.paused && vv.muted) { vv.play().then(()=>setAdPaused(false)).catch(()=>{}) }
    }, 3000)
    return ()=>clearInterval(id)
  }, [])
  const [search, setSearch] = useState('')
  const [aiOpen, setAiOpen] = useState(false)
  const [aiMessages, setAiMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([])
  const [aiInput, setAiInput] = useState('')
  const [aiLoading, setAiLoading] = useState(false); const [mobileFilters, setMobileFilters] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false) // phone only: the filter boxes stay folded so results come first
  const [listings, setListings] = useState<Listing[]>([])
  const { isBlocked } = useBlocked()
  const [loading, setLoading] = useState(true)
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const [user, setUser] = useState<any>(null)
const [featuredListings, setFeaturedListings] = useState<any[]>([])

  const [filterCity, setFilterCity] = useState('')
  const [filterSubcat, setFilterSubcat] = useState('')
  const [filterMinPrice, setFilterMinPrice] = useState('')
  const [filterMaxPrice, setFilterMaxPrice] = useState('')
  const [filterSort, setFilterSort] = useState('newest')
  const [filterPurpose, setFilterPurpose] = useState('')
  const [filterBeds, setFilterBeds] = useState('')
  const [filterBaths, setFilterBaths] = useState('')
  const [filterFurnished, setFilterFurnished] = useState('')
  const [filterMake, setFilterMake] = useState('')
  const [filterFuel, setFilterFuel] = useState('')
  const [filterTransmission, setFilterTransmission] = useState('')
  const [filterMinYear, setFilterMinYear] = useState('')
  const [filterCondition, setFilterCondition] = useState('')
  const [filterEmployment, setFilterEmployment] = useState('')
  const [filterField, setFilterField] = useState('')

  const TABS = [
    { key:'all',        name:'All' },
    { key:'properties', name:'Properties' },
    { key:'vehicles',   name:'Vehicles' },
    { key:'classifieds',name:'Classifieds' },
    { key:'machinery',  name:'Machinery' },
    { key:'jobs',       name:'Jobs' },
  ]

  useEffect(()=>{
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => e.target.classList.toggle('cat-row-off', !e.isIntersecting))
    }, {rootMargin: '100px'})
    const watch = () => document.querySelectorAll('.cat-row').forEach(r => obs.observe(r))
    watch()
    const mo = new MutationObserver(watch)
    mo.observe(document.body, {childList: true, subtree: true})
    return () => { obs.disconnect(); mo.disconnect() }
  }, [])

  useEffect(()=>{
    fetchListings()
    const supabase = createClient()
    supabase.auth.getUser().then(({data})=>{
      setUser(data.user)
      if(data.user) loadSaved(data.user.id)
    })
  },[activeCat])

  const applyHomeFilters = (v:any) => {
    setFilterCity(v.city||''); setFilterSubcat(v.subcat||''); setFilterMinPrice(v.minPrice||''); setFilterMaxPrice(v.maxPrice||'')
    setFilterSort(v.sort||'newest'); setFilterPurpose(v.purpose||''); setFilterBeds(v.beds||''); setFilterBaths(v.baths||'')
    setFilterFurnished(v.furnished||''); setFilterMake(v.make||''); setFilterFuel(v.fuel||''); setFilterTransmission(v.transmission||'')
    setFilterMinYear(v.minYear||''); setFilterCondition(v.condition||''); setFilterEmployment(v.employment||''); setFilterField(v.field||'')
  }

  useEffect(()=>{
    if (homeRestore.current && homeRestore.current.cat === activeCat) { applyHomeFilters(homeRestore.current); return }
    setFilterCity('')
    setFilterSubcat('')
    setFilterMinPrice('')
    setFilterMaxPrice('')
    setFilterSort('newest')
    setFilterPurpose('')
    setFilterBeds('')
    setFilterBaths('')
    setFilterFurnished('')
    setFilterMake('')
    setFilterFuel('')
    setFilterTransmission('')
    setFilterMinYear('')
    setFilterCondition('')
    setFilterEmployment('')
    setFilterField('')
  },[activeCat])

  // On Back, Forward or Refresh of the home page, bring back the saved category, filters and search.
  useEffect(()=>{
    const w = window as any
    const nav = performance.getEntriesByType('navigation')[0] as any
    const firstMount = !w.__ethiofyHomeSeen
    w.__ethiofyHomeSeen = true
    const back = cameBackToHome || (firstMount && nav && (nav.type === 'back_forward' || nav.type === 'reload'))
    cameBackToHome = false
    if (!back) {
      const want = new URLSearchParams(window.location.search).get('cat')
      if (want && ['Properties','Vehicles','Machinery','Classifieds','Jobs','Discover'].includes(want)) {
        setActiveCat(want)
        setTimeout(() => document.getElementById('results')?.scrollIntoView(), 400)
      }
      return
    }
    try {
      const v = JSON.parse(sessionStorage.getItem(HOME_STATE_KEY) || 'null')
      if (!v) return
      homeRestore.current = v
      homeScrollY.current = v.y || 0
      setSearch(v.search || '')
      if (v.cat && v.cat !== 'All') setActiveCat(v.cat)
      else applyHomeFilters(v)
    } catch {}
  },[])

  // Keep the saved state up to date.
  const saveHomeState = () => {
    try {
      sessionStorage.setItem(HOME_STATE_KEY, JSON.stringify({ cat:activeCat, search, y:homeScrollY.current,
        city:filterCity, subcat:filterSubcat, minPrice:filterMinPrice, maxPrice:filterMaxPrice, sort:filterSort, purpose:filterPurpose,
        beds:filterBeds, baths:filterBaths, furnished:filterFurnished, make:filterMake, fuel:filterFuel, transmission:filterTransmission,
        minYear:filterMinYear, condition:filterCondition, employment:filterEmployment, field:filterField }))
    } catch {}
  }
  const saveHomeStateRef = useRef(saveHomeState)
  saveHomeStateRef.current = saveHomeState
  useEffect(()=>{ if (!homeRestore.current) saveHomeState() },[activeCat,search,filterCity,filterSubcat,filterMinPrice,filterMaxPrice,filterSort,filterPurpose,filterBeds,filterBaths,filterFurnished,filterMake,filterFuel,filterTransmission,filterMinYear,filterCondition,filterEmployment,filterField])
  useEffect(()=>{
    let timer: any = null
    const onScroll = () => {
      if (homeRestore.current || timer) return
      timer = setTimeout(()=>{ timer = null; homeScrollY.current = window.scrollY; saveHomeStateRef.current() }, 200)
    }
    window.addEventListener('scroll', onScroll, { passive:true })
    return () => { window.removeEventListener('scroll', onScroll); if (timer) clearTimeout(timer) }
  },[])

  // For the owner's Growth page: record what people search for, and whether anything was found.
  useEffect(()=>{
    const q = search.trim().toLowerCase().replace(/\s+/g,' ')
    if (q.length < 3 || loading) return
    const timer = setTimeout(()=>{
      try {
        const sent = JSON.parse(sessionStorage.getItem('ethiofy_searches') || '[]')
        if (sent.includes(q)) return
        sent.push(q); sessionStorage.setItem('ethiofy_searches', JSON.stringify(sent.slice(-50)))
      } catch {}
      fetch('/api/track', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ kind:'search', query:q, results: resultCount.current }) }).catch(()=>{})
    }, 2500)
    return () => clearTimeout(timer)
  },[search, loading])

  // Once the listings are back on screen, return to the saved scroll position.
  useEffect(()=>{
    const v = homeRestore.current
    if (!v || loading || v.cat !== activeCat) return
    let tries = 0
    const go = () => {
      const want = v.y || 0
      const canReach = document.documentElement.scrollHeight - window.innerHeight >= want - 4
      if (canReach || tries >= 12) { window.scrollTo(0, want); homeScrollY.current = want; homeRestore.current = null; saveHomeStateRef.current(); return }
      tries++; setTimeout(go, 150)
    }
    setTimeout(go, 60)
  },[loading, activeCat])

  async function loadSaved(userId: string) {
    const supabase = createClient()
    const {data} = await supabase.from('saved_listings').select('listing_id').eq('user_id',userId)
    if(data) setSaved(new Set(data.map((r:any)=>r.listing_id)))
  }

  async function fetchProfile(userId: string) {
    const supabase = createClient()
    const {data} = await supabase.from('profiles').select('verified').eq('id', userId).single()
    return data?.verified || false
  }

  async function fetchFeatured() {
const supabase = createClient()
const {data} = await supabase.from('listings').select(PUBLIC_COLS as any).eq('status','active').eq('is_featured',true).gte('boost_expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(6)
setFeaturedListings((data as any)||[])
}

async function fetchListings() {
    const mine = ++fetchSeq.current
    setLoading(true)
    const supabase = createClient()
    const {data:{user:u}} = await supabase.auth.getUser()
    let q = supabase.from('listings').select((u ? CONTACT_COLS : PUBLIC_COLS) as any).ilike('status','active').order('created_at',{ascending:false})
    if (activeCat==='Discover') q = q.ilike('category','Discover Ethiopia')
else if (activeCat!=='All') q = q.ilike('category',activeCat)
    const {data} = await q.limit(100)
    if (mine !== fetchSeq.current) return // a newer request has started; ignore this older answer
    setListings((data as any)||[])
    setLoading(false)
  }

  const toggleSave = async (id:string,e:React.MouseEvent) => {
    e.stopPropagation()
    if(!user) { window.location.href='/login'; return }
    const supabase = createClient()
    const isSaved = saved.has(id)
    setSaved(prev=>{ const n=new Set(prev); isSaved?n.delete(id):n.add(id); return n })
    if(isSaved) {
      await supabase.from('saved_listings').delete().eq('user_id',user.id).eq('listing_id',id)
    } else {
      await supabase.from('saved_listings').insert({user_id:user.id,listing_id:id})
    }
  }

  const clearFilters = () => {
    setFilterCity('')
    setFilterSubcat('')
    setFilterMinPrice('')
    setFilterMaxPrice('')
    setFilterSort('newest')
    setFilterPurpose('')
    setFilterBeds('')
    setFilterBaths('')
    setFilterFurnished('')
    setFilterMake('')
    setFilterFuel('')
    setFilterTransmission('')
    setFilterMinYear('')
    setFilterCondition('')
    setFilterEmployment('')
    setFilterField('')
    setSearch('')
  }

  const hasActiveFilters = filterCity || filterSubcat || filterMinPrice || filterMaxPrice || filterPurpose || filterBeds || filterBaths || filterFurnished || filterMake || filterFuel || filterTransmission || filterMinYear || filterCondition || filterEmployment || filterField || search

  const USD_TO_ETB = 161.8 // approx rate, to compare and order mixed-currency prices
  const priceETB = (l:any) => { const amt = Number(l.price_amount) || Number(String(l.price_label||'').replace(/[^0-9.]/g,'')) || 0; return String(l.price_currency||'').toUpperCase()==='USD' ? amt*USD_TO_ETB : amt }
  let filtered = listings.filter(l => {
    if (isBlocked((l as any).user_id)) return false
    if (search.trim()) {
      // every word typed must appear somewhere in the ad: title, description, place, category, type, make or model (any order)
      const x = l as any
      const text = [l.title, x.description, l.city, l.neighbourhood, l.category, l.subcategory, x.make, x.model].filter(Boolean).join(' ').toLowerCase()
      if (!search.toLowerCase().split(/\s+/).filter(Boolean).every(w => text.includes(w))) return false
    }
    if (filterCity && l.city !== filterCity) return false
    if (filterSubcat && !typeMatches(l.subcategory, filterSubcat)) return false
    if (filterMinPrice && priceETB(l) < Number(filterMinPrice)) return false
    if (filterMaxPrice && priceETB(l) > Number(filterMaxPrice)) return false
    if (filterPurpose && !(l.subcategory||'').toLowerCase().includes(filterPurpose.toLowerCase())) return false
    if (filterBeds && String((l as any).bedrooms||'') !== filterBeds) return false
    if (filterBaths && String((l as any).bathrooms||'') !== filterBaths) return false
    if (filterFurnished && String((l as any).furnished||'') !== filterFurnished) return false
    if (filterMake && (l as any).make !== filterMake) return false
    if (filterFuel && (l as any).fuel_type !== filterFuel) return false
    if (filterTransmission && (l as any).transmission !== filterTransmission) return false
    if (filterMinYear && Number((l as any).year||0) < Number(filterMinYear)) return false
    if (filterCondition && (l as any).condition !== filterCondition) return false
    if (filterEmployment && (l as any).employment_type !== filterEmployment) return false
    if (filterField && l.subcategory !== filterField) return false
    return true
  })

  resultCount.current = filtered.length
  if (filterSort === 'price_asc') filtered = [...filtered].sort((a,b) => priceETB(a) - priceETB(b))
  if (filterSort === 'price_desc') filtered = [...filtered].sort((a,b) => priceETB(b) - priceETB(a))
  // real sellers' ads always come before demo samples (unless sorting by price)
  if (filterSort !== 'price_asc' && filterSort !== 'price_desc') filtered = [...filtered].sort((a,b) => Number(isSample(a)) - Number(isSample(b)))

  const Card = ({l}:{l:Listing}) => {
    const imgs = l.image_urls?.length ? l.image_urls : IMGS[l.category]||[]
    const img = imgs[0]||''
    return (
      <div onClick={()=>window.location.href=`/${locale}/listing/${l.id}`}
        style={{background:'#fff',borderRadius:'12px',overflow:'hidden',border:'1px solid #F3F4F6',cursor:'pointer',transition:'box-shadow .15s'}}>
        <div style={{position:'relative',height:'180px',background:'#F9FAFB'}}>
          {isSample(l) && <SampleBand locale={locale}/>}
          {img && <img src={img} alt={l.title} loading="lazy" decoding="async" onError={(e)=>{const fb=(IMGS[l.category]||[])[0]; if(fb&&e.currentTarget.src!==fb){e.currentTarget.src=fb}else{e.currentTarget.style.visibility='hidden'}}} style={{width:'100%',height:'100%',objectFit:'cover'}}/>}
          <div style={{position:'absolute',bottom:isSample(l)?'30px':'8px',left:'8px',background:'rgba(0,0,0,0.7)',color:'white',fontSize:'12px',fontWeight:700,padding:'3px 8px',borderRadius:'6px'}}>
            {l.price_label}
          </div>
          <button onClick={(e)=>toggleSave(l.id,e)}
            style={{position:'absolute',top:'8px',right:'8px',background:'rgba(255,255,255,0.9)',border:'none',borderRadius:'50%',width:'30px',height:'30px',cursor:'pointer',fontSize:'15px',display:'flex',alignItems:'center',justifyContent:'center'}}>
            {saved.has(l.id)?'♥':'♡'}
          </button>
          <div style={{position:'absolute',top:'8px',left:'8px',background:'#2563EB',color:'white',fontSize:'10px',fontWeight:600,padding:'2px 7px',borderRadius:'5px'}}>
            {tx(l.subcategory||l.category)}
          </div>
          {l.verified && (
            <div style={{position:'absolute',bottom:'8px',right:'8px',background:'#059669',color:'white',fontSize:'9px',fontWeight:700,padding:'2px 7px',borderRadius:'5px',display:'flex',alignItems:'center',gap:'3px'}}>
              ✓ Verified
            </div>
          )}
        </div>
        <div style={{padding:'10px 12px 12px'}}>
          <a href={`/${locale}/listing/${l.id}`} onClick={(e)=>e.stopPropagation()} style={{display:'block',fontSize:'13px',fontWeight:600,color:'#111',marginBottom:'3px',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',textDecoration:'none'}}>{l.title}</a>
          <div style={{fontSize:'11px',color:'#6B7280',marginBottom:'8px'}}>{[l.neighbourhood,l.city].filter(Boolean).join(', ')}</div>
          {(() => {
            const beds=(l as any).bedrooms, baths=(l as any).bathrooms, area=(l as any).area_sqm
            if(!beds && !baths && !area) return null
            return (
              <div style={{display:'flex',alignItems:'center',gap:'12px',fontSize:'11px',color:'#6B7280',borderTop:'1px solid #F3F4F6',paddingTop:'8px',marginBottom:'8px'}}>
                {beds ? <span style={{display:'flex',alignItems:'center',gap:'4px'}}>🛏 {beds}</span> : null}
                {baths ? <span style={{display:'flex',alignItems:'center',gap:'4px'}}>🛁 {baths}</span> : null}
                {area ? <span style={{display:'flex',alignItems:'center',gap:'4px'}}>⛶ {area}m²</span> : null}
              </div>
            )
          })()}
          {(() => {
            if(isSample(l)) return (
              <a href={`/${locale}/post`} onClick={(e)=>e.stopPropagation()}
                style={{display:'flex',alignItems:'center',justifyContent:'center',gap:'6px',width:'100%',background:'#FFFBEB',color:'#92400E',fontSize:'12px',fontWeight:700,padding:'8px',borderRadius:'8px',textDecoration:'none',fontFamily:'inherit',border:'1px solid #FDE68A',boxSizing:'border-box'}}>
                {sampleText(locale).cardCta}
              </a>
            )
            const phone=(l as any).contact_phone || (l as any).phone
            if(!phone) return user ? null : (
              <a href={`/${locale}/login?next=/${locale}/listing/${l.id}`} onClick={(e)=>e.stopPropagation()}
                style={{display:'flex',alignItems:'center',justifyContent:'center',gap:'6px',width:'100%',background:'#fff',color:'#111',fontSize:'12px',fontWeight:700,padding:'8px',borderRadius:'8px',textDecoration:'none',fontFamily:'inherit',border:'1px solid #E5E7EB'}}>
                📞 Sign in to call
              </a>
            )
            return (
              <a href={`tel:${phone}`} onClick={(e)=>e.stopPropagation()}
                style={{display:'flex',alignItems:'center',justifyContent:'center',gap:'6px',width:'100%',background:'#fff',color:'#111',fontSize:'12px',fontWeight:700,padding:'8px',borderRadius:'8px',textDecoration:'none',fontFamily:'inherit',border:'1px solid #E5E7EB'}}>
                📞 {tx('Call')}
              </a>
            )
          })()}
        </div>
      </div>
    )
  }

  const FilterPanel = () => (
    <div className="filter-panel" style={{position:'sticky',top:'120px',alignSelf:'start',background:'#fff',borderRadius:'14px',border:'1px solid #F3F4F6',padding:'18px',display:'flex',flexDirection:'column',gap:'18px',minWidth:'200px'}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
        <span style={{fontSize:'13px',fontWeight:700,color:'#111'}}>{tx('Filters')}{hasActiveFilters && <span className="filter-dot" style={{display:'none',width:'7px',height:'7px',borderRadius:'50%',background:'#2563EB',marginLeft:'6px',verticalAlign:'middle'}}/>}</span>
        {hasActiveFilters && (
          <button onClick={clearFilters} style={{fontSize:'11px',color:'#2563EB',background:'none',border:'none',cursor:'pointer',fontFamily:'inherit',fontWeight:600}}>{tx('Clear all')}</button>
        )}
        <button type="button" className="filter-toggle" onClick={()=>setFiltersOpen(o=>!o)} aria-expanded={filtersOpen} style={{display:'none',alignItems:'center',gap:'4px',fontSize:'12px',fontWeight:600,color:'#111',background:'#F3F4F6',border:'none',borderRadius:'8px',padding:'6px 12px',cursor:'pointer',fontFamily:'inherit'}}>{filtersOpen ? tx('Hide') : tx('Show')}</button>
      </div>
      <div className={'filter-body' + (filtersOpen ? ' open' : '')} style={{display:'flex',flexDirection:'column',gap:'18px'}}>
      <div>
        <label style={filterLabel}>{tx('Sort by')}</label>
        <select value={filterSort} onChange={e=>setFilterSort(e.target.value)} style={filterSelect}>
          <option value="newest">{tx('Newest first')}</option>
          <option value="price_asc">{tx('Price: Low to High')}</option>
          <option value="price_desc">{tx('Price: High to Low')}</option>
        </select>
      </div>
      <div>
        <label style={filterLabel}>{tx('City')}</label>
        <select value={filterCity} onChange={e=>setFilterCity(e.target.value)} style={filterSelect}>
          <option value="">{tx('All cities')}</option>
          {CITIES.map(c=><option key={c} value={c}>{tx(c)}</option>)}
        </select>
      </div>
      {SUBCATS[activeCat] && (
        <div>
          <label style={filterLabel}>{tx('Type')}</label>
          <select value={filterSubcat} onChange={e=>setFilterSubcat(e.target.value)} style={filterSelect}>
            <option value="">{tx('All types')}</option>
            {SUBCATS[activeCat].map(s=><option key={s} value={s}>{tx(s)}</option>)}
          </select>
        </div>
      )}
      {activeCat==='Properties' && (<>
        <div><label style={filterLabel}>{tx('Purpose')}</label>
          <select value={filterPurpose} onChange={e=>setFilterPurpose(e.target.value)} style={filterSelect}>
            <option value="">{tx('Any')}</option>{HERO_PURPOSE.map(o=><option key={o} value={o}>{tx(o)}</option>)}
          </select></div>
        <div><label style={filterLabel}>{tx('Furnishing')}</label>
          <select value={filterFurnished} onChange={e=>setFilterFurnished(e.target.value)} style={filterSelect}>
            <option value="">{tx('Any')}</option><option value="Furnished">{tx('Furnished')}</option><option value="Unfurnished">{tx('Unfurnished')}</option>
          </select></div>
        <div><label style={filterLabel}>{tx('Bedrooms')}</label>
          <select value={filterBeds} onChange={e=>setFilterBeds(e.target.value)} style={filterSelect}>
            <option value="">{tx('Any')}</option>{['1','2','3','4','5'].map(o=><option key={o} value={o}>{o}+</option>)}
          </select></div>
        <div><label style={filterLabel}>{tx('Bathrooms')}</label>
          <select value={filterBaths} onChange={e=>setFilterBaths(e.target.value)} style={filterSelect}>
            <option value="">{tx('Any')}</option>{['1','2','3','4'].map(o=><option key={o} value={o}>{o}+</option>)}
          </select></div>
      </>)}
      {activeCat==='Vehicles' && (<>
        <div><label style={filterLabel}>{tx('Make')}</label>
          <select value={filterMake} onChange={e=>setFilterMake(e.target.value)} style={filterSelect}>
            <option value="">{tx('All makes')}</option>{HERO_MAKES.map(o=><option key={o} value={o}>{tx(o)}</option>)}
          </select></div>
        <div><label style={filterLabel}>{tx('Fuel')}</label>
          <select value={filterFuel} onChange={e=>setFilterFuel(e.target.value)} style={filterSelect}>
            <option value="">{tx('Any')}</option>{HERO_FUEL.map(o=><option key={o} value={o}>{tx(o)}</option>)}
          </select></div>
        <div><label style={filterLabel}>{tx('Transmission')}</label>
          <select value={filterTransmission} onChange={e=>setFilterTransmission(e.target.value)} style={filterSelect}>
            <option value="">{tx('Any')}</option>{HERO_TRANSMISSION.map(o=><option key={o} value={o}>{tx(o)}</option>)}
          </select></div>
        <div><label style={filterLabel}>{tx('Min year')}</label>
          <select value={filterMinYear} onChange={e=>setFilterMinYear(e.target.value)} style={filterSelect}>
            <option value="">{tx('Any')}</option>{HERO_YEARS.map(o=><option key={o} value={o}>{tx(o)}</option>)}
          </select></div>
      </>)}
      {(activeCat==='Machinery' || activeCat==='Classifieds') && (
        <div><label style={filterLabel}>{tx('Condition')}</label>
          <select value={filterCondition} onChange={e=>setFilterCondition(e.target.value)} style={filterSelect}>
            <option value="">{tx('Any')}</option>{HERO_CONDITION.map(o=><option key={o} value={o}>{tx(o)}</option>)}
          </select></div>
      )}
      {activeCat==='Machinery' && (
        <div><label style={filterLabel}>{tx('Min year')}</label>
          <select value={filterMinYear} onChange={e=>setFilterMinYear(e.target.value)} style={filterSelect}>
            <option value="">{tx('Any')}</option>{HERO_YEARS.map(o=><option key={o} value={o}>{tx(o)}</option>)}
          </select></div>
      )}
      {activeCat==='Jobs' && (<>
        <div><label style={filterLabel}>{tx('Field')}</label>
          <select value={filterField} onChange={e=>setFilterField(e.target.value)} style={filterSelect}>
            <option value="">{tx('All fields')}</option>{HERO_FIELDS.map(o=><option key={o} value={o}>{tx(o)}</option>)}
          </select></div>
        <div><label style={filterLabel}>{tx('Employment')}</label>
          <select value={filterEmployment} onChange={e=>setFilterEmployment(e.target.value)} style={filterSelect}>
            <option value="">{tx('Any')}</option>{HERO_EMPLOYMENT.map(o=><option key={o} value={o}>{tx(o)}</option>)}
          </select></div>
      </>)}
      <div>
        <label style={filterLabel}>{tx('Price (ETB)')}</label>
        <div style={{display:'flex',gap:'8px',alignItems:'center'}}>
          <input type="text" inputMode="numeric" placeholder={tx('Min')} value={filterMinPrice} onChange={e=>setFilterMinPrice(e.target.value.replace(/[^0-9]/g,''))} style={{...filterInput,width:'50%'}} />
          <span style={{color:'#9CA3AF',fontSize:'12px'}}>—</span>
          <input type="text" inputMode="numeric" placeholder={tx('Max')} value={filterMaxPrice} onChange={e=>setFilterMaxPrice(e.target.value.replace(/[^0-9]/g,''))} style={{...filterInput,width:'50%'}} />
        </div>
      </div>
      {hasActiveFilters && (
        <div style={{display:'flex',flexWrap:'wrap',gap:'6px'}}>
          {filterCity && <span style={{fontSize:'11px',background:'#EFF6FF',color:'#2563EB',padding:'3px 8px',borderRadius:'20px',fontWeight:500}}>{filterCity} ×</span>}
          {filterSubcat && <span style={{fontSize:'11px',background:'#EFF6FF',color:'#2563EB',padding:'3px 8px',borderRadius:'20px',fontWeight:500}}>{filterSubcat} ×</span>}
          {(filterMinPrice||filterMaxPrice) && <span style={{fontSize:'11px',background:'#EFF6FF',color:'#2563EB',padding:'3px 8px',borderRadius:'20px',fontWeight:500}}>ETB {filterMinPrice||'0'} – {filterMaxPrice||'∞'} ×</span>}
        </div>
      )}
      </div>
    </div>
  )


  const askAI = async (text: string) => {
    const t = (text || '').trim()
    if (!t || aiLoading) return
    setAiOpen(true)
    setAiMessages(prev => [...prev, { role: 'user', content: t }])
    setAiLoading(true)
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: t }) })
      const data = await res.json()
      setAiMessages(prev => [...prev, { role: 'assistant', content: data.reply || 'Sorry, I could not respond.' }])
    } catch {
      setAiMessages(prev => [...prev, { role: 'assistant', content: 'Something went wrong. Please try again.' }])
    }
    setAiLoading(false)
  }

  return (
    <main style={{minHeight:'100vh',background:'#F9FAFB',fontFamily:'-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif'}}>
      <style>{`
        @keyframes houseAdDrift{0%{transform:scale(1.04) translateX(0)}50%{transform:scale(1.08) translateX(-1.2%)}100%{transform:scale(1.04) translateX(0)}}
        @keyframes houseAdSheen{0%{transform:translateX(-120%) skewX(-18deg);opacity:0}12%{opacity:.5}30%{transform:translateX(220%) skewX(-18deg);opacity:0}100%{transform:translateX(220%) skewX(-18deg);opacity:0}}
        .house-ad-img{animation:houseAdDrift 14s ease-in-out infinite;will-change:transform}
        .house-ad-sheen::after{content:'';position:absolute;top:0;left:0;width:36%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,0.55),transparent);animation:houseAdSheen 7s ease-in-out infinite}
        .house-ad{transition:transform .25s ease,box-shadow .25s ease;height:280px}
        @media (max-width:768px){.house-ad{height:auto;aspect-ratio:2 / 1}}
        .house-ad:hover{transform:translateY(-2px);box-shadow:0 10px 28px rgba(0,0,0,0.18)}
        @media (prefers-reduced-motion: reduce){.house-ad-img{animation:none}.house-ad-sheen::after{animation:none;display:none}}
        nav::before{content:'';position:absolute;left:0;top:0;width:96px;height:100%;max-height:96px;background-position:top left;background-repeat:no-repeat;background-image:url("data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2096%2096%22%20width%3D%2296%22%20height%3D%2296%22%3E%3Cpath%20d%3D%22M0.0%200%20Q%2048.0%2048.0%2C%200%200.0%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M3.7%200%20Q%2048.0%2046.2%2C%200%203.7%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M7.4%200%20Q%2048.0%2044.3%2C%200%207.4%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M11.1%200%20Q%2048.0%2042.5%2C%200%2011.1%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M14.8%200%20Q%2048.0%2040.6%2C%200%2014.8%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M18.5%200%20Q%2048.0%2038.8%2C%200%2018.5%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M22.2%200%20Q%2048.0%2036.9%2C%200%2022.2%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M25.8%200%20Q%2048.0%2035.1%2C%200%2025.8%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M29.5%200%20Q%2048.0%2033.2%2C%200%2029.5%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M33.2%200%20Q%2048.0%2031.4%2C%200%2033.2%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M36.9%200%20Q%2048.0%2029.5%2C%200%2036.9%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M40.6%200%20Q%2048.0%2027.7%2C%200%2040.6%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M44.3%200%20Q%2048.0%2025.8%2C%200%2044.3%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M48.0%200%20Q%2048.0%2024.0%2C%200%2048.0%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M51.7%200%20Q%2048.0%2022.2%2C%200%2051.7%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M55.4%200%20Q%2048.0%2020.3%2C%200%2055.4%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M59.1%200%20Q%2048.0%2018.5%2C%200%2059.1%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M62.8%200%20Q%2048.0%2016.6%2C%200%2062.8%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M66.5%200%20Q%2048.0%2014.8%2C%200%2066.5%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M70.2%200%20Q%2048.0%2012.9%2C%200%2070.2%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M73.8%200%20Q%2048.0%2011.1%2C%200%2073.8%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M77.5%200%20Q%2048.0%209.2%2C%200%2077.5%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M81.2%200%20Q%2048.0%207.4%2C%200%2081.2%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M84.9%200%20Q%2048.0%205.5%2C%200%2084.9%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M88.6%200%20Q%2048.0%203.7%2C%200%2088.6%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M92.3%200%20Q%2048.0%201.8%2C%200%2092.3%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3C%2Fsvg%3E");background-size:cover;pointer-events:none;z-index:0}
        nav::after{content:'';position:absolute;right:0;top:0;width:96px;height:100%;max-height:96px;background-position:top left;background-repeat:no-repeat;background-image:url("data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2096%2096%22%20width%3D%2296%22%20height%3D%2296%22%3E%3Cpath%20d%3D%22M0.0%200%20Q%2048.0%2048.0%2C%200%200.0%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M3.7%200%20Q%2048.0%2046.2%2C%200%203.7%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M7.4%200%20Q%2048.0%2044.3%2C%200%207.4%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M11.1%200%20Q%2048.0%2042.5%2C%200%2011.1%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M14.8%200%20Q%2048.0%2040.6%2C%200%2014.8%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M18.5%200%20Q%2048.0%2038.8%2C%200%2018.5%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M22.2%200%20Q%2048.0%2036.9%2C%200%2022.2%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M25.8%200%20Q%2048.0%2035.1%2C%200%2025.8%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M29.5%200%20Q%2048.0%2033.2%2C%200%2029.5%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M33.2%200%20Q%2048.0%2031.4%2C%200%2033.2%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M36.9%200%20Q%2048.0%2029.5%2C%200%2036.9%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M40.6%200%20Q%2048.0%2027.7%2C%200%2040.6%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M44.3%200%20Q%2048.0%2025.8%2C%200%2044.3%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M48.0%200%20Q%2048.0%2024.0%2C%200%2048.0%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M51.7%200%20Q%2048.0%2022.2%2C%200%2051.7%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M55.4%200%20Q%2048.0%2020.3%2C%200%2055.4%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M59.1%200%20Q%2048.0%2018.5%2C%200%2059.1%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M62.8%200%20Q%2048.0%2016.6%2C%200%2062.8%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M66.5%200%20Q%2048.0%2014.8%2C%200%2066.5%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M70.2%200%20Q%2048.0%2012.9%2C%200%2070.2%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M73.8%200%20Q%2048.0%2011.1%2C%200%2073.8%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M77.5%200%20Q%2048.0%209.2%2C%200%2077.5%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M81.2%200%20Q%2048.0%207.4%2C%200%2081.2%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M84.9%200%20Q%2048.0%205.5%2C%200%2084.9%22%20stroke%3D%22%23904830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M88.6%200%20Q%2048.0%203.7%2C%200%2088.6%22%20stroke%3D%22%23307830%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M92.3%200%20Q%2048.0%201.8%2C%200%2092.3%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%220.7%22%20fill%3D%22none%22%20opacity%3D%220.55%22%2F%3E%3C%2Fsvg%3E");background-size:cover;transform:scaleX(-1);pointer-events:none;z-index:0}
        .nav-inner{position:relative;z-index:1}
        .nav-taglines{position:relative;padding-bottom:14px}
        .nav-taglines::after{content:'';position:absolute;left:0;right:0;bottom:0;height:12px;background-image:url("data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%2012%22%20width%3D%22360%22%20height%3D%2212%22%3E%3Cpath%20d%3D%22M0%203.6%20C%2090.0%200.6%2C%20216.0%207.2%2C%20360%202.4%22%20stroke%3D%22%23307830%22%20stroke-width%3D%221.6%22%20fill%3D%22none%22%20opacity%3D%220.9%22%20stroke-linecap%3D%22round%22%2F%3E%3Cpath%20d%3D%22M0%206.0%20C%2090.0%203.0%2C%20216.0%209.6%2C%20360%204.8%22%20stroke%3D%22%23D8C048%22%20stroke-width%3D%221.6%22%20fill%3D%22none%22%20opacity%3D%220.9%22%20stroke-linecap%3D%22round%22%2F%3E%3Cpath%20d%3D%22M0%208.4%20C%2090.0%205.4%2C%20216.0%2012.0%2C%20360%207.2%22%20stroke%3D%22%23904830%22%20stroke-width%3D%221.6%22%20fill%3D%22none%22%20opacity%3D%220.9%22%20stroke-linecap%3D%22round%22%2F%3E%3C%2Fsvg%3E");background-size:100% 12px;background-repeat:no-repeat;pointer-events:none}
        .popular-h{position:relative;padding-bottom:15px}
        .popular-h::after{content:'';position:absolute;left:0;right:0;bottom:0;height:12px;background-image:url("data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20300%2012%22%20width%3D%22300%22%20height%3D%2212%22%3E%3Cpath%20d%3D%22M0%203.4%20C%2075.0%200.7%2C%20180.0%206.7%2C%20300%202.2%22%20stroke%3D%22%231F8A3B%22%20stroke-width%3D%221.7%22%20fill%3D%22none%22%20opacity%3D%220.9%22%20stroke-linecap%3D%22round%22%2F%3E%3Cpath%20d%3D%22M0%206.0%20C%2075.0%203.4%2C%20180.0%209.4%2C%20300%204.8%22%20stroke%3D%22%23F2C500%22%20stroke-width%3D%221.7%22%20fill%3D%22none%22%20opacity%3D%220.9%22%20stroke-linecap%3D%22round%22%2F%3E%3Cpath%20d%3D%22M0%208.6%20C%2075.0%206.0%2C%20180.0%2012.0%2C%20300%207.4%22%20stroke%3D%22%23D22B1E%22%20stroke-width%3D%221.7%22%20fill%3D%22none%22%20opacity%3D%220.9%22%20stroke-linecap%3D%22round%22%2F%3E%3C%2Fsvg%3E");background-size:100% 12px;background-repeat:no-repeat;pointer-events:none}
        @keyframes adpulse { 0%,100%{opacity:1} 50%{opacity:.94} }
@keyframes featuredshimmer { 0%,100%{box-shadow:0 0 0 rgba(218,165,32,0)} 50%{box-shadow:0 4px 20px rgba(218,165,32,0.15)} }
        *{box-sizing:border-box;margin:0;padding:0}
        select:focus,input:focus{border-color:#2563EB!important}
        @media (max-width: 768px){.hero-tabs::-webkit-scrollbar{display:none}} .hero-tabs{scrollbar-width:thin}
        .cat-row::-webkit-scrollbar{display:none}
        @keyframes catmarquee { from{transform:translateX(0)} to{transform:translateX(-50%)} }
        .cat-track-anim{animation:catmarquee 40s linear infinite}
        .cat-row-off .cat-track-anim{animation-play-state:paused}
        .cat-row:hover .cat-track-anim{animation-play-state:paused}
        .nav-brand { display:block; width:320px; flex-shrink:0; text-decoration:none; }
        .nav-logo { position:relative; display:block; width:320px; height:76px; line-height:0; overflow:hidden; background:#f9fafb; }
        .nav-logo-img { position:absolute; display:block; width:140%; max-width:none; height:auto; left:49.3%; top:60%; transform:translate(-50%,-50%); }
        .nav-sub { display:none; }

        @media (max-width: 768px) {
          .nav-inner { padding: 0 0 10px !important; gap: 8px !important; height: auto !important; flex-wrap: wrap !important; }
          .nav-brand { width:100% !important; display:flex !important; justify-content:center !important; padding:6px 16px 0 !important; }
          .nav-logo { width:min(76vw, 300px) !important; height:auto !important; aspect-ratio:80 / 19; overflow:hidden !important; }
          .nav-actions { display: none !important; }
          .nav-taglines { display: block !important; width: 100%; margin: 0 0 4px; }
          .nav-sub { display: none !important; }
          .nav-mobilebtns { display: flex !important; width: 100%; gap: 8px; padding: 0 12px; }
          .nav-mobilebtns > * { flex: 1 1 0 !important; min-width: 0 !important; }
          .nav-mobilebtns button, .nav-mobilebtns a { width: 100% !important; height: 30px !important; font-size: 10px !important; font-weight: 700 !important; padding: 0 !important; white-space: nowrap !important; overflow: hidden !important; display: flex !important; align-items: center !important; justify-content: center !important; border-radius: 10px !important; }
          .hero-section { margin-top: 0 !important; }
          .nav-search, .nav-searchbtn, .nav-lang, .nav-ai-pill { display: none !important; }
          .hero-section { min-height: 0 !important; background: #f9fafb !important; }
          .hero-section img { top: 0 !important; bottom: auto !important; height: auto !important; aspect-ratio: 3/2 !important; }
          .hero-section > div:first-of-type { display: none !important; }
          .hero-tabs { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; background: transparent !important; }
          .hero-inner { padding: 12px 16px 4px !important; gap: 10px !important; flex-direction: column !important; align-items: stretch !important; }          .hero-inner > div:not(.hero-video) { max-width: 100% !important; width: 100% !important; flex: none !important; }          .hero-video { order: -1 !important; width: 100% !important; height: auto !important; aspect-ratio: 3/2 !important; flex: none !important; }
          .hero-panel { width: 100% !important; padding: 14px !important; margin-top: 0 !important; } .hero-mobilebtns { display: none !important; } .hero-panel { display: none !important; } .hero-panel.mob-open { display: block !important; } .hero-mobile-ai { display: flex !important; } .hero-mobilebtns button { white-space: nowrap !important; font-size: 15px !important; height: 52px !important; padding: 0 22px !important; gap: 7px !important; border-radius: 12px !important; flex: 1 1 0 !important; min-width: 0 !important; max-width: 200px !important; box-sizing: border-box !important; background: #2563EB !important; color: #fff !important; border-color: #2563EB !important; } .browse-box { display: none !important; }
          .hero-tabs { display: none !important; }
          .hero-title { display: none !important; }
          .popular-h { font-size: 22px !important; font-weight: 900 !important; color: #111 !important; }
          #results { padding-top: 2px !important; }
          .cats-wrap { display: block !important; position: relative; width: 100%; margin: 12px 0 14px; }
          .cats-wrap::after { display: none; }
          .cats-wrap::before { display: none; }
          .nav-cats { display: grid; grid-template-columns: 1fr 1fr 1fr; width: 100%; gap: 7px; padding: 0 10px 8px 10px; }
          .nav-cats::-webkit-scrollbar { height: 3px; }
          .nav-cats::-webkit-scrollbar-thumb { background: #D1D5DB; border-radius: 3px; }
          .nav-cats button { font-size: 13px !important; font-weight: 700 !important; padding: 9px 6px !important; white-space: nowrap; text-align: center; }
          .nav-cats::-webkit-scrollbar { display: none; }
          .hero-filtergrid { grid-template-columns: 1fr 1fr !important; gap: 8px !important; }
          .hero-filtergrid > div:nth-child(1), .hero-filtergrid > div:nth-child(2) { grid-column: 1 / -1 !important; }
          .hero-searchrow { grid-template-columns: 1fr !important; }
          .hero-searchrow > button { width: 100% !important; }
          #results { grid-template-columns: 1fr !important; padding: 16px 12px !important; gap: 16px !important; }
          .filter-panel { position: static !important; padding: 12px 14px !important; gap: 12px !important; }
          .filter-toggle { display: inline-flex !important; }
          .filter-dot { display: inline-block !important; }
          .filter-body { display: none !important; }
          .filter-body.open { display: flex !important; }
          .browse-grid { grid-template-columns: repeat(2, 1fr) !important; gap: 14px !important; }
          .feat-band { padding-left: 12px !important; padding-right: 12px !important; }
          .partner-banner { flex-direction: column !important; align-items: flex-start !important; padding: 22px 20px !important; gap: 16px !important; min-height: 0 !important; }
          .partner-banner > div:first-of-type { max-width: 100% !important; }
          .partner-cta { width: 100% !important; text-align: center !important; padding: 14px 20px !important; }
        }
        @media (max-width: 460px) {
          .browse-grid { grid-template-columns: 1fr 1fr !important; }
          .hero-section h1 { font-size: 26px !important; }
        }
      `}</style>

      <nav style={{position:'sticky',top:0,zIndex:100,background:'#F9FAFB',borderBottom:'1px solid #EBEBEB'}}>
        <div className="nav-inner" style={{maxWidth:'1280px',margin:'0 auto',padding:'0 20px',height:'88px',display:'flex',alignItems:'center',gap:'12px'}}>
          <a className="nav-brand" href={`/${locale}`} aria-label="Ethiofy home">
            <EthiofyBrandLogo />
            <span className="nav-sub">ETHIOPIA&apos;S No. 1 MARKETPLACE</span>
          </a>
          <div className="nav-taglines" style={{display:'none'}}><div style={{fontSize:'16px',fontWeight:800,color:'#111',textAlign:'center'}}>{tx('Ethiopia\'s No. 1 Marketplace')}</div><div style={{fontSize:'13px',color:'#4B5563',textAlign:'center',marginTop:'2px'}}>{tx('Buy. Sell. Rent/Lease. Hire/Work. Discover Ethiopia.')}</div></div>
          <button className="nav-ai-pill" onClick={() => { if (search.trim()) askAI(search); else setAiOpen(o => !o) }} style={{ display:'inline-flex', alignItems:'center', gap:'6px', height:'38px', padding:'0 12px', borderRadius:'8px', background:'#fff', border:'1px solid #E5E7EB', color:'#111', fontSize:'12px', fontWeight:600, cursor:'pointer', whiteSpace:'nowrap', fontFamily:'inherit', flexShrink:0 }}>
            <span style={{ fontSize:'15px', lineHeight:0 }}>✦</span> {tx('AI Assistant')}
          </button>
          <div className="nav-search" style={{flex:1,maxWidth:'640px',position:'relative'}}>
            <input value={search} onChange={e=>setSearch(e.target.value)}
              placeholder={t('nav.search')}
              style={{width:'100%',padding:'9px 14px 9px 38px',border:'1.5px solid #E5E7EB',borderRadius:'10px',fontSize:'13px',outline:'none',fontFamily:'inherit'}}/>
            <span style={{position:'absolute',left:'12px',top:'50%',transform:'translateY(-50%)',color:'#9CA3AF',fontSize:'14px'}}>⌕</span>
          
            {aiOpen && (
              <div style={{ position:'absolute', top:'calc(100% + 6px)', left:0, right:0, background:'#fff', border:'1px solid #C7C4F5', borderRadius:'12px', boxShadow:'0 10px 32px rgba(0,0,0,0.14)', zIndex:9999, display:'flex', flexDirection:'column', overflow:'hidden' }}>
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 14px', borderBottom:'1px solid #eee', background:'#F7F7FB' }}>
                  <span style={{ display:'inline-flex', alignItems:'center', gap:'7px', fontSize:'13px', fontWeight:600, color:'#111' }}><span style={{ color:'#4F46E5', fontSize:'15px' }}>✦</span> Ethiofy AI</span>
                  <span onClick={() => setAiOpen(false)} style={{ cursor:'pointer', color:'#999', fontSize:'18px', lineHeight:1 }}>×</span>
                </div>
                <div style={{ overflowY:'auto', padding:'14px', display:'flex', flexDirection:'column', gap:'10px', minHeight:'90px', maxHeight:'360px' }}>
                  {aiMessages.length === 0 && (<div style={{ textAlign:'center', color:'#9CA3AF', fontSize:'13px', padding:'20px 0' }}>{tx('Type in the search box, then tap AI Assistant…')}</div>)}
                  {aiMessages.map((m, i) => (
                    <div key={i} style={{ display:'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
                      {m.role === 'user'
                        ? <div style={{ maxWidth:'82%', padding:'9px 13px', borderRadius:'16px 16px 4px 16px', background:'#2563EB', color:'#fff', fontSize:'13px', lineHeight:1.5 }}>{m.content}</div>
                        : <div style={{ maxWidth:'90%', padding:'10px 13px', borderRadius:'16px 16px 16px 4px', background:'#F0F2F5', color:'#111', fontSize:'13px', lineHeight:1.55 }} dangerouslySetInnerHTML={{ __html: renderAiMarkdown(m.content) }} />}
                    </div>
                  ))}
                  {aiLoading && (<div style={{ display:'flex', justifyContent:'flex-start' }}><div style={{ padding:'10px 14px', borderRadius:'16px 16px 16px 4px', background:'#F0F2F5', color:'#999', fontSize:'13px' }}>typing…</div></div>)}
                </div>
                <div style={{ display:'flex', gap:'8px', padding:'12px 14px', borderTop:'1px solid #eee', background:'#F7F7FB' }}>
                  <input value={aiInput} onChange={e => setAiInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { askAI(aiInput); setAiInput('') } }} placeholder={tx('Ask a follow-up…')} style={{ flex:1, height:'38px', border:'1.5px solid #e5e7eb', borderRadius:'20px', padding:'0 14px', fontSize:'13px', outline:'none', fontFamily:'inherit' }} />
                  <button onClick={() => { askAI(aiInput); setAiInput('') }} disabled={aiLoading} style={{ width:'38px', height:'38px', borderRadius:'50%', background:'#4F46E5', border:'none', color:'#fff', cursor:'pointer', fontSize:'16px', flexShrink:0 }}>↑</button>
                </div>
              </div>
            )}
            </div>
          <div className="nav-actions" style={{marginLeft:'auto',display:'flex',alignItems:'center',gap:'10px',flexShrink:0}}>
            <AuthButton/>
            <a href={`/${locale}/post`} style={{fontSize:'13px',fontWeight:600,padding:'9px 18px',background:'#fff',color:'#111',borderRadius:'8px',textDecoration:'none',border:'1px solid #E5E7EB',whiteSpace:'nowrap'}}>
              {t('nav.post')}
            </a>
            <span className="nav-lang"><LanguageSwitcher/></span>
          </div>
        </div>
      </nav>

      <section className="hero-section" style={{position:'relative',width:'100%',minHeight:'340px',background:'#f9fafb',overflow:'hidden'}}>
        <div style={{position:'absolute',inset:0,background:'none'}}/>
        <div className="hero-inner" style={{position:'relative',maxWidth:'1180px',margin:'0 auto',width:'100%',padding:'56px 20px',display:'flex',alignItems:'center',justifyContent:'space-between',gap:'48px'}}>
        <div style={{maxWidth:'480px',flex:'0 0 auto',display:'flex',flexDirection:'column',alignItems:'flex-start'}}>
          <div className="cats-wrap" style={{display:'none'}}><div className="nav-cats">{TABS.filter(tab=>tab.name!=='All').map(tab=>{const on=activeCat===tab.name;return (<button key={tab.key} onClick={()=>setActiveCat(on?'All':tab.name)} style={{fontSize:'14px',fontWeight:700,color:on?'#fff':'#6B7280',background:on?'#17532A':'transparent',padding:'7px 11px',border:'none',borderRadius:'999px',whiteSpace:'nowrap',flexShrink:0,fontFamily:'inherit',cursor:'pointer'}}>{t('cats.' + tab.key)}</button>)})}</div></div><div className="nav-mobilebtns" style={{display:'none'}}><AuthButton/><button onClick={()=>{setMobileFilters(o=>!o); if(aiOpen)setAiOpen(false)}} style={{flex:1,height:'44px',borderRadius:'10px',border:'1px solid #E5E7EB',background:'#fff',color:'#111',fontSize:'12px',fontWeight:700,cursor:'pointer',fontFamily:'inherit'}}>{tx('Search')}</button><button onClick={()=>{setAiOpen(o=>!o); if(mobileFilters)setMobileFilters(false)}} style={{flex:1,height:'44px',borderRadius:'10px',border:'1px solid #E5E7EB',background:'#fff',color:'#111',fontSize:'12px',fontWeight:700,cursor:'pointer',fontFamily:'inherit'}}>{tx('AI Assistant')}</button><a href={`/${locale}/post`} style={{flex:1,height:'44px',display:'flex',alignItems:'center',justifyContent:'center',border:'1px solid #E5E7EB',background:'#fff',color:'#111',borderRadius:'10px',fontSize:'12px',fontWeight:700,textDecoration:'none'}}>{t('nav.post')}</a></div><div className="hero-title" style={{textAlign:'left',marginBottom:'22px'}}>
            <h1 style={{fontSize:'35px',fontWeight:900,color:'#000',letterSpacing:'-0.5px',margin:0,lineHeight:1.1,whiteSpace:locale==='en'?'nowrap':'normal'}}>{tx('Ethiopia\'s No. 1 Marketplace')}</h1>
            <p style={{fontSize:'20px',color:'#000',marginTop:'8px'}}>{tx('Buy. Sell. Rent/Lease. Hire/Work. Discover Ethiopia.')}</p>
          </div>
          <div className="hero-tabs" style={{display:'flex',gap:'3px',background:'transparent',padding:'4px',borderRadius:'12px',marginBottom:'14px',flexWrap:'nowrap',justifyContent:'flex-start',maxWidth:'100%',overflowX:'auto',WebkitOverflowScrolling:'touch',scrollbarWidth:'thin',msOverflowStyle:'none'}}>
            {TABS.map(tab=>{
              const on = activeCat===tab.name
              return (
                <button key={tab.key} onClick={()=>setActiveCat(tab.name)} className="hero-tab"
                  style={{fontSize:'12px',fontWeight:on?700:600,color:on?'#111':'#555',background:on?'#fff':'transparent',
                    padding:'8px 11px',borderRadius:'9px',border:'none',cursor:'pointer',fontFamily:'inherit',whiteSpace:'nowrap',flexShrink:0,transition:'all .15s'}}>
                  {t('cats.' + tab.key)}
                </button>
              )
            })}
          </div>
          <div className="hero-mobilebtns" style={{display:'none',gap:'10px',marginBottom:'12px'}}> <button onClick={()=>{setAiOpen(o=>!o); if(mobileFilters)setMobileFilters(false)}} style={{flex:1,height:'46px',borderRadius:'12px',border:'1.5px solid #2563EB',background:aiOpen?'#2563EB':'#fff',color:aiOpen?'#fff':'#2563EB',fontSize:'14px',fontWeight:700,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',justifyContent:'center',gap:'6px'}}>✦ AI Assistant</button> <button onClick={()=>{setMobileFilters(o=>!o); if(aiOpen)setAiOpen(false)}} style={{flex:1,height:'46px',borderRadius:'12px',border:'1.5px solid #2563EB',background:mobileFilters?'#2563EB':'#fff',color:mobileFilters?'#fff':'#2563EB',fontSize:'14px',fontWeight:700,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',justifyContent:'center',gap:'6px'}}>⌕ Search</button> </div> {aiOpen && ( <div className="hero-mobile-ai" style={{display:'none',flexDirection:'column',background:'#fff',borderRadius:'16px',padding:'14px',marginBottom:'12px',boxShadow:'0 12px 40px rgba(0,0,0,0.2)'}}> <div style={{display:'flex',flexDirection:'column',gap:'10px',maxHeight:'260px',overflowY:'auto',marginBottom:'10px'}}> {aiMessages.length === 0 && (<div style={{textAlign:'center',color:'#9CA3AF',fontSize:'13px',padding:'16px 0'}}>{tx('Ask me anything about Ethiofy…')}</div>)} {aiMessages.map((m,i)=>( <div key={i} style={{display:'flex',justifyContent:m.role==='user'?'flex-end':'flex-start'}}> <div style={{maxWidth:'80%',padding:'10px 14px',borderRadius:m.role==='user'?'16px 16px 4px 16px':'16px 16px 16px 4px',background:m.role==='user'?'#2563EB':'#F0F2F5',color:m.role==='user'?'#fff':'#111',fontSize:'13px'}}>{m.content}</div> </div> ))} {aiLoading && (<div style={{display:'flex',justifyContent:'flex-start'}}><div style={{padding:'10px 14px',borderRadius:'16px 16px 16px 4px',background:'#F0F2F5',color:'#999',fontSize:'13px'}}>typing…</div></div>)} </div> <div style={{display:'flex',gap:'8px'}}> <input value={aiInput} onChange={e=>setAiInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){askAI(aiInput);setAiInput('')}}} placeholder={tx('Ask a question…')} style={{flex:1,height:'42px',border:'1.5px solid #e5e7eb',borderRadius:'21px',padding:'0 16px',fontSize:'14px',outline:'none',fontFamily:'inherit'}}/> <button onClick={()=>{askAI(aiInput);setAiInput('')}} disabled={aiLoading} style={{width:'42px',height:'42px',borderRadius:'50%',background:'#4F46E5',border:'none',color:'#fff',cursor:'pointer',fontSize:'16px',flexShrink:0}}>↑</button> </div> </div> )} <div className={`hero-panel ${mobileFilters?'mob-open':''}`} style={{width:'560px',maxWidth:'100%',background:'#fff',borderRadius:'16px',padding:'16px',boxShadow:'0 12px 40px rgba(0,0,0,0.25)'}}>
            <div className="hero-filtergrid" style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'10px',marginBottom:'10px'}}>
              <div style={{gridColumn:'span 3'}}><label style={heroLbl}>{tx('Sort by')}</label>
                <select value={filterSort} onChange={e=>setFilterSort(e.target.value)} style={heroField}>
                  <option value="newest">{tx('Newest first')}</option>
                  <option value="price_asc">{tx('Price: Low to High')}</option>
                  <option value="price_desc">{tx('Price: High to Low')}</option>
                </select></div>
              {activeCat==='All' && <>
                <div><label style={heroLbl}>{tx('Category')}</label>
                  <select value={filterSubcat} onChange={e=>setFilterSubcat(e.target.value)} style={heroField}>
                    <option value="">{tx('All categories')}</option>{['Properties','Vehicles','Machinery','Classifieds','Jobs'].map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Min price')}</label>
                  <input inputMode="numeric" placeholder="ETB" value={filterMinPrice} onChange={e=>setFilterMinPrice(e.target.value.replace(/[^0-9]/g,''))} style={heroField}/></div>
                <div><label style={heroLbl}>{tx('Max price')}</label>
                  <input inputMode="numeric" placeholder="ETB" value={filterMaxPrice} onChange={e=>setFilterMaxPrice(e.target.value.replace(/[^0-9]/g,''))} style={heroField}/></div>
              </>}
              {activeCat==='Properties' && <>
                <div><label style={heroLbl}>{tx('Purpose')}</label>
                  <select value={filterPurpose} onChange={e=>setFilterPurpose(e.target.value)} style={heroField}>
                    <option value="">{tx('Any')}</option>{HERO_PURPOSE.map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Type')}</label>
                  <select value={filterSubcat} onChange={e=>setFilterSubcat(e.target.value)} style={heroField}>
                    <option value="">{tx('All types')}</option>{(SUBCATS['Properties']||[]).map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Furnishing')}</label>
                  <select value={filterFurnished} onChange={e=>setFilterFurnished(e.target.value)} style={heroField}>
                    <option value="">{tx('Any')}</option><option value="Furnished">{tx('Furnished')}</option><option value="Unfurnished">{tx('Unfurnished')}</option>
                  </select></div>
                <div><label style={heroLbl}>{tx('Bedrooms')}</label>
                  <select value={filterBeds} onChange={e=>setFilterBeds(e.target.value)} style={heroField}>
                    <option value="">{tx('Any')}</option>{['1','2','3','4','5'].map(o=><option key={o} value={o}>{o}+</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Bathrooms')}</label>
                  <select value={filterBaths} onChange={e=>setFilterBaths(e.target.value)} style={heroField}>
                    <option value="">{tx('Any')}</option>{['1','2','3','4'].map(o=><option key={o} value={o}>{o}+</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Min price')}</label>
                  <input inputMode="numeric" placeholder="ETB" value={filterMinPrice} onChange={e=>setFilterMinPrice(e.target.value.replace(/[^0-9]/g,''))} style={heroField}/></div>
                <div style={{gridColumn:'span 3'}}><label style={heroLbl}>{tx('Max price')}</label>
                  <input inputMode="numeric" placeholder="ETB" value={filterMaxPrice} onChange={e=>setFilterMaxPrice(e.target.value.replace(/[^0-9]/g,''))} style={heroField}/></div>
              </>}
              {activeCat==='Vehicles' && <>
                <div><label style={heroLbl}>{tx('Type')}</label>
                  <select value={filterSubcat} onChange={e=>setFilterSubcat(e.target.value)} style={heroField}>
                    <option value="">{tx('All types')}</option>{(SUBCATS['Vehicles']||[]).map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Make')}</label>
                  <select value={filterMake} onChange={e=>setFilterMake(e.target.value)} style={heroField}>
                    <option value="">{tx('All makes')}</option>{HERO_MAKES.map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Fuel')}</label>
                  <select value={filterFuel} onChange={e=>setFilterFuel(e.target.value)} style={heroField}>
                    <option value="">{tx('Any')}</option>{HERO_FUEL.map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Transmission')}</label>
                  <select value={filterTransmission} onChange={e=>setFilterTransmission(e.target.value)} style={heroField}>
                    <option value="">{tx('Any')}</option>{HERO_TRANSMISSION.map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Min year')}</label>
                  <select value={filterMinYear} onChange={e=>setFilterMinYear(e.target.value)} style={heroField}>
                    <option value="">{tx('Any')}</option>{HERO_YEARS.map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Min price')}</label>
                  <input inputMode="numeric" placeholder="ETB" value={filterMinPrice} onChange={e=>setFilterMinPrice(e.target.value.replace(/[^0-9]/g,''))} style={heroField}/></div>
                <div style={{gridColumn:'span 3'}}><label style={heroLbl}>{tx('Max price')}</label>
                  <input inputMode="numeric" placeholder="ETB" value={filterMaxPrice} onChange={e=>setFilterMaxPrice(e.target.value.replace(/[^0-9]/g,''))} style={heroField}/></div>
              </>}
              {activeCat==='Machinery' && <>
                <div><label style={heroLbl}>{tx('Type')}</label>
                  <select value={filterSubcat} onChange={e=>setFilterSubcat(e.target.value)} style={heroField}>
                    <option value="">{tx('All types')}</option>{(SUBCATS['Machinery']||[]).map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Condition')}</label>
                  <select value={filterCondition} onChange={e=>setFilterCondition(e.target.value)} style={heroField}>
                    <option value="">{tx('Any')}</option>{HERO_CONDITION.map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Min year')}</label>
                  <select value={filterMinYear} onChange={e=>setFilterMinYear(e.target.value)} style={heroField}>
                    <option value="">{tx('Any')}</option>{HERO_YEARS.map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Min price')}</label>
                  <input inputMode="numeric" placeholder="ETB" value={filterMinPrice} onChange={e=>setFilterMinPrice(e.target.value.replace(/[^0-9]/g,''))} style={heroField}/></div>
                <div style={{gridColumn:'span 2'}}><label style={heroLbl}>{tx('Max price')}</label>
                  <input inputMode="numeric" placeholder="ETB" value={filterMaxPrice} onChange={e=>setFilterMaxPrice(e.target.value.replace(/[^0-9]/g,''))} style={heroField}/></div>
              </>}
              {activeCat==='Classifieds' && <>
                <div><label style={heroLbl}>{tx('Type')}</label>
                  <select value={filterSubcat} onChange={e=>setFilterSubcat(e.target.value)} style={heroField}>
                    <option value="">{tx('All types')}</option>{(SUBCATS['Classifieds']||[]).map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Condition')}</label>
                  <select value={filterCondition} onChange={e=>setFilterCondition(e.target.value)} style={heroField}>
                    <option value="">{tx('Any')}</option>{HERO_CONDITION.map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Min price')}</label>
                  <input inputMode="numeric" placeholder="ETB" value={filterMinPrice} onChange={e=>setFilterMinPrice(e.target.value.replace(/[^0-9]/g,''))} style={heroField}/></div>
                <div style={{gridColumn:'span 3'}}><label style={heroLbl}>{tx('Max price')}</label>
                  <input inputMode="numeric" placeholder="ETB" value={filterMaxPrice} onChange={e=>setFilterMaxPrice(e.target.value.replace(/[^0-9]/g,''))} style={heroField}/></div>
              </>}
              {activeCat==='Jobs' && <>
                <div><label style={heroLbl}>{tx('Field')}</label>
                  <select value={filterField} onChange={e=>setFilterField(e.target.value)} style={heroField}>
                    <option value="">{tx('All fields')}</option>{HERO_FIELDS.map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Employment')}</label>
                  <select value={filterEmployment} onChange={e=>setFilterEmployment(e.target.value)} style={heroField}>
                    <option value="">{tx('Any')}</option>{HERO_EMPLOYMENT.map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
                <div><label style={heroLbl}>{tx('Min salary')}</label>
                  <input inputMode="numeric" placeholder="ETB" value={filterMinPrice} onChange={e=>setFilterMinPrice(e.target.value.replace(/[^0-9]/g,''))} style={heroField}/></div>
              </>}
              {activeCat==='Discover' && <>
                <div style={{gridColumn:'span 3'}}><label style={heroLbl}>{tx('Type')}</label>
                  <select value={filterSubcat} onChange={e=>setFilterSubcat(e.target.value)} style={heroField}>
                    <option value="">{tx('All experiences')}</option>{(SUBCATS['Discover']||[]).map(o=><option key={o} value={o}>{tx(o)}</option>)}
                  </select></div>
              </>}
            </div>
            <div className="hero-searchrow" style={{display:'grid',gridTemplateColumns:'1fr 1.4fr auto',gap:'10px',alignItems:'end'}}>
              <div><label style={heroLbl}>{tx('City')}</label>
                <select value={filterCity} onChange={e=>setFilterCity(e.target.value)} style={heroField}>
                  <option value="">{tx('All cities')}</option>{CITIES.map(c=><option key={c} value={c}>{tx(c)}</option>)}
                </select></div>
              <div><label style={heroLbl}>{tx('Keyword')}</label>
                <input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t('nav.search')} style={heroField}/></div>
              <button onClick={()=>{const el=document.getElementById('results');if(el)el.scrollIntoView({behavior:'smooth'})}}
                style={{height:'30px',background:'#fff',color:'#111',border:'1px solid #E5E7EB',borderRadius:'8px',padding:'0 14px',fontSize:'13px',fontWeight:700,cursor:'pointer',fontFamily:'inherit',whiteSpace:'nowrap'}}>
                ⌕ {t('nav.searchBtn')}
              </button>
            </div>
          </div>
        </div>
        <div className="hero-video" style={{flex:'0 0 auto',width:'640px',height:'360px',borderRadius:'12px',overflow:'hidden',position:'relative',background:'#000'}}>
          <video ref={adRef} src="/Ethiofy final ad.mp4" autoPlay muted={adMuted} loop playsInline onPlay={()=>setAdPaused(false)} onPause={()=>{const v=adRef.current; if(v && v.muted){ v.play().then(()=>setAdPaused(false)).catch(()=>setAdPaused(true)) } else { setAdPaused(true) }}} style={{width:'100%',height:'100%',objectFit:'cover',display:'block'}} />{adPaused && <button onClick={()=>{adRef.current?.play()}} aria-label="Play ad" style={{position:'absolute',top:'50%',left:'50%',transform:'translate(-50%,-50%)',width:'64px',height:'64px',borderRadius:'50%',border:'none',background:'rgba(0,0,0,0.6)',color:'#fff',fontSize:'26px',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}>{'\u25B6'}</button>}<button onClick={()=>setAdMuted(m=>!m)} aria-label={adMuted?'Unmute ad':'Mute ad'} style={{position:'absolute',bottom:'12px',right:'12px',width:'38px',height:'38px',borderRadius:'50%',border:'none',background:'rgba(0,0,0,0.55)',color:'#fff',fontSize:'17px',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}>{adMuted?'\u{1F507}':'\u{1F50A}'}</button>
        </div>
        </div>
      </section>

      <div id="results" style={{maxWidth:'1280px',margin:'0 auto',padding:'24px 20px',display:'grid',gridTemplateColumns: activeCat==='All' ? '1fr' : '200px 1fr',gap:'24px',alignItems:'start',scrollMarginTop:'70px'}}>
        {activeCat !== 'All' && FilterPanel() /* called directly so the boxes keep focus while typing */}
        <div style={{minWidth:0}}>
          {activeCat==='All' && (
            <div className="browse-box" style={{background:'#fff',borderRadius:'14px',border:'1px solid #F3F4F6',padding:'20px 24px',marginBottom:'24px'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'16px'}}>
                <h2 style={{fontSize:'15px',fontWeight:700,color:'#111'}}>{t('home.browse')}</h2>
                <span style={{fontSize:'12px',color:'#6B7280',cursor:'pointer'}}>{t('home.seeAll')}</span>
              </div>
              <div className="browse-grid" style={{display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:'16px'}}>
                {POPULAR.map(cat=>(
                  <div key={cat.key} onClick={()=>setActiveCat(cat.name)} style={{cursor:'pointer'}}>
                    <div style={{fontSize:'12px',fontWeight:700,color:'#111',marginBottom:'6px'}}>
                      {t('cats.' + cat.key)}
                    </div>
                    {cat.items.map(item=>(
                      <div key={item} style={{fontSize:'11px',color:'#6B7280',marginBottom:'4px'}}>{tx(item)}</div>
                    ))}
                    <div style={{fontSize:'11px',color:'#2563EB',fontWeight:600,marginTop:'8px'}}>
                      {t('home.viewAll')} →
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {activeCat !== 'All' && (
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'14px'}}>
              <div>
                <h2 style={{fontSize:'15px',fontWeight:700,color:'#111',margin:0,display:'inline'}}>{(TABS.find(x=>x.name===activeCat) as any)?.label || activeCat}</h2>
                <span style={{fontSize:'12px',color:'#9CA3AF',marginLeft:'8px'}}>{filtered.length} {t('home.available')}</span>
              </div>
              <button onClick={()=>setActiveCat('All')} style={{fontSize:'12px',color:'#6B7280',background:'none',border:'none',cursor:'pointer',fontFamily:'inherit'}}>← {tx('Back')}</button>
            </div>
          )}
          {loading ? (
            <div style={{textAlign:'center',padding:'60px',color:'#9CA3AF',background:'#fff',borderRadius:'12px'}}>{t('home.loading')}</div>
          ) : filtered.length===0 ? (
            <div style={{textAlign:'center',padding:'60px',color:'#9CA3AF',background:'#fff',borderRadius:'12px'}}>{(search.trim() || hasActiveFilters) ? tx('No ads match your search. Try fewer words or clear the filters.') : t('home.none')}</div>
          ) : activeCat==='All' ? (
            POPULAR.map(cat=>{
              const items=filtered.filter(l=>(l.category||'').trim().toLowerCase()===cat.name.trim().toLowerCase())
              const banner=AD_BANNERS[cat.key]?.(locale)
              return (
                <div key={cat.key}>
                  {(
                    <div style={{marginBottom:'24px'}}>
                      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'12px'}}>
                        <h2 className="popular-h" style={{fontSize:'15px',fontWeight:700,color:'#111',margin:0}}>
                          {tx('Popular in {x}',{x:t('cats.' + cat.key)})}
                        </h2>
                        <span onClick={()=>setActiveCat(cat.name)} style={{fontSize:'12px',color:'#6B7280',cursor:'pointer'}}>{t('home.seeAll')}</span>
                      </div>
                      <div className="cat-row" style={{overflowX:'auto',maxWidth:'100%',scrollbarWidth:'none',msOverflowStyle:'none'}}>
                        {(()=>{const row=items.slice(0,10); const animate=row.length>3; const loop=animate?[...row,...row]:row; return (
                          <div className={animate?'cat-track cat-track-anim':'cat-track'} style={{display:'flex',gap:'12px',width:'max-content'}}>
                            {loop.map((l,i)=><div key={l.id+'-'+i} style={{width:'240px',flexShrink:0}}><Card l={l}/></div>)}
                          </div>
                        )})()}
                      </div>
                    </div>
                  )}
                  {items.length===0 && <div style={{fontSize:'13px',color:'#9CA3AF',margin:'-14px 0 22px'}}>{tx('No listings yet — be the first to post.')}</div>}
                  {banner}
                </div>
              )
            })
          ) : activeCat==='Discover' ? (
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))',gap:'12px'}}>
              {filtered.map(l=><DiscoverCard key={l.id} l={l} locale={locale}/>)}
            </div>
          ) : (
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))',gap:'12px'}}>
              {filtered.map(l=><Card key={l.id} l={l}/>)}
            </div>
          )}
        </div>
      </div>
      <div className="feat-band" style={{maxWidth:'1280px',margin:'0 auto',padding:'0 20px 8px',display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))',gap:'14px',alignItems:'start'}}>
          {featuredListings.length > 0 && (
            <div>
              <div style={{fontSize:'8px',color:'#9CA3AF',letterSpacing:'2px',textTransform:'uppercase',marginBottom:'8px',fontWeight:600}}>{tx('Featured listings')}</div>
              {featuredListings.slice(0,2).map(l=><FeaturedCard key={l.id} l={l} locale={locale}/>)}
            </div>
          )}
          <BoostCTA locale={locale}/>
      </div>

      <footer style={{background:'#fff',borderTop:'1px solid #EBEBEB',padding:'32px 20px 24px',marginTop:'16px'}}>
        <div style={{maxWidth:'1280px',margin:'0 auto'}}>
          <div style={{fontSize:'15px',fontWeight:900,color:'#111',letterSpacing:'2px',marginBottom:'4px'}}>ETHIOFY</div>
          <div style={{fontSize:'11px',color:'#9CA3AF',letterSpacing:'1.5px',marginBottom:'24px'}}>ETHIOPIA'S #1 MARKETPLACE · የኢትዮጵያ ቁጥር 1 ገበያ</div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))',gap:'24px',marginBottom:'28px'}}>
            {[
              {title:t('footer.company'), links:['About Us','Careers','Advertise with Us','Legal Hub','Privacy Policy']},
              {title:t('footer.ethiopia'),links:['Addis Ababa','Hawassa','Bahir Dar','Dire Dawa']},
              {title:t('footer.support'), links:['Help Center','Contact Us','Safety Tips','Report Listing']},
              {title:t('footer.follow'),  links:['Facebook','Telegram','Instagram','TikTok']},
              {title:tx('Languages'),         links:['English','አማርኛ']},
            ].map(col=>(
              <div key={col.title}>
                <div style={{fontSize:'10px',fontWeight:700,textTransform:'uppercase',letterSpacing:'1.5px',color:'#9CA3AF',marginBottom:'10px'}}>{col.title}</div>
                {col.links.map(l=>{
                  const linkStyle={display:'block',fontSize:'13px',color:'#6B7280',marginBottom:'7px',cursor:'pointer',textDecoration:'none'} as const
                  const pagePath=({'About Us':'about','Careers':'careers','Advertise with Us':'advertise','Legal Hub':'legal','Privacy Policy':'privacy','Help Center':'help','Contact Us':'contact','Safety Tips':'safety','Report Listing':'contact'} as Record<string,string>)[l]
                  const langCode=({'English':'en','አማርኛ':'am'} as Record<string,string>)[l]
                  if(pagePath) return <a key={l} href={`/${locale}/${pagePath}`} style={linkStyle}>{langCode ? l : tx(l)}</a>
                  if(langCode) return <a key={l} href={`/${langCode}`} style={linkStyle}>{langCode ? l : tx(l)}</a>
                  if(CITIES.includes(l)) return <a key={l} href="#results" onClick={()=>setFilterCity(l)} style={linkStyle}>{langCode ? l : tx(l)}</a>
                  return <div key={l} style={{fontSize:'13px',color:'#6B7280',marginBottom:'7px',cursor:'pointer'}}>{l}</div>
                })}
              </div>
            ))}
          </div>
          <div style={{borderTop:'1px solid #EBEBEB',paddingTop:'16px',display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:'8px'}}>
            <span style={{color:'#9CA3AF',fontSize:'12px'}}>© 2026 Ethiofy</span>
            <div style={{display:'flex',gap:'8px'}}>
              <button style={{background:'#111',color:'white',fontSize:'11px',fontWeight:700,padding:'5px 14px',borderRadius:'7px',cursor:'pointer',border:'none',fontFamily:'inherit'}}>App Store</button>
              <button style={{background:'#374151',color:'white',fontSize:'11px',fontWeight:700,padding:'5px 14px',borderRadius:'7px',cursor:'pointer',border:'none',fontFamily:'inherit'}}>Google Play</button>
            </div>
          </div>
        </div>
      </footer>
    </main>
  )
}
