import { type ReactNode } from 'react'
import { Logo } from '../../ui'
import {
  FormMusicIcon,
  LiveMainIcon,
  UserIcon,
  PlaneIcon,
  FormPlayIcon,
  FormSparklesIcon,
  FormHeartIcon,
  FormMessageIcon,
  ShareIcon,
  FormGlobeIcon,
} from '../../icons'

interface FeatureItem {
  icon: ReactNode
  title: string
  description: string
}

const features: FeatureItem[] = [
  {
    icon: <FormMusicIcon size={20} />,
    title: 'Watch short videos',
    description: 'Endless entertainment tailored for you',
  },
  {
    icon: <LiveMainIcon size={20} />,
    title: 'Go LIVE with your talent',
    description: 'Broadcast to the world in real-time',
  },
  {
    icon: <UserIcon size={20} />,
    title: 'Connect with creators',
    description: 'Build your community and grow together',
  },
  {
    icon: <PlaneIcon size={20} />,
    title: 'Discover creators worldwide',
    description: 'From Nepal to the global stage',
  },
]

interface StatItem {
  label: string
  value: string
  icon: ReactNode
}

const stats: StatItem[] = [
  { label: 'Active Users', value: '2.4M+', icon: <UserIcon size={18} /> },
  { label: 'Videos Daily', value: '1.8M+', icon: <FormMusicIcon size={18} /> },
  { label: 'Creators', value: '500K+', icon: <FormSparklesIcon size={18} /> },
  { label: 'Countries', value: '180+', icon: <FormGlobeIcon size={18} /> },
]

function FeatureCard({ icon, title, description, index }: { icon: ReactNode; title: string; description: string; index: number }) {
  return (
    <div
      className="auth-card-entrance flex items-start gap-4 p-4 bg-[var(--ds-gradient-card)] border border-[var(--ds-border)] rounded-[var(--ds-radius-xl)] shadow-[var(--ds-elevation-1),var(--ds-highlight-medium)] transition-all duration-300 hover:shadow-[var(--ds-elevation-2),var(--ds-highlight-medium)] hover:border-[var(--ds-border-hover)]"
      style={{ animationDelay: `${0.1 * (index + 1)}s` }}
    >
      <div className="flex-shrink-0 w-12 h-12 rounded-[var(--ds-radius-xl)] bg-[var(--ds-surface)] border border-[var(--ds-border)] flex items-center justify-center text-[var(--ds-accent)] shadow-[var(--ds-elevation-1)]">
        {icon}
      </div>
      <div className="min-w-0">
        <h3 className="tn-h3 text-[var(--ds-text-primary)] font-semibold">{title}</h3>
        <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1 leading-relaxed">{description}</p>
      </div>
    </div>
  )
}

function StatCard({ label, value, icon, index }: { label: string; value: string; icon: ReactNode; index: number }) {
  return (
    <div
      className="auth-card-entrance flex flex-col items-center text-center p-4 bg-[var(--ds-gradient-card)] border border-[var(--ds-border)] rounded-[var(--ds-radius-xl)] shadow-[var(--ds-elevation-1),var(--ds-highlight-medium)] transition-all duration-300 hover:shadow-[var(--ds-elevation-2),var(--ds-highlight-medium)] hover:border-[var(--ds-border-hover)]"
      style={{ animationDelay: `${0.08 * (index + 1)}s` }}
    >
      <div className="flex-shrink-0 w-10 h-10 rounded-[var(--ds-radius-xl)] bg-[var(--ds-surface)] border border-[var(--ds-border)] flex items-center justify-center text-[var(--ds-accent)] mb-3 shadow-[var(--ds-elevation-1)]">
        {icon}
      </div>
      <div className="tn-h3 font-bold text-[var(--ds-text-primary)] tn-nums">{value}</div>
      <div className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">{label}</div>
    </div>
  )
}

