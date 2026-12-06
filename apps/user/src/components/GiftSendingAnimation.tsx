import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, PanInfo, useReducedMotion } from 'framer-motion';
import { ArrowUp, Award, CheckCircle2, Crown, Gem, Sparkles, X } from 'lucide-react';
import { AutonomousGiftSendSuccessEvent, GiftRarity } from '../types/AVYRA';
import { GIFT_CATALOG } from '../data/seedData';
import { useAVYRA } from '../context/AVYRAContext';
import { festivalGiftEngine } from '../engine/FestivalGiftEngine';
import { festivalRitualEngine } from '../engine/FestivalRitualEngine';
import { playGiftTriggerCue, triggerNepaliFolkHaptic } from '../services/AVYRAEffects';
import { generateDhakaPatternDataUri } from '../utils/nepaliPatterns';
import { formatT, useAVYRAI18n } from '../i18n/translations';
import { getGiftMetalTierTheme, getGiftPriceDesignSpec } from '../engine/businessRules';
import { GiftVectorEmblem } from './GiftArtworkEmblems';

const DHAKA_PARTICLE_COLORS = [
  '#b91c3c',
  '#eab308',
  '#188c48',
  '#fef6e4',
  '#9e1b32',
  '#ffd166',
] as const;

const LEGENDARY_BURST_COLORS = [
  '#FFD166',
  '#FEF08A',
  '#F59E0B',
  '#F23868',
  '#38BDF8',
  '#FFFFFF',
] as const;

const GOLD_BURST_COLORS = [
  '#FEF08A',
  '#FFD166',
  '#F59E0B',
  '#FBBF24',
  '#FFFBEB',
  '#FF7B54',
] as const;

const PLATINUM_BURST_COLORS = [
  '#E0F2FE',
  '#7DD3FC',
  '#38BDF8',
  '#C4B5FD',
  '#FFFFFF',
  '#25F4EE',
] as const;

type SpecialOverlayMode = 'platinum' | 'gold' | 'legendary' | 'standard';

interface SpecialOverlayTheme {
  mode: Exclude<SpecialOverlayMode, 'standard'>;
  colors: readonly string[];
  particleCount: number;
  shapes: ReadonlyArray<'star' | 'diamond' | 'dot'>;
  primaryRingColor: string;
  primaryRingShadow: string;
  secondaryRingColor: string;
  tertiaryRingColor: string;
  cardGradient: string;
  borderColor: string;
  boxShadow: string;
  auraRadialGradient: string;
  accentHex: string;
  badgeBg: string;
  badgeText: string;
  badgeLabel: string;
  burstTitle: string;
  iconPlateBg: string;
  holdMs: number;
}

const SPECIAL_OVERLAY_THEMES: Record<
  Exclude<SpecialOverlayMode, 'standard'>,
  SpecialOverlayTheme
