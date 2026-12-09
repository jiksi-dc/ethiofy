import { sampleText } from '@/lib/samples'

// Band across the bottom of a demo sample's photo. The parent must be position:relative.
export default function SampleBand({ large = false, locale }: { large?: boolean; locale?: string }) {
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2, background: '#B45309', color: '#fff', fontSize: large ? '13px' : '10px', fontWeight: 800, letterSpacing: '1px', textAlign: 'center', padding: large ? '9px 8px' : '5px 4px', lineHeight: 1.25, pointerEvents: 'none' }}>
      {sampleText(locale).band}
    </div>
  )
}
