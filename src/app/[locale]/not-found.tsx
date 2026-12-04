export default function NotFound() {
  return (
    <main style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',background:'#F9FAFB',fontFamily:'-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',padding:'24px'}}>
      <div style={{textAlign:'center',maxWidth:'420px'}}>
        <div style={{fontSize:'15px',fontWeight:900,color:'#111',letterSpacing:'2px',marginBottom:'24px'}}>ETHIOFY</div>
        <h1 style={{fontSize:'24px',fontWeight:800,color:'#111',marginBottom:'8px'}}>Page not found</h1>
        <p style={{fontSize:'14px',color:'#6B7280',lineHeight:1.7,marginBottom:'24px'}}>The page you are looking for does not exist or has been moved.</p>
        <a href="/" style={{display:'inline-block',padding:'12px 22px',background:'#111',color:'#fff',borderRadius:'10px',fontSize:'14px',fontWeight:700,textDecoration:'none'}}>Back to Ethiofy</a>
      </div>
    </main>
  )
}
