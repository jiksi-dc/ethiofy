'use client'
import { useParams } from 'next/navigation'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import AuthButton from '@/components/AuthButton'
import BackHomeBar from '@/components/BackHomeBar'

export default function DeleteAccountPage() {
  const params = useParams()
  const locale = params.locale as string

  const sections = [
    { title: 'Delete it yourself',
      content: '1. Sign in to Ethiofy.\n2. Open Dashboard, then the Profile tab.\n3. Choose "Delete my account", then "Yes, delete my account".\nYour account is deleted straight away.' },
    { title: 'What is deleted',
      content: 'Your account and profile (name, email, phone number, country), your ads and their photos, your saved listings, and the comments and reviews you wrote. Comments and reports that other people left on your ads are removed with the ads.' },
    { title: 'What is kept',
      content: 'Records we are legally required to keep, such as payment records for paid promotion, are kept for the period the law requires. Daily visit and search totals are not linked to any person and are not affected.' },
    { title: 'Cannot sign in?',
      content: 'Write to info@ethiofy.com from the email address on your account and ask for your account to be deleted. We will delete it and confirm by email.' },
  ]

  return (
    <main style={{minHeight:'100vh',background:'#F9FAFB',fontFamily:'-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif'}}>
      <style>{'*{box-sizing:border-box;margin:0;padding:0}'}</style>

      <nav style={{position:'sticky',top:0,zIndex:100,background:'#fff',borderBottom:'1px solid #EBEBEB'}}>
        <div className="gb-navbar" style={{maxWidth:'1280px',margin:'0 auto',padding:'0 20px',height:'56px',display:'flex',alignItems:'center',gap:'12px'}}>
          <a href={`/${locale}`} style={{textDecoration:'none',flexShrink:0}}>
            <div style={{fontSize:'15px',fontWeight:900,color:'#111',letterSpacing:'2px'}}>ETHIOFY</div>
            <div style={{fontSize:'8px',color:'#9CA3AF',letterSpacing:'1.5px',marginTop:'1px'}}>ETHIOPIA'S #1 MARKETPLACE</div>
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
          <h1 style={{fontSize:'28px',fontWeight:900,color:'#111',marginBottom:'8px'}}>Delete your Ethiofy account</h1>
          <div style={{fontSize:'14px',color:'#6B7280',lineHeight:1.7}}>You can delete your Ethiofy account and the information stored with it at any time.</div>

        </div>

        <div style={{display:'flex',flexDirection:'column',gap:'0'}}>
          {sections.map((s, i) => (
            <div key={i} style={{padding:'24px 0',borderBottom:'1px solid #F3F4F6'}}>
              <h2 style={{fontSize:'15px',fontWeight:700,color:'#111',marginBottom:'10px'}}>{s.title}</h2>
              <p style={{fontSize:'14px',color:'#374151',lineHeight:1.8,whiteSpace:'pre-line'}}>{s.content}</p>
            </div>
          ))}
        </div>

        <div style={{marginTop:'40px',padding:'20px 24px',background:'#F9FAFB',borderRadius:'12px',border:'1px solid #E5E7EB',textAlign:'center'}}>
          <div style={{fontSize:'13px',color:'#6B7280',lineHeight:1.7}}>
            Questions about your information? Write to info@ethiofy.com.
          </div>
          <a href={`/${locale}`} style={{display:'inline-block',marginTop:'16px',padding:'10px 24px',background:'#111',color:'white',borderRadius:'8px',textDecoration:'none',fontSize:'13px',fontWeight:600}}>
            Back to Ethiofy
          </a>
        </div>
      </div>

      <footer style={{background:'#fff',borderTop:'1px solid #EBEBEB',padding:'24px 20px',textAlign:'center'}}>
        <div style={{fontSize:'12px',color:'#9CA3AF'}}>© 2026 Ethiofy · All rights reserved · United States</div>
        <div style={{marginTop:'8px',display:'flex',justifyContent:'center',gap:'16px'}}>
          <a href={`/${locale}/terms`} style={{fontSize:'12px',color:'#6B7280',textDecoration:'none'}}>Terms of Use</a>
          <a href={`/${locale}`} style={{fontSize:'12px',color:'#6B7280',textDecoration:'none'}}>Help Center</a>
          <a href={`/${locale}`} style={{fontSize:'12px',color:'#6B7280',textDecoration:'none'}}>Contact</a>
        </div>
      </footer>
    </main>
  )
}
