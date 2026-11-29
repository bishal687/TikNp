import { useState, useRef, useEffect } from 'react'

interface AuthTabsProps {
  tabs: { id: string; label: string }[]
  activeTab: string
  onTabChange: (id: string) => void
  className?: string
}

export function AuthTabs({ tabs, activeTab, onTabChange, className = '' }: AuthTabsProps) {
  const [indicatorStyle, setIndicatorStyle] = useState<React.CSSProperties>({})
  const tabsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const updateIndicator = () => {
      const container = tabsRef.current
      const activeBtn = container?.querySelector('[data-active="true"]') as HTMLElement
      if (activeBtn && container) {
        const rect = activeBtn.getBoundingClientRect()
        const containerRect = container.getBoundingClientRect()
        setIndicatorStyle({
          width: rect.width,
          left: rect.left - containerRect.left,
          opacity: 1,
        })
      }
    }

    updateIndicator()
    window.addEventListener('resize', updateIndicator)
    return () => window.removeEventListener('resize', updateIndicator)
  }, [activeTab])

  return (
    <div className={`relative flex gap-1 bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-[var(--ds-radius-xl)] p-1 ${className}`} role="tablist" aria-label="Authentication modes" ref={tabsRef}>
      <div
        className="absolute top-1 bottom-1 bg-[var(--ds-gradient-primary)] rounded-[var(--ds-radius-lg)] transition-all duration-300 ease-out pointer-events-none"
        style={indicatorStyle}
        aria-hidden="true"
      />
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          aria-controls={`${tab.id}-panel`}
          id={`${tab.id}-tab`}
          tabIndex={activeTab === tab.id ? 0 : -1}
          onClick={() => onTabChange(tab.id)}
          className={`auth-tab relative z-10 ${activeTab === tab.id ? '' : ''}`}
          data-active={activeTab === tab.id}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}