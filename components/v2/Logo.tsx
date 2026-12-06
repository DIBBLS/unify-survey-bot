import Link from 'next/link'

export default function Logo({ size = 17 }: { size?: number }) {
  return (
    <Link href="/dashboard" className="u-logo" aria-label="Unify Survey home">
      <span className="u-logo-tile" style={{ width: size * 1.65, height: size * 1.65, fontSize: size * 0.9 }}>U</span>
      <span className="u-logo-name" style={{ fontSize: size }}>Unify Survey</span>
    </Link>
  )
}
