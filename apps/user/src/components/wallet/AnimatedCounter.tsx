import { useEffect, useRef, useState, useCallback } from 'react'

interface AnimatedCounterProps {
  value: number
  duration?: number
  format?: (n: number) => string
  suffix?: string
  prefix?: string
}

export function AnimatedCounter({ value, duration = 900, format, suffix = '', prefix = '' }: AnimatedCounterProps) {
  const [display, setDisplay] = useState(value)
  const prev = useRef(value)
  const raf = useRef<number | null>(null)

  const formatted = useCallback(
    (n: number) => (format ? format(n) : n.toLocaleString()),
    [format],
  )

  useEffect(() => {
    if (value === prev.current) return
    const start = prev.current
    const end = value
    const startTime = performance.now()
    const ease = (t: number) => t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1

    const tick = (now: number) => {
      const elapsed = now - startTime
      const p = Math.min(elapsed / duration, 1)
      const eased = ease(p)
      setDisplay(start + (end - start) * eased)
      if (p < 1) {
        raf.current = requestAnimationFrame(tick)
      } else {
        setDisplay(end)
        prev.current = end
      }
    }

    raf.current = requestAnimationFrame(tick)
    return () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current)
    }
  }, [value, duration])

  return (
    <span className="tabular-nums" aria-live="polite">
      {prefix}{formatted(display)}{suffix}
    </span>
  )
}