> = {
  platinum: {
    mode: 'platinum',
    colors: PLATINUM_BURST_COLORS,
    particleCount: 28,
    shapes: ['diamond', 'star', 'diamond'],
    primaryRingColor: '#BAE6FD',
    primaryRingShadow: '0 0 24px rgba(125, 211, 252, 0.85)',
    secondaryRingColor: 'rgba(196, 181, 253, 0.88)',
    tertiaryRingColor: 'rgba(37, 244, 238, 0.78)',
    cardGradient:
      'linear-gradient(135deg, rgba(14, 42, 74, 0.96) 0%, rgba(44, 22, 78, 0.96) 52%, rgba(15, 23, 42, 0.98) 100%)',
    borderColor: '#7DD3FC',
    boxShadow:
      '0 18px 46px rgba(56, 189, 248, 0.42), 0 0 36px rgba(167, 139, 250, 0.48), inset 0 0 0 1px rgba(224, 242, 254, 0.56)',
    auraRadialGradient:
      'radial-gradient(circle at 50% 45%, rgba(125, 211, 252, 0.36) 0%, rgba(167, 139, 250, 0.24) 48%, transparent 78%)',
    accentHex: '#BAE6FD',
    badgeBg: 'rgba(125, 211, 252, 0.22)',
    badgeText: '#E0F2FE',
    badgeLabel: 'Platinum',
    burstTitle: 'Platinum Prism Burst',
    iconPlateBg: 'rgba(56, 189, 248, 0.24)',
    holdMs: 4500,
  },
  gold: {
    mode: 'gold',
    colors: GOLD_BURST_COLORS,
    particleCount: 24,
    shapes: ['star', 'diamond', 'dot'],
    primaryRingColor: '#FFD166',
    primaryRingShadow: '0 0 22px rgba(255, 209, 102, 0.82)',
    secondaryRingColor: 'rgba(245, 158, 11, 0.85)',
    tertiaryRingColor: 'rgba(254, 240, 138, 0.76)',
    cardGradient:
      'linear-gradient(135deg, rgba(78, 36, 8, 0.96) 0%, rgba(56, 22, 12, 0.96) 54%, rgba(28, 12, 16, 0.98) 100%)',
    borderColor: '#FFD166',
    boxShadow:
      '0 16px 42px rgba(245, 158, 11, 0.44), 0 0 34px rgba(255, 209, 102, 0.54), inset 0 0 0 1px rgba(254, 240, 138, 0.48)',
    auraRadialGradient:
      'radial-gradient(circle at 50% 45%, rgba(255, 209, 102, 0.36) 0%, rgba(245, 158, 11, 0.24) 48%, transparent 78%)',
    accentHex: '#FFD166',
    badgeBg: 'rgba(255, 209, 102, 0.22)',
    badgeText: '#FEF08A',
    badgeLabel: 'Gold',
    burstTitle: 'Golden Foil Burst',
    iconPlateBg: 'rgba(245, 158, 11, 0.24)',
    holdMs: 4200,
  },
  legendary: {
    mode: 'legendary',
    colors: LEGENDARY_BURST_COLORS,
    particleCount: 24,
    shapes: ['star', 'diamond', 'dot'],
    primaryRingColor: '#FFD166',
    primaryRingShadow: '0 0 22px rgba(255, 209, 102, 0.72)',
    secondaryRingColor: 'rgba(56, 189, 248, 0.8)',
    tertiaryRingColor: 'rgba(242, 56, 104, 0.76)',
    cardGradient:
      'linear-gradient(135deg, rgba(64, 24, 12, 0.96) 0%, rgba(46, 12, 34, 0.96) 54%, rgba(22, 10, 36, 0.98) 100%)',
    borderColor: '#FFD166',
    boxShadow:
      '0 16px 42px rgba(245, 158, 11, 0.42), 0 0 32px rgba(255, 209, 102, 0.52), inset 0 0 0 1px rgba(254, 240, 138, 0.48)',
    auraRadialGradient:
      'radial-gradient(circle at 50% 45%, rgba(255, 209, 102, 0.34) 0%, rgba(242, 56, 104, 0.22) 48%, transparent 78%)',
    accentHex: '#FFD166',
    badgeBg: 'rgba(255, 209, 102, 0.2)',
    badgeText: '#FFD166',
    badgeLabel: 'Legendary',
    burstTitle: 'Legendary Burst',
    iconPlateBg: 'rgba(245, 158, 11, 0.24)',
    holdMs: 4200,
  },
};

interface DhakaParticle {
  id: number;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  size: number;
  color: string;
  shape: 'diamond' | 'dot';
  delay: number;
  duration: number;
  rotateTo: number;
}

interface TierBurstParticle {
  id: number;
  anchorLeftPct: number;
  anchorTopPct: number;
  dx: number;
  dy: number;
  size: number;
  color: string;
  shape: 'star' | 'diamond' | 'dot';
  delay: number;
  duration: number;
  rotateTo: number;
}

interface TierBurstWave {
  id: number;
  seq: number;
  originPctX: number;
  originPctY: number;
  particles: TierBurstParticle[];
}

function buildDhakaParticles(
  seed: number,
  palette: readonly string[],
  count = 22
): DhakaParticle[] {
  const safeCount = Math.max(12, Math.min(36, count));
  const particles: DhakaParticle[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    const pseudo = ((seed * 31 + i * 73) % 997) / 997;
    const angle = -Math.PI + (i / (safeCount - 1)) * Math.PI + (pseudo - 0.5) * 0.28;
    const radius = 64 + ((seed + i * 19) % 78);
    particles.push({
      id: i,
      startX: (pseudo - 0.5) * 44,
      startY: 8 + (i % 3) * 4,
      dx: Math.cos(angle) * radius,
      dy: Math.sin(angle) * (radius * 0.65) - 22,
      size: i % 3 === 0 ? 9 : 6,
      color: palette[i % palette.length],
      shape: i % 2 === 0 ? 'diamond' : 'dot',
      delay: (i % 5) * 0.035,
      duration: 1.25 + (i % 4) * 0.14,
      rotateTo: i % 2 === 0 ? 45 + (i % 3) * 45 : 0,
    });
  }
  return particles;
}

/**
 * Generates specialized perimeter & radial particles around the card rectangle so Gold,
 * Platinum, and Legendary gifts erupt outward cleanly around the entire card border.
 */
