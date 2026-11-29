import { Mountain } from 'lucide-react'

const everestSvg = new URL('../../../assets/wallet/everest-hero.svg', import.meta.url).href

type Props = {
  eyebrow?: string
  title: string
  subtitle?: string
  icon?: React.ReactNode
  right?: React.ReactNode
  compact?: boolean
}

export function WalletSubpageBanner({ eyebrow = 'TikNP Wallet', title, subtitle, icon, right, compact }: Props) {
  return (
    <section className={`wallet-sub-hero ${compact ? 'wallet-sub-hero--compact' : ''}`} aria-label={`${title} header`}>
      <div className="wallet-sub-hero-media" aria-hidden="true">
        <img src={everestSvg} alt="" loading="lazy" decoding="async" />
        <div className="wallet-sub-hero-overlay" />
      </div>
      <div className="wallet-sub-hero-content">
        <div className="wallet-sub-hero-title-wrap">
          {icon ? <div className="wallet-sub-hero-icon" aria-hidden="true">{icon}</div> : <div className="wallet-sub-hero-icon" aria-hidden="true"><Mountain size={18} /></div>}
          <div className="min-w-0">
            <p className="wallet-dash-eyebrow">{eyebrow}</p>
            <h1 className="wallet-sub-hero-title">{title}</h1>
            {subtitle ? <p className="wallet-sub-hero-subtitle">{subtitle}</p> : null}
          </div>
        </div>
        {right ? <div className="wallet-sub-hero-right">{right}</div> : null}
      </div>
    </section>
  )
}
