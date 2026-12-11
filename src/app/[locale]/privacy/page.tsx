'use client'
import { useParams } from 'next/navigation'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import AuthButton from '@/components/AuthButton'
import BackHomeBar from '@/components/BackHomeBar'

export default function PrivacyPage() {
  const params = useParams()
  const locale = params.locale as string

  const sections = [
    { title: '1. Who we are',
      content: 'Ethiofy ("we", "us") operates the ethiofy.com marketplace, where people post and browse ads for properties, vehicles, machinery, classifieds and jobs in Ethiopia. Ethiofy is operated from the United States. For any privacy question or request, write to info@ethiofy.com.' },
    { title: '2. What we collect when you create an account',
      content: 'Your first and last name, your email address, and a password. The password is stored in protected (hashed) form; we cannot read it. In your profile you may add a phone number and your country of residence.' },
    { title: '3. What we collect when you use the marketplace',
      content: 'Ads you post: title, description, price, category, location, contact phone number and photos. Comments, ratings and seller reviews you write. Listings you save. Reports you send about a listing. Messages you send through Contact Us or Advertise with Us, including the name and email address you enter. Questions you type into the AI Assistant. If you choose to get verified: the phone number of your Telegram account and a selfie.' },
    { title: '4. What is public',
      content: 'Ads are public: anyone can see an ad\'s text, photos, location and the contact phone number you put on it, together with the seller name. Comments and reviews are public and show your name. Your email address is not shown on the site.' },
    { title: '5. Automatic checks',
      content: 'Before an ad or photo is published, an automated check reads it to keep out prohibited or unsafe content. The AI Assistant answers questions using an AI service. For both, the text or photo is sent to our AI provider to be processed; your account details are not sent with it. We keep a record of ad checks (ad title, result and reason) so decisions can be reviewed.' },
    { title: '6. Getting verified',
      content: 'Verification is optional and free. It has two steps. Phone: you confirm your number through the Ethiofy Telegram bot; Telegram sends us the phone number of your Telegram account when you tap the share button, and nothing else. Selfie: you take a selfie; an automated check confirms it is a clear photo of one person and does not try to identify you; for that check the photo is sent to our AI provider. Your selfie is stored privately, is never shown on the site, and is opened by the Ethiofy team only if your account is reported. Others see only a Verified badge. Your selfie and phone confirmation are deleted when you delete your account.' },
    { title: '7. Visits and limits',
      content: 'We count visits and searches as daily totals only, not linked to any person. To prevent abuse we limit how often some features can be used; for this we use a scrambled (hashed) form of your internet address that is kept for a short time and cannot be turned back into the address.' },
    { title: '8. Cookies and browser storage',
      content: 'We use cookies and browser storage that the site needs to work: to keep you signed in, to remember your language, and to remember your place when you go back to a page. We do not use advertising or cross-site tracking cookies.' },
    { title: '9. How we use your information',
      content: 'To run your account and show your ads; to let buyers and sellers contact each other; to keep the marketplace safe and remove prohibited content; to answer your messages; to send account emails such as email confirmation and password reset; and to understand overall use of the site through totals.' },
    { title: '10. Who we share it with',
      content: 'We do not sell your personal information. We use service providers to operate the site, and they process information on our behalf under their own security and privacy commitments: Supabase (database, sign-in and photo storage), Vercel (website hosting), Resend (sending email), Anthropic (automated checks and the AI Assistant) and Telegram (phone confirmation, only if you choose it). These providers may process information in the United States. We may disclose information where the law requires it.' },
    { title: '11. Payments',
      content: 'When paid promotion of ads is offered, payment is handled by the payment provider shown at checkout. Ethiofy does not receive or store your card number. We keep a record of the promotion bought, the amount and the provider\'s reference.' },
    { title: '12. How long we keep it',
      content: 'We keep your account information, ads and other content for as long as your account exists. When you delete your account, it is removed as described below. Short-lived abuse-prevention records expire on their own. Records we are legally required to keep, such as payment records, are kept for the period the law requires.' },
    { title: '13. Deleting your account and your choices',
      content: 'You can delete your account yourself at any time: sign in, open Dashboard, then Profile, and choose "Delete my account". This permanently removes your account, your ads and photos, your saved listings, and your comments and reviews. You can edit your profile and edit or delete your ads from the Dashboard at any time. You can also ask us for a copy of your information, or for a correction or deletion, by writing to info@ethiofy.com. Step-by-step instructions are at ethiofy.com/delete-account.' },
    { title: '14. Age',
      content: 'Ethiofy is for people aged 18 and over. We do not knowingly collect information from anyone under 18.' },
    { title: '15. Security',
      content: 'Information is sent over an encrypted connection, and access to the database is restricted. No online service can promise complete security; please use a password you do not use elsewhere.' },
    { title: '16. Changes to this policy',
      content: 'If this policy changes, the new version will be posted on this page with its date.' },
    { title: '17. Contact',
      content: 'Ethiofy, United States. Email: info@ethiofy.com.' },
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
          <h1 style={{fontSize:'28px',fontWeight:900,color:'#111',marginBottom:'8px'}}>Privacy Policy</h1>
          <div style={{fontSize:'13px',color:'#9CA3AF'}}>Last updated: December 11, 2026</div>

        </div>

        <div style={{display:'flex',flexDirection:'column',gap:'0'}}>
          {sections.map((s, i) => (
            <div key={i} style={{padding:'24px 0',borderBottom:'1px solid #F3F4F6'}}>
              <h2 style={{fontSize:'15px',fontWeight:700,color:'#111',marginBottom:'10px'}}>{s.title}</h2>
              <p style={{fontSize:'14px',color:'#374151',lineHeight:1.8}}>{s.content}</p>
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
