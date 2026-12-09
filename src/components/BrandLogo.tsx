// The Ethiofy lion wordmark for page headers. Logo only, nothing underneath.
export default function BrandLogo({ height = 40 }: { height?: number }) {
  return <img src="/brand/ethiofy-logo-wordmark.png" alt="Ethiofy" width={600} height={125} style={{ height: `${height}px`, width: 'auto', display: 'block' }} />
}
