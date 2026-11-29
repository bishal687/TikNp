import { Mountain, Sparkles, Wallet } from 'lucide-react'

const everestSvg = new URL('../../../assets/wallet/everest-hero.svg', import.meta.url).href

export function EverestWalletHero() {
  return (
    <section className="wallet-everest-hero wallet-animate-fade-in" aria-label="Wallet journey hero">
      <div className="wallet-everest-hero-media" aria-hidden="true">
        <img src={everestSvg} alt="" loading="eager" decoding="async" />
        <div className="wallet-everest-hero-overlay" />
        <div className="wallet-everest-hero-glow" />
        <div className="wallet-everest-hero-particles">
          <span /><span /><span /><span /><span /><span />
        </div>
      </div>

      <div className="wallet-everest-hero-content">
        <div className="wallet-everest-hero-badge">
          <Mountain size={14} />
          <span>Nepal-inspired financial journey</span>
        </div>
        <h1 className="wallet-everest-hero-title">
          Your Wallet. <span className="wallet-gradient-text">Your Journey to the Top.</span>
        </h1>
        <p className="wallet-everest-hero-subtitle">
          Manage your coins, payments, and creator earnings in one place.
        </p>
        <div className="wallet-everest-hero-chips" aria-label="Wallet highlights">
          <span className="wallet-everest-chip"><Wallet size={13} /> TikNP coins</span>
          <span className="wallet-everest-chip"><Sparkles size={13} /> NPR payments</span>
          <span className="wallet-everest-chip"><Mountain size={13} /> Everest growth</span>
        </div>
      </div>

      <div className="wallet-everest-hero-visual" aria-hidden="true">
        <div className="wallet-coin-visual">
          <div className="wallet-coin-visual-ring" />
          <div className="wallet-coin-visual-core"><Wallet size={26} /></div>
          <div className="wallet-coin-visual-orb wallet-coin-visual-orb--a" />
          <div className="wallet-coin-visual-orb wallet-coin-visual-orb--b" />
        </div>
      </div>
    </section>
  )
}
