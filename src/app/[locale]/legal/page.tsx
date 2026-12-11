'use client'
import { useParams } from 'next/navigation'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import AuthButton from '@/components/AuthButton'
import BackHomeBar from '@/components/BackHomeBar'

export default function LegalPage() {
  const params = useParams()
  const locale = params.locale as string

  const sections = [
      { title: "Terms of Use", content: "Our Terms of Use govern your access to and use of the Ethiofy platform. By using Ethiofy you agree to these terms." },
      { title: "Privacy", content: "We respect your privacy and handle your personal information responsibly. We collect only what's needed to operate the marketplace and never sell your personal data." },
      { title: "Acceptable Use", content: "Listings must be lawful, accurate, and appropriate. Prohibited items, misleading content, and fraudulent activity are not permitted and may result in removal." },
      { title: "Intellectual Property", content: "Ethiofy's name, logo, and platform are protected. Content you post remains yours, but you grant Ethiofy the right to display it on the platform." },
      { title: "Questions", content: "For any legal inquiry, please reach out through our contact page." }
    ]

  return (
    <main style={{minHeight:'100vh',background:'#F9FAFB',fontFamily:'-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif'}}>
      <style>{'*{box-sizing:border-box;margin:0;padding:0}'}</style>
      <nav style={{position:'sticky',top:0,zIndex:100,background:'#fff',borderBottom:'1px solid #EBEBEB'}}>
        <div className="gb-navbar" style={{maxWidth:'1280px',margin:'0 auto',padding:'0 20px',height:'56px',display:'flex',alignItems:'center',gap:'12px'}}>
          <a href={`/${locale}`} style={{textDecoration:'none',flexShrink:0}}>
            <div style={{fontSize:'15px',fontWeight:900,color:'#111',letterSpacing:'2px'}}>ETHIOFY</div>
            <div style={{fontSize:'8px',color:'#9CA3AF',letterSpacing:'1.5px',marginTop:'1px'}}>ETHIOPIA&apos;S #1 MARKETPLACE</div>
          </a>
          <div style={{marginLeft:'auto',display:'flex',alignItems:'center',gap:'10px'}}>
            <AuthButton/>
            <a href={`/${locale}/post`} style={{fontSize:'13px',fontWeight:600,padding:'9px 18px',background:'#111',color:'white',borderRadius:'8px',textDecoration:'none',whiteSpace:'nowrap'}}>+ Post Ad</a>
            <LanguageSwitcher/>
          </div>
        </div>
      </nav>
      <BackHomeBar maxWidth={800}/>
      <div style={{maxWidth:'800px',margin:'0 auto',padding:'48px 20px 80px'}}>
        <div style={{marginBottom:'40px'}}>
          <h1 style={{fontSize:'28px',fontWeight:900,color:'#111',marginBottom:'8px'}}>Legal Hub</h1>
          <div style={{fontSize:'14px',color:'#6B7280',lineHeight:1.7}}>Terms, privacy, and policies governing your use of Ethiofy.</div>
        </div>
        <div style={{display:'flex',flexDirection:'column',gap:'0'}}>
          {sections.map((s, i) => (
            <div key={i} style={{padding:'24px 0',borderBottom:'1px solid #F3F4F6'}}>
              <h2 style={{fontSize:'15px',fontWeight:700,color:'#111',marginBottom:'10px'}}>{s.title}</h2>
              <p style={{fontSize:'14px',color:'#374151',lineHeight:1.8,whiteSpace:'pre-line'}}>{s.content}</p>
              {s.title==='Privacy' && <a href={`/${locale}/privacy`} style={{display:'inline-block',marginTop:'8px',fontSize:'14px',color:'#2563EB',fontWeight:600,textDecoration:'none'}}>Read the Privacy Policy</a>}
              {s.title==='Terms of Use' && <a href={`/${locale}/terms`} style={{display:'inline-block',marginTop:'8px',fontSize:'14px',color:'#2563EB',fontWeight:600,textDecoration:'none'}}>Read the Terms of Use</a>}
            </div>
          ))}
        </div>
        <div style={{marginTop:'40px',padding:'20px 24px',background:'#fff',borderRadius:'12px',border:'1px solid #E5E7EB',textAlign:'center'}}>
          <div style={{fontSize:'13px',color:'#6B7280',lineHeight:1.7}}>Have a question? <a href={`/${locale}/contact`} style={{color:'#2563EB',fontWeight:600,textDecoration:'none'}}>Contact us</a> and our team will get back to you.</div>
        </div>
      </div>
    </main>
  )
}
