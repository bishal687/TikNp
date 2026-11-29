/**
 * CG-8 gift effects: rarity-tier mapping + synthesized sound + user prefs.
 * No external assets — sounds are generated via WebAudio (original, license-free).
 */

export type GiftTier = 'common' | 'rare' | 'epic' | 'legendary' | 'exclusive'

export function tierForRarity(rarity?: string | null): GiftTier {
  const r = (rarity ?? 'common').toLowerCase()
  return (['common', 'rare', 'epic', 'legendary', 'exclusive'] as const).includes(r as GiftTier) ? (r as GiftTier) : 'common'
}

/** Spotlight scale/duration per tier. Visual only — never financial. */
export function tierStyle(tier: GiftTier) {
  switch (tier) {
    case 'exclusive': return { size: 'h-56 w-56 md:h-72 md:w-72', ring: 'shadow-[0_0_60px_rgba(242,56,104,0.8)]', label: 'EXCLUSIVE' }
    case 'legendary': return { size: 'h-48 w-48 md:h-64 md:w-64', ring: 'shadow-[0_0_50px_rgba(251,191,36,0.7)]', label: 'LEGENDARY' }
    case 'epic': return { size: 'h-44 w-44 md:h-56 md:w-56', ring: 'shadow-[0_0_40px_rgba(167,139,250,0.7)]', label: 'EPIC' }
    case 'rare': return { size: 'h-36 w-36 md:h-44 md:w-44', ring: 'shadow-[0_0_30px_rgba(56,189,248,0.6)]', label: 'RARE' }
    default: return { size: 'h-32 w-32 md:h-40 md:w-40', ring: 'shadow-[0_0_24px_rgba(236,72,153,0.5)]', label: null }
  }
}

export const MAX_CONCURRENT_EFFECTS = 3

/* ---------------- Sound (WebAudio synth — no assets) ---------------- */

let ctx: AudioContext | null = null
function audioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    ctx ??= new (window.AudioContext || (window as any).webkitAudioContext)()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch { return null }
}

/** Short ascending chime; tier adds a harmony note. Requires prior user gesture. */
export function playGiftSound(tier: GiftTier, enabled: boolean) {
  if (!enabled) return
  const ac = audioCtx()
  if (!ac) return
  const now = ac.currentTime
  const base = { common: 523, rare: 587, epic: 659, legendary: 784, exclusive: 880 }[tier]
  const notes = tier === 'common' || tier === 'rare' ? [base] : [base, base * 1.25, base * 1.5]
  notes.forEach((freq, i) => {
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    const t = now + i * 0.09
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
    osc.connect(gain).connect(ac.destination)
    osc.start(t); osc.stop(t + 0.55)
  })
}

/* ---------------- User preferences ---------------- */

const PREF_KEY = 'tiknp.liveGiftPrefs'
export interface GiftEffectPrefs { sound: boolean; animations: boolean }

export function loadGiftPrefs(): GiftEffectPrefs {
  try {
    const raw = localStorage.getItem(PREF_KEY)
    if (raw) return { sound: true, animations: true, ...JSON.parse(raw) }
  } catch { /* ignore */ }
  return { sound: true, animations: true }
}

export function saveGiftPrefs(p: GiftEffectPrefs) {
  try { localStorage.setItem(PREF_KEY, JSON.stringify(p)) } catch { /* ignore */ }
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}