function VideoFeedPreview() {
  const videos = [
    { username: 'maya_kathmandu', title: 'Morning chai ☕', views: '245K', likes: '18.2K', avatar: '👩' },
    { username: 'tech_guru_np', title: 'Coding in Himalayas', views: '89K', likes: '6.4K', avatar: '👨' },
    { username: 'dance_fusion', title: 'Traditional meets modern', views: '412K', likes: '31.7K', avatar: '💃' },
  ]

  return (
    <div className="w-full max-w-3xl mx-auto auth-card-entrance" style={{ animationDelay: '0.6s' }}>
      <p className="tn-body-sm text-[var(--ds-text-muted)] text-center mb-6">
        Trending in Nepal right now
      </p>
      <div className="relative">
        <div className="absolute -bottom-10 -left-10 w-72 h-72 rounded-[var(--ds-radius-xl)] bg-[var(--ds-accent)]/10 blur-3xl" aria-hidden="true" />
        <div className="absolute -top-4 -right-4 w-56 h-56 rounded-[var(--ds-radius-xl)] bg-[var(--ds-accent-2)]/10 blur-3xl" aria-hidden="true" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {videos.map((video, index) => (
            <div
              key={index}
              className="relative aspect-[9/16] rounded-[var(--ds-radius-xl)] bg-[var(--ds-bg)] border border-[var(--ds-border)] overflow-hidden shadow-[var(--ds-elevation-3)] transition-all duration-300 hover:shadow-[var(--ds-elevation-4)] hover:border-[var(--ds-border-hover)] hover:-translate-y-1"
              style={{ animationDelay: `${0.7 + index * 0.1}s` }}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-[var(--ds-accent)]/10 via-transparent to-[var(--ds-accent-2)]/10" aria-hidden="true" />
              <div className="absolute top-3 left-3 right-3 flex justify-between">
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-[var(--ds-radius-pill)] bg-[var(--ds-glass)] border border-[var(--ds-border)] backdrop-blur-sm text-[var(--ds-text-primary)] tn-small">
                  <FormSparklesIcon size={12} className="text-[var(--ds-accent)]" />
                  For You
                </div>
                <div className="w-8 h-8 rounded-full bg-[var(--ds-gradient-primary)] flex items-center justify-center text-white tn-body-sm font-semibold">
                  {video.avatar}
                </div>
              </div>
              <div className="absolute bottom-4 left-4 right-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 rounded-full bg-[var(--ds-gradient-primary)] flex items-center justify-center text-white tn-small font-semibold">
                    {video.avatar}
                  </div>
                  <span className="tn-body-sm font-semibold text-[var(--ds-text-primary)] truncate">@{video.username}</span>
                </div>
                <p className="tn-body-sm text-[var(--ds-text-secondary)] leading-snug mb-3">{video.title}</p>
                <div className="flex items-center gap-4 text-[var(--ds-text-muted)] tn-small">
                  <span className="flex items-center gap-1"><FormHeartIcon size={14} /> {video.likes}</span>
                  <span className="flex items-center gap-1"><FormMessageIcon size={14} /> 1.2K</span>
                  <span className="flex items-center gap-1"><ShareIcon size={14} /> 856</span>
                </div>
              </div>
              <div className="absolute bottom-4 right-4 flex flex-col items-end gap-2">
                <button className="icon-container icon-container-sm icon-container-glass text-[var(--ds-text-primary)]">
                  <FormHeartIcon size={18} />
                </button>
                <button className="icon-container icon-container-sm icon-container-glass text-[var(--ds-text-primary)]">
                  <FormMessageIcon size={18} />
                </button>
                <button className="icon-container icon-container-sm icon-container-glass text-[var(--ds-text-primary)]">
                  <ShareIcon size={18} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function PhoneMockup() {
  return (
    <div className="relative w-full max-w-xs mx-auto auth-card-entrance" style={{ animationDelay: '0.5s' }}>
      <div className="aspect-[9/19.5] rounded-[28px] bg-[var(--ds-bg)] border-4 border-[var(--ds-border)] shadow-[var(--ds-elevation-5)] relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--ds-accent)]/10 via-transparent to-[var(--ds-accent-2)]/10" aria-hidden="true" />
        <div className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--ds-radius-pill)] bg-[var(--ds-glass)] border border-[var(--ds-border)] backdrop-blur-sm">
          <div className="w-2 h-2 rounded-full bg-[var(--ds-error)] animate-pulse" aria-hidden="true" />
          <span className="tn-small text-[var(--ds-text-primary)] font-medium">LIVE</span>
        </div>
        <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[var(--ds-gradient-primary)] flex items-center justify-center shadow-[var(--ds-elevation-2)]">
              <FormPlayIcon size={16} className="text-white ml-1" />
            </div>
            <div>
              <p className="tn-body-sm font-semibold text-[var(--ds-text-primary)]">creator_nepal</p>
              <p className="tn-small text-[var(--ds-text-muted)]">Kathmandu vibes 🇳🇵</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="tn-body-sm font-semibold text-[var(--ds-text-primary)]">12.4K</span>
            <span className="tn-small text-[var(--ds-text-muted)]">viewers</span>
          </div>
        </div>
        <div className="absolute bottom-16 left-6 right-6 flex items-center gap-4 p-3 rounded-[var(--ds-radius-xl)] bg-[var(--ds-glass)] border border-[var(--ds-border)] backdrop-blur-sm">
          <div className="flex-1 h-10 rounded-[var(--ds-radius-pill)] bg-[var(--ds-surface)] flex items-center px-4 text-[var(--ds-text-muted)] tn-small">
            Add a comment...
          </div>
          <div className="w-10 h-10 rounded-full bg-[var(--ds-gradient-primary)] flex items-center justify-center shadow-[var(--ds-elevation-2)]">
            <FormSparklesIcon size={18} className="text-white" />
          </div>
        </div>
      </div>
      <div className="absolute -bottom-8 -left-8 w-64 h-64 rounded-[var(--ds-radius-xl)] bg-[var(--ds-accent)]/10 blur-3xl" aria-hidden="true" />
      <div className="absolute -top-4 -right-4 w-48 h-48 rounded-[var(--ds-radius-xl)] bg-[var(--ds-accent-2)]/10 blur-3xl" aria-hidden="true" />
    </div>
  )
}

export function AuthBrandPanel({ className = '' }: { className?: string }) {
  return (
    <div className={`fixed inset-0 flex flex-col hidden lg:flex ${className}`} aria-hidden="false">
      <div className="auth-bg flex-1 flex flex-col relative overflow-hidden">
        <div className="absolute inset-0 bg-[var(--ds-auth-gradient-radial)]" aria-hidden="true" />
        <div className="absolute inset-0 bg-[var(--ds-auth-gradient-radial-strong)] opacity-50" aria-hidden="true" />

        <main className="relative z-10 flex-1 flex flex-col items-center justify-center p-6 lg:p-12 max-w-5xl mx-auto w-full">
          <div className="w-full max-w-4xl mx-auto text-center mb-10 lg:mb-14 auth-card-entrance">
            <div className="mb-6 flex justify-center">
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-r from-[var(--ds-accent)]/30 via-transparent to-[var(--ds-accent-2)]/30 blur-2xl rounded-full opacity-60" aria-hidden="true" />
                <Logo size={72} withLabel={true} className="relative z-10" />
              </div>
            </div>
            <h1 className="tn-display font-bold tracking-tight leading-[1.1] mb-5">
              Discover.{' '}
              <span className="auth-gradient-text-pink">Create.</span>{' '}
              Share.
            </h1>
            <p className="tn-h3 text-[var(--ds-text-secondary)] leading-relaxed max-w-2xl mx-auto">
              Join the TikNP community and be part of something amazing
            </p>
          </div>

          <div className="w-full max-w-4xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-3 mb-8 lg:mb-12">
            {stats.map((stat, index) => (
              <StatCard key={index} {...stat} index={index} />
            ))}
          </div>

          <div className="w-full max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4 mb-10 lg:mb-14">
            {features.map((feature, index) => (
              <FeatureCard key={index} {...feature} index={index} />
            ))}
          </div>

          <div className="w-full max-w-4xl mx-auto">
            <VideoFeedPreview />
          </div>

          <div className="w-full max-w-4xl mx-auto mt-8 lg:mt-12">
            <p className="tn-body-sm text-[var(--ds-text-muted)] text-center mb-6">
              A premium experience crafted for creators
            </p>
            <PhoneMockup />
          </div>
        </main>

        <footer className="relative z-10 p-6 lg:p-8 border-t border-[var(--ds-auth-border)]">
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="tn-body-sm text-[var(--ds-text-muted)] text-center md:text-left">
              © {new Date().getFullYear()} TikNP. Made with ❤️ for Nepal
            </p>
            <div className="flex items-center gap-6 text-[var(--ds-text-muted)]">
              <a href="/terms" className="tn-body-sm hover:text-[var(--ds-text-primary)] transition-colors">Terms</a>
              <a href="/privacy" className="tn-body-sm hover:text-[var(--ds-text-primary)] transition-colors">Privacy</a>
              <a href="/help" className="tn-body-sm hover:text-[var(--ds-text-primary)] transition-colors">Help</a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}