function buildTierCardBurstParticles(
  seq: number,
  originPctX: number,
  originPctY: number,
  theme: SpecialOverlayTheme
): TierBurstParticle[] {
  const count = theme.particleCount;
  const particles: TierBurstParticle[] = [];

  for (let i = 0; i < count; i += 1) {
    const t = i / count;
    const theta = t * Math.PI * 2 + (seq % 5) * 0.21;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const scale = 1 / Math.max(Math.abs(cos), Math.abs(sin), 0.001);
    const edgePctX = 50 + cos * scale * 50;
    const edgePctY = 50 + sin * scale * 50;

    const useOriginBias = i % 5 === 0;
    const anchorLeftPct = useOriginBias ? edgePctX * 0.6 + originPctX * 0.4 : edgePctX;
    const anchorTopPct = useOriginBias ? edgePctY * 0.6 + originPctY * 0.4 : edgePctY;

    const travelBase = theme.mode === 'platinum' ? 54 : 46;
    const travel = travelBase + ((seq * 17 + i * 29) % 72);
    const dx = cos * travel;
    const dy = sin * travel;

    particles.push({
      id: i,
      anchorLeftPct,
      anchorTopPct,
      dx,
      dy,
      size: i % 3 === 0 ? (theme.mode === 'platinum' ? 12 : 11) : i % 2 === 0 ? 8 : 6,
      color: theme.colors[(i + seq) % theme.colors.length],
      shape: theme.shapes[i % theme.shapes.length],
      delay: (i % 4) * 0.025,
      duration: (theme.mode === 'platinum' ? 0.8 : 0.72) + (i % 5) * 0.08,
      rotateTo: (i % 2 === 0 ? 1 : -1) * (90 + (i % 4) * 45),
    });
  }

  return particles;
}

const AMBIENT_SLOTS = [
  { left: '6%', top: '14%', delay: '0s', size: 10 },
  { left: '22%', top: '-6%', delay: '0.35s', size: 8 },
  { left: '52%', top: '-10%', delay: '0.7s', size: 11 },
  { left: '82%', top: '-4%', delay: '0.2s', size: 9 },
  { left: '94%', top: '38%', delay: '0.55s', size: 10 },
  { left: '12%', top: '76%', delay: '0.9s', size: 8 },
] as const;

