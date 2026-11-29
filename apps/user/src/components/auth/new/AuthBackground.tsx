import { type ReactNode, useEffect, useState } from 'react'
import {
  FormMusicIcon,
  LikeIcon,
  FormMessageIcon,
  FormSparklesIcon,
  LiveFlameIcon,
  MountainIcon,
  FormSmartphoneIcon,
  LiveMainIcon,
  TrendingIcon,
  ShareIcon,
  FormHeartIcon,
  FormPlayIcon,
} from '../../icons'

interface FloatingIconProps {
  icon: ReactNode
  top: string
  left: string
  size: number
  delay: number
  duration: number
}

function FloatingIcon({ icon, top, left, size, delay, duration }: FloatingIconProps) {
  return (
    <div
      className="auth-floating-icon"
      style={{
        top,
        left,
        width: size,
        height: size,
        animationDelay: `${delay}s`,
        animationDuration: `${duration}s`,
      }}
      aria-hidden="true"
    >
      {icon}
    </div>
  )
}

export function AuthBackground({ children }: { children?: ReactNode }) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const floatingIcons = [
    { icon: <FormMusicIcon size={32} />, top: '12%', left: '8%', size: 52, delay: 0, duration: 8 },
    { icon: <LikeIcon size={28} />, top: '22%', left: '88%', size: 44, delay: -1, duration: 9 },
    { icon: <FormMessageIcon size={24} />, top: '42%', left: '5%', size: 40, delay: -2, duration: 7 },
    { icon: <ShareIcon size={26} />, top: '58%', left: '92%', size: 42, delay: -3, duration: 10 },
    { icon: <FormSparklesIcon size={22} />, top: '72%', left: '12%', size: 36, delay: -1.5, duration: 8 },
    { icon: <LiveFlameIcon size={30} />, top: '32%', left: '52%', size: 48, delay: -2.5, duration: 9 },
    { icon: <MountainIcon size={28} />, top: '78%', left: '62%', size: 44, delay: -0.5, duration: 7 },
    { icon: <TrendingIcon size={26} />, top: '8%', left: '62%', size: 40, delay: -3.5, duration: 8 },
    { icon: <LiveMainIcon size={24} />, top: '52%', left: '22%', size: 42, delay: -4, duration: 9 },
    { icon: <FormSmartphoneIcon size={30} />, top: '68%', left: '82%', size: 46, delay: -1, duration: 10 },
    { icon: <FormHeartIcon size={26} />, top: '18%', left: '50%', size: 40, delay: -2, duration: 8 },
    { icon: <FormPlayIcon size={24} />, top: '85%', left: '35%', size: 38, delay: -3, duration: 7 },
  ]

  return (
    <>
      <div className="auth-ambient" aria-hidden="true" />
      {mounted && (
        <div
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
          aria-hidden="true"
        >
          {floatingIcons.map((icon, index) => (
            <FloatingIcon key={index} {...icon} />
          ))}
        </div>
      )}
      <div className="relative z-10">{children}</div>
    </>
  )
}