export const GiftSendingAnimation: React.FC<{
  event: AutonomousGiftSendSuccessEvent | null;
  onComplete: () => void;
}> = ({ event, onComplete }) => {
  const { preferences, showMessage } = useAVYRA();
  const { t, isNe } = useAVYRAI18n();
  const prefersReducedMotion = useReducedMotion();

  const [elapsedMs, setElapsedMs] = useState(0);
  const [blessingTriggered, setBlessingTriggered] = useState(false);
  const [burstWaves, setBurstWaves] = useState<TierBurstWave[]>([]);
  const [burstCount, setBurstCount] = useState(0);
  const dismissTimerRef = useRef<number | null>(null);
  const burstCleanupTimersRef = useRef<number[]>([]);
  const burstSeqRef = useRef(0);
  const lastBurstAtRef = useRef(0);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const matchedGift = useMemo(() => {
    if (!event) return undefined;
    if (event.giftId) {
      return GIFT_CATALOG.find((g) => g.id === event.giftId);
    }
    const cleanName = event.giftName.toLowerCase();
    return GIFT_CATALOG.find((g) => g.name.toLowerCase() === cleanName);
  }, [event]);

  const unitCoinCost = useMemo(() => {
    if (matchedGift) return matchedGift.coinCost;
    if (!event) return 1;
    const qty = Math.max(1, event.quantity || 1);
    return Math.max(1, Math.round(event.totalCoins / qty));
  }, [event, matchedGift]);

  const metalTheme = useMemo(() => getGiftMetalTierTheme(unitCoinCost), [unitCoinCost]);
  const resolvedRarity = event?.rarity ?? matchedGift?.rarity;
  const isLegendary = resolvedRarity === GiftRarity.LEGENDARY;
  const isPlatinumTier = metalTheme.tierName === 'Platinum';
  const isGoldTier = metalTheme.tierName === 'Gold';

  const overlayMode: SpecialOverlayMode = isPlatinumTier
    ? 'platinum'
    : isGoldTier
      ? 'gold'
      : isLegendary
        ? 'legendary'
        : 'standard';

  const specialTheme =
    overlayMode === 'standard' ? null : SPECIAL_OVERLAY_THEMES[overlayMode];
  const hasSpecialOverlay = specialTheme !== null;

  const activeFestivalId = useMemo(() => {
    if (!event) return null;
    if (event.festivalId) return event.festivalId;
    return festivalGiftEngine.detectActiveFestivalForDate(new Date())?.festival.id ?? null;
  }, [event]);

  const auraSpec = useMemo(
    () => festivalGiftEngine.getFestiveAuraSpec(activeFestivalId ?? undefined, new Date()),
    [activeFestivalId]
  );

  const ritualSequence = useMemo(
    () => (activeFestivalId ? festivalRitualEngine.getRitualSequence(activeFestivalId) : null),
    [activeFestivalId]
  );

  const scheduleDismiss = useCallback(
    (delayMs: number) => {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
      }
      dismissTimerRef.current = window.setTimeout(() => {
        onComplete();
      }, delayMs);
    },
    [onComplete]
  );

  const triggerTierBurst = useCallback(
    (clientX?: number, clientY?: number, source: 'arrival' | 'hover' | 'tap' = 'tap') => {
      if (!event || !specialTheme) return;
      const now = Date.now();
      if (source === 'hover' && now - lastBurstAtRef.current < 320) return;
      if (source === 'tap' && now - lastBurstAtRef.current < 90) return;
      lastBurstAtRef.current = now;

      let originPctX = 50;
      let originPctY = 50;
      if (
        typeof clientX === 'number' &&
        typeof clientY === 'number' &&
        cardRef.current
      ) {
        const rect = cardRef.current.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          originPctX = Math.max(8, Math.min(92, ((clientX - rect.left) / rect.width) * 100));
          originPctY = Math.max(10, Math.min(90, ((clientY - rect.top) / rect.height) * 100));
        }
      }

      burstSeqRef.current += 1;
      const seq = burstSeqRef.current;
      const waveId = now + seq;

      const wave: TierBurstWave = {
        id: waveId,
        seq,
        originPctX,
        originPctY,
        particles: prefersReducedMotion
          ? []
          : buildTierCardBurstParticles(seq, originPctX, originPctY, specialTheme),
      };

      setBurstWaves((prev) => [...prev.slice(-2), wave]);
      setBurstCount((prev) => prev + 1);

      if (source === 'tap') {
        playGiftTriggerCue('combo_surge', preferences.soundEffectsEnabled, 4);
        triggerNepaliFolkHaptic('festive_celebrate', preferences.hapticsEnabled, 1);
      }

      if (source !== 'arrival') {
        scheduleDismiss(3200);
      }

      const cleanupTimer = window.setTimeout(() => {
        setBurstWaves((prev) => prev.filter((w) => w.id !== waveId));
      }, 1250);
      burstCleanupTimersRef.current.push(cleanupTimer);
    },
    [
      event,
      prefersReducedMotion,
      preferences.hapticsEnabled,
      preferences.soundEffectsEnabled,
      scheduleDismiss,
      specialTheme,
    ]
  );

  useEffect(() => {
    if (!event) return;
    setElapsedMs(0);
    setBlessingTriggered(false);
    setBurstWaves([]);
    setBurstCount(0);
    burstSeqRef.current = 0;
    lastBurstAtRef.current = 0;

    const baseHoldMs = ritualSequence
      ? ritualSequence.totalDurationMs + 300
      : specialTheme
        ? specialTheme.holdMs
        : 2700;
    scheduleDismiss(baseHoldMs);

    // Trigger initial specialized particle burst automatically on arrival for Gold, Platinum & Legendary gifts
    let arrivalTimer: number | null = null;
    if (specialTheme) {
      arrivalTimer = window.setTimeout(() => {
        triggerTierBurst(undefined, undefined, 'arrival');
      }, 80);
    }

    const ticker = window.setInterval(() => {
      setElapsedMs((prev) => prev + 120);
    }, 120);

    return () => {
      if (arrivalTimer !== null) {
        window.clearTimeout(arrivalTimer);
      }
      window.clearInterval(ticker);
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
      burstCleanupTimersRef.current.forEach((tid) => window.clearTimeout(tid));
      burstCleanupTimersRef.current = [];
    };
  }, [event, ritualSequence, scheduleDismiss, specialTheme, triggerTierBurst]);

  const handleTriggerBlessing = useCallback(() => {
    if (!event || !activeFestivalId || blessingTriggered) return;
    setBlessingTriggered(true);
    const res = festivalRitualEngine.triggerSwipeBlessingRitual(
      activeFestivalId,
      preferences.soundEffectsEnabled,
      preferences.hapticsEnabled
    );
    setElapsedMs(res.sequence.totalDurationMs);
    showMessage(isNe ? res.sequence.blessingTitleNe : res.sequence.blessingTitleEn);
    if (hasSpecialOverlay) {
      triggerTierBurst(undefined, undefined, 'tap');
    }
    scheduleDismiss(2500);
  }, [
    activeFestivalId,
    blessingTriggered,
    event,
    hasSpecialOverlay,
    isNe,
    preferences.hapticsEnabled,
    preferences.soundEffectsEnabled,
    scheduleDismiss,
    showMessage,
    triggerTierBurst,
  ]);

  const handleDragEnd = useCallback(
    (_ev: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      if (info.offset.y < -28 || info.velocity.y < -180) {
        handleTriggerBlessing();
      }
    },
    [handleTriggerBlessing]
  );

  const ritualProgress = useMemo(() => {
    if (!ritualSequence) return null;
    return festivalRitualEngine.getStageAtElapsed(activeFestivalId, elapsedMs);
  }, [activeFestivalId, elapsedMs, ritualSequence]);

  const dhakaPatternBg = useMemo(
    () =>
      generateDhakaPatternDataUri({
        size: 44,
        primaryColor: specialTheme
          ? specialTheme.accentHex
          : auraSpec.hasAura
            ? auraSpec.glowHex
            : '#b91c3c',
        accentColor: specialTheme?.mode === 'platinum' ? '#7DD3FC' : '#eab308',
        secondaryColor:
          specialTheme?.mode === 'platinum'
            ? '#A855F7'
            : specialTheme
              ? '#F23868'
              : '#188c48',
        opacity: specialTheme ? 0.22 : 0.18,
        variant: 'festive',
      }),
    [auraSpec.glowHex, auraSpec.hasAura, specialTheme]
  );

  const priceSpec = useMemo(
    () => getGiftPriceDesignSpec(event?.totalCoins ?? 1),
    [event?.totalCoins]
  );

  const particles = useMemo(() => {
    if (!event) return [];
    const palette = specialTheme
      ? specialTheme.colors
      : auraSpec.hasAura
        ? auraSpec.particleColors
        : [priceSpec.accentHex, priceSpec.secondaryHex, ...DHAKA_PARTICLE_COLORS];
    const seed = blessingTriggered ? event.id + 77 : event.id;
    const scaledCount = Math.max(
      18,
      Math.min(
        36,
        priceSpec.particleCount + (specialTheme?.mode === 'platinum' ? 16 : specialTheme ? 14 : 10)
      )
    );
    return buildDhakaParticles(seed, palette, scaledCount);
  }, [
    auraSpec.hasAura,
    auraSpec.particleColors,
    blessingTriggered,
    event,
    priceSpec.accentHex,
    priceSpec.particleCount,
    priceSpec.secondaryHex,
    specialTheme,
  ]);

  if (typeof document === 'undefined') return null;

  const content = (
    <AnimatePresence>
      {event && (
        <motion.div
          key={event.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          data-dhaka-send-animation="active"
          data-festival-active={activeFestivalId ?? 'none'}
          data-gift-rarity={resolvedRarity ?? 'Common'}
          data-gift-tier={metalTheme.tierName.toLowerCase()}
          data-tier-overlay={overlayMode}
          data-legendary-overlay={isLegendary ? 'true' : 'false'}
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-14 z-[var(--z-gift-overlay)] flex flex-col items-center justify-start px-4"
        >
          {/* Specialized Ambient Radial Overlay Aura (Platinum, Gold, or Legendary) */}
          {specialTheme && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{
                opacity: burstWaves.length > 0 ? [0.58, 0.92, 0.68] : [0.46, 0.74, 0.46],
                scale: burstWaves.length > 0 ? [1, 1.08, 1] : 1,
              }}
              transition={{
                duration: burstWaves.length > 0 ? 0.55 : 2.6,
                repeat: burstWaves.length > 0 ? 0 : Infinity,
                ease: 'easeInOut',
              }}
              className="pointer-events-none fixed inset-x-0 top-4 mx-auto h-52 w-full max-w-lg rounded-full blur-3xl"
              style={{
                background: specialTheme.auraRadialGradient,
              }}
            />
          )}

          <div className="relative flex flex-col items-center w-full max-w-sm">
            {/* Dynamic Festival / Tiered Send-Success Particle Burst */}
            {!prefersReducedMotion && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
              >
                {particles.map((p) => (
                  <motion.span
                    key={`${blessingTriggered ? 'bless' : 'send'}-${p.id}`}
                    initial={{
                      opacity: 0,
                      x: p.startX,
                      y: p.startY,
                      scale: 0.4,
                      rotate: p.shape === 'diamond' ? 45 : 0,
                    }}
                    animate={{
                      opacity: [0, 0.95, 0.8, 0],
                      x: p.startX + p.dx * (blessingTriggered ? 1.25 : 1),
                      y: p.startY + p.dy * (blessingTriggered ? 1.25 : 1),
                      scale: [0.45, blessingTriggered ? 1.25 : 1.05, 0.7],
                      rotate: p.rotateTo,
                    }}
                    transition={{
                      duration: p.duration,
                      delay: p.delay,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{
                      position: 'absolute',
                      width: `${p.size}px`,
                      height: `${p.size}px`,
                      backgroundColor: p.color,
                      borderRadius: p.shape === 'dot' ? '9999px' : '2px',
                      boxShadow: specialTheme
                        ? `0 0 14px ${specialTheme.accentHex}b8`
                        : auraSpec.hasAura
                          ? `0 0 12px ${auraSpec.glowRgba}`
                          : `0 0 8px ${p.color}55`,
                    }}
                  />
                ))}
              </div>
            )}

            {/* Main Card with Specialized Platinum / Gold / Legendary Interactive Overlay & Perimeter Particle Burst */}
            <motion.div
              ref={cardRef}
              drag={auraSpec.hasAura && !blessingTriggered ? 'y' : false}
              dragConstraints={{ top: -85, bottom: 12 }}
              dragElastic={0.28}
              dragSnapToOrigin
              onDragStart={() => {
                if (hasSpecialOverlay) triggerTierBurst(undefined, undefined, 'tap');
              }}
              onDragEnd={handleDragEnd}
              onPointerEnter={(e) => {
                if (hasSpecialOverlay) triggerTierBurst(e.clientX, e.clientY, 'hover');
              }}
              onPointerDown={(e) => {
                if (hasSpecialOverlay) triggerTierBurst(e.clientX, e.clientY, 'tap');
              }}
              onClick={(e) => {
                if (hasSpecialOverlay) {
                  triggerTierBurst(e.clientX, e.clientY, 'tap');
                }
              }}
              onKeyDown={(e) => {
                if (hasSpecialOverlay && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  triggerTierBurst(undefined, undefined, 'tap');
                }
              }}
              tabIndex={hasSpecialOverlay ? 0 : undefined}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.95 }}
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : {
                      opacity: 1,
                      y: 0,
                      scale: burstWaves.length > 0 && hasSpecialOverlay ? 1.025 : 1,
                    }
              }
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              data-festival={activeFestivalId ?? undefined}
              data-gift-tier={metalTheme.tierName.toLowerCase()}
              data-tier-burst-count={hasSpecialOverlay ? burstCount : undefined}
              data-legendary-burst-count={isLegendary ? burstCount : undefined}
              style={{
                backgroundImage: specialTheme
                  ? `${dhakaPatternBg}, ${specialTheme.cardGradient}`
                  : `${dhakaPatternBg}, linear-gradient(135deg, rgba(27, 7, 14, 0.95), rgba(39, 12, 21, 0.95))`,
                backgroundSize: '44px 44px, cover',
                borderColor: specialTheme
                  ? specialTheme.borderColor
                  : auraSpec.hasAura
                    ? auraSpec.glowHex
                    : priceSpec.borderHex,
                boxShadow: specialTheme
                  ? specialTheme.boxShadow
                  : auraSpec.hasAura
                    ? `0 12px 32px rgba(27, 7, 14, 0.6), 0 0 26px ${auraSpec.glowRgba}`
                    : `0 12px 32px rgba(27, 7, 14, 0.55), 0 0 20px ${priceSpec.glowRgba}`,
              }}
              className={`pointer-events-auto relative w-full px-4 py-3 rounded-2xl border-[1.5px] text-left space-y-2.5 select-none ${
                hasSpecialOverlay ? 'cursor-pointer gift-card-prestige !overflow-visible' : ''
              } ${auraSpec.hasAura ? 'festive-gift-aura' : ''}`}
            >
              {/* Border Foil Sweep Overlay on High-Tier Cards */}
              {hasSpecialOverlay && (
                <span aria-hidden="true" className="gift-border-foil-mask">
                  <span className="gift-border-foil-orbit" />
                  <span className="gift-border-foil-beam" />
                </span>
              )}

              {/* Specialized Perimeter Particle Burst Waves Around the Card (Platinum / Gold / Legendary) */}
              {specialTheme && (
                <div
                  aria-hidden="true"
                  data-tier-burst-layer={specialTheme.mode}
                  data-legendary-burst-layer="true"
                  className="pointer-events-none absolute inset-0 overflow-visible"
                >
                  {burstWaves.map((wave) => (
                    <React.Fragment key={wave.id}>
                      {/* Primary Shockwave Ring */}
                      <motion.span
                        initial={{ opacity: 0.9, scale: 0.98 }}
                        animate={{ opacity: 0, scale: 1.18 }}
                        transition={{ duration: 0.68, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute inset-0 rounded-2xl border-2"
                        style={{
                          borderColor: specialTheme.primaryRingColor,
                          boxShadow: specialTheme.primaryRingShadow,
                        }}
                      />
                      {/* Secondary & Tertiary Multi-Ring Shockwaves */}
                      {!prefersReducedMotion && (
                        <>
                          <motion.span
                            initial={{ opacity: 0.72, scale: 1 }}
                            animate={{ opacity: 0, scale: 1.28 }}
                            transition={{ duration: 0.85, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
                            className="absolute inset-0 rounded-2xl border"
                            style={{ borderColor: specialTheme.secondaryRingColor }}
                          />
                          {(specialTheme.mode === 'platinum' || specialTheme.mode === 'gold') && (
                            <motion.span
                              initial={{ opacity: 0.62, scale: 1.02 }}
                              animate={{ opacity: 0, scale: 1.36 }}
                              transition={{ duration: 0.98, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                              className="absolute inset-0 rounded-2xl border"
                              style={{ borderColor: specialTheme.tertiaryRingColor }}
                            />
                          )}
                        </>
                      )}

                      {/* Radial Perimeter Burst Particles Around Card Edges */}
                      {wave.particles.map((lp) => (
                        <motion.span
                          key={`${wave.id}-${lp.id}`}
                          initial={{
                            opacity: 0,
                            x: 0,
                            y: 0,
                            scale: 0.35,
                            rotate: 0,
                          }}
                          animate={{
                            opacity: [0, 1, 0.9, 0],
                            x: lp.dx,
                            y: lp.dy,
                            scale: [0.35, 1.32, 0.65],
                            rotate: lp.rotateTo,
                          }}
                          transition={{
                            duration: lp.duration,
                            delay: lp.delay,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          style={{
                            position: 'absolute',
                            left: `${lp.anchorLeftPct}%`,
                            top: `${lp.anchorTopPct}%`,
                            width: `${lp.size}px`,
                            height: `${lp.size}px`,
                            marginLeft: `-${lp.size / 2}px`,
                            marginTop: `-${lp.size / 2}px`,
                            backgroundColor: lp.color,
                            borderRadius: lp.shape === 'dot' ? '9999px' : '2px',
                            clipPath:
                              lp.shape === 'star'
                                ? 'polygon(50% 0%, 64% 36%, 100% 50%, 64% 64%, 50% 100%, 36% 64%, 0% 50%, 36% 36%)'
                                : lp.shape === 'diamond' && specialTheme.mode === 'platinum'
                                  ? 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)'
                                  : undefined,
                            boxShadow: `0 0 12px ${lp.color}`,
                          }}
                        />
                      ))}
                    </React.Fragment>
                  ))}
                </div>
              )}

              {/* Layered Ambient Festival Effects (Tihar Diyas, Dashain Kite-Tails, Holi Abir, Chhath Rays) */}
              {auraSpec.hasAura && !prefersReducedMotion && (
                <div aria-hidden="true" className="festival-ambient-effects">
                  {AMBIENT_SLOTS.map((slot, idx) => {
                    const color =
                      auraSpec.particleColors[idx % auraSpec.particleColors.length];
                    if (auraSpec.ambientEffectKind === 'dashain_kite_tails') {
                      return (
                        <span
                          key={idx}
                          className="festival-ambient-kite-tail absolute rounded-sm"
                          style={{
                            left: slot.left,
                            top: slot.top,
                            width: `${slot.size + 6}px`,
                            height: '4px',
                            background: `linear-gradient(90deg, ${color}, transparent)`,
                            animationDelay: slot.delay,
                          }}
                        />
                      );
                    }
                    if (auraSpec.ambientEffectKind === 'tihar_floating_diyas') {
                      return (
                        <span
                          key={idx}
                          className="festival-ambient-diya absolute rounded-full"
                          style={{
                            left: slot.left,
                            top: slot.top,
                            width: `${slot.size}px`,
                            height: `${slot.size + 3}px`,
                            background: `radial-gradient(circle at 50% 35%, #FEF6E4 0%, ${color} 68%, transparent 100%)`,
                            animationDelay: slot.delay,
                          }}
                        />
                      );
                    }
                    if (auraSpec.ambientEffectKind === 'holi_abir_clouds') {
                      return (
                        <span
                          key={idx}
                          className="festival-ambient-abir absolute rounded-full"
                          style={{
                            left: slot.left,
                            top: slot.top,
                            width: `${slot.size + 5}px`,
                            height: `${slot.size + 5}px`,
                            backgroundColor: color,
                            animationDelay: slot.delay,
                          }}
                        />
                      );
                    }
                    return (
                      <span
                        key={idx}
                        className="festival-ambient-sunray absolute rounded-full"
                        style={{
                          left: slot.left,
                          top: slot.top,
                          width: `${slot.size + 2}px`,
                          height: `${slot.size + 2}px`,
                          backgroundColor: color,
                          boxShadow: `0 0 10px ${color}`,
                          animationDelay: slot.delay,
                        }}
                      />
                    );
                  })}
                </div>
              )}

              <div className="relative z-[3] flex items-center gap-3">
                <button
                  type="button"
                  onClick={(e) => {
                    if (hasSpecialOverlay) {
                      e.stopPropagation();
                      triggerTierBurst(e.clientX, e.clientY, 'tap');
                    } else {
                      onComplete();
                    }
                  }}
                  aria-label={event.giftName}
                  className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0 border cursor-pointer ${
                    auraSpec.cssAnimationClass
                  }`}
                  style={{
                    backgroundColor: specialTheme
                      ? specialTheme.iconPlateBg
                      : 'rgba(158, 27, 50, 0.38)',
                    borderColor: specialTheme
                      ? specialTheme.borderColor
                      : auraSpec.hasAura
                        ? auraSpec.glowHex
                        : priceSpec.accentHex,
                  }}
                >
                  <GiftVectorEmblem
                    giftId={event.giftId}
                    emoji={event.giftEmoji}
                    size={30}
                    coinCost={event.totalCoins}
                    showPrestigeHalo={hasSpecialOverlay || priceSpec.band >= 4}
                  />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    if (hasSpecialOverlay) {
                      e.stopPropagation();
                      triggerTierBurst(e.clientX, e.clientY, 'tap');
                    } else {
                      onComplete();
                    }
                  }}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#fef6e4]">
                    {overlayMode === 'platinum' ? (
                      <Gem size={13} className="text-[#BAE6FD] shrink-0" />
                    ) : overlayMode === 'gold' ? (
                      <Award size={13} className="text-[#FFD166] shrink-0" />
                    ) : overlayMode === 'legendary' ? (
                      <Crown size={13} className="text-[#FFD166] shrink-0" />
                    ) : (
                      <CheckCircle2 size={13} className="text-[#22c55e] shrink-0" />
                    )}
                    <span className="truncate">{t.autoGiftSendAnimTitle}</span>
                    {specialTheme && (
                      <span
                        className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider shrink-0"
                        style={{
                          backgroundColor: specialTheme.badgeBg,
                          color: specialTheme.badgeText,
                        }}
                      >
                        {specialTheme.badgeLabel}
                      </span>
                    )}
                    {isLegendary && overlayMode !== 'legendary' && (
                      <span className="px-1.5 py-0.5 rounded bg-[#F23868]/25 text-[#FFD166] text-[9px] font-extrabold uppercase tracking-wider shrink-0">
                        Legendary
                      </span>
                    )}
                    <Sparkles
                      size={11}
                      className="shrink-0"
                      style={{
                        color: specialTheme ? specialTheme.accentHex : auraSpec.glowHex,
                      }}
                    />
                  </div>
                  <div className="text-[11px] font-medium text-[#dec3a8] truncate font-mono-num tabular-nums">
                    {formatT(t.autoGiftSendAnimSub, {
                      gift:
                        event.quantity > 1
                          ? `${event.giftName} ×${event.quantity}`
                          : event.giftName,
                      username: event.recipientUsername,
                      coins: event.totalCoins.toLocaleString(),
                    })}
                  </div>
                  {specialTheme && (
                    <div
                      className="text-[10px] font-semibold truncate mt-0.5"
                      style={{ color: specialTheme.accentHex }}
                    >
                      {burstCount > 0
                        ? `${specialTheme.burstTitle} ×${burstCount} · Tap card again`
                        : `Tap or hover card for ${specialTheme.burstTitle}`}
                    </div>
                  )}
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onComplete();
                  }}
                  aria-label={t.close}
                  className="w-10 h-10 rounded-full bg-black/35 hover:bg-black/55 border border-white/15 flex items-center justify-center text-white/80 hover:text-white shrink-0 cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>

              {/* Dynamic Ritual Progress Bar + Swipe-Up Blessing Trigger */}
              {ritualSequence && ritualProgress && (
                <div className="relative z-[3] space-y-1.5 pt-1 border-t border-white/10">
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span
                      className="font-bold truncate"
                      style={{ color: blessingTriggered ? '#FFD166' : '#FEF6E4' }}
                    >
                      {blessingTriggered
                        ? isNe
                          ? ritualSequence.blessingTitleNe
                          : ritualSequence.blessingTitleEn
                        : isNe
                          ? ritualProgress.currentStage.labelNe
                          : ritualProgress.currentStage.labelEn}
                    </span>
                    <span className="font-mono-num tabular-nums text-[#DEC3A8] shrink-0">
                      {blessingTriggered ? '100%' : `${ritualProgress.progressPct}%`}
                    </span>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-black/45 overflow-hidden">
                    <div
                      className="h-full rounded-full festival-ritual-progress-fill"
                      style={{
                        width: `${blessingTriggered ? 100 : Math.max(8, ritualProgress.progressPct)}%`,
                        background: `linear-gradient(90deg, ${auraSpec.glowHex}, #FFD166)`,
                      }}
                    />
                  </div>

                  {!blessingTriggered ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTriggerBlessing();
                      }}
                      className="w-full flex items-center justify-center gap-1 pt-0.5 text-[10px] font-semibold text-[#FFD166] hover:text-[#FEF6E4] cursor-pointer"
                    >
                      <ArrowUp size={11} />
                      <span>{t.festiveSwipeUpBlessingHint}</span>
                    </button>
                  ) : (
                    <div className="text-[10px] font-medium text-[#86EFAC] text-center truncate">
                      {isNe
                        ? ritualSequence.blessingSubtitleNe
                        : ritualSequence.blessingSubtitleEn}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(content, document.body);
};
