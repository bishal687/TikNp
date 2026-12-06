import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, PanInfo, useReducedMotion } from 'framer-motion';
import { ArrowUp, CheckCircle2, Sparkles } from 'lucide-react';
import { AutonomousGiftSendSuccessEvent } from '../types/AVYRA';
import { useAVYRA } from '../context/AVYRAContext';
import { festivalGiftEngine } from '../engine/FestivalGiftEngine';
import { festivalRitualEngine } from '../engine/FestivalRitualEngine';
import { generateDhakaPatternDataUri } from '../utils/nepaliPatterns';
import { formatT, useAVYRAI18n } from '../i18n/translations';
import { getGiftPriceDesignSpec } from '../engine/businessRules';
import { GiftVectorEmblem } from './GiftArtworkEmblems';

const DHAKA_PARTICLE_COLORS = [
  '#b91c3c',
  '#eab308',
  '#188c48',
  '#fef6e4',
  '#9e1b32',
  '#ffd166',
] as const;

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
  const dismissTimerRef = useRef<number | null>(null);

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

  useEffect(() => {
    if (!event) return;
    setElapsedMs(0);
    setBlessingTriggered(false);

    const baseHoldMs = ritualSequence ? ritualSequence.totalDurationMs + 300 : 2700;
    scheduleDismiss(baseHoldMs);

    const ticker = window.setInterval(() => {
      setElapsedMs((prev) => prev + 120);
    }, 120);

    return () => {
      window.clearInterval(ticker);
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
    };
  }, [event, ritualSequence, scheduleDismiss]);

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
    scheduleDismiss(2500);
  }, [
    activeFestivalId,
    blessingTriggered,
    event,
    isNe,
    preferences.hapticsEnabled,
    preferences.soundEffectsEnabled,
    scheduleDismiss,
    showMessage,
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
        primaryColor: auraSpec.hasAura ? auraSpec.glowHex : '#b91c3c',
        accentColor: '#eab308',
        secondaryColor: '#188c48',
        opacity: 0.18,
        variant: 'festive',
      }),
    [auraSpec.glowHex, auraSpec.hasAura]
  );

  const priceSpec = useMemo(
    () => getGiftPriceDesignSpec(event?.totalCoins ?? 1),
    [event?.totalCoins]
  );

  const particles = useMemo(() => {
    if (!event) return [];
    const palette = auraSpec.hasAura
      ? auraSpec.particleColors
      : [priceSpec.accentHex, priceSpec.secondaryHex, ...DHAKA_PARTICLE_COLORS];
    const seed = blessingTriggered ? event.id + 77 : event.id;
    const scaledCount = Math.max(18, Math.min(36, priceSpec.particleCount + 10));
    return buildDhakaParticles(seed, palette, scaledCount);
  }, [
    auraSpec.hasAura,
    auraSpec.particleColors,
    blessingTriggered,
    event,
    priceSpec.accentHex,
    priceSpec.particleCount,
    priceSpec.secondaryHex,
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
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-14 z-[var(--z-gift-overlay)] flex flex-col items-center justify-start px-4"
        >
          <div className="relative flex flex-col items-center">
            {/* Dynamic Festival / Dhaka Send-Success Particle Burst */}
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
                      boxShadow: auraSpec.hasAura
                        ? `0 0 12px ${auraSpec.glowRgba}`
                        : `0 0 8px ${p.color}55`,
                    }}
                  />
                ))}
              </div>
            )}

            {/* Main Card with Conditional festive-gift-aura + festival-ambient-effects + Swipe-Up Blessing */}
            <motion.div
              drag={auraSpec.hasAura && !blessingTriggered ? 'y' : false}
              dragConstraints={{ top: -85, bottom: 12 }}
              dragElastic={0.28}
              dragSnapToOrigin
              onDragEnd={handleDragEnd}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.95 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              data-festival={activeFestivalId ?? undefined}
              style={{
                backgroundImage: `${dhakaPatternBg}, linear-gradient(135deg, rgba(27, 7, 14, 0.95), rgba(39, 12, 21, 0.95))`,
                backgroundSize: '44px 44px, cover',
                borderColor: auraSpec.hasAura ? auraSpec.glowHex : priceSpec.borderHex,
                boxShadow: auraSpec.hasAura
                  ? `0 12px 32px rgba(27, 7, 14, 0.6), 0 0 26px ${auraSpec.glowRgba}`
                  : `0 12px 32px rgba(27, 7, 14, 0.55), 0 0 20px ${priceSpec.glowRgba}`,
              }}
              className={`pointer-events-auto relative w-full max-w-sm px-4 py-3 rounded-2xl border text-left space-y-2.5 ${
                auraSpec.hasAura ? 'festive-gift-aura' : ''
              }`}
            >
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

              <div className="relative flex items-center gap-3">
                <button
                  type="button"
                  onClick={onComplete}
                  aria-label={event.giftName}
                  className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0 border cursor-pointer ${
                    auraSpec.cssAnimationClass
                  }`}
                  style={{
                    backgroundColor: 'rgba(158, 27, 50, 0.38)',
                    borderColor: auraSpec.hasAura
                      ? auraSpec.glowHex
                      : priceSpec.accentHex,
                  }}
                >
                  <GiftVectorEmblem
                    giftId={event.giftId}
                    emoji={event.giftEmoji}
                    size={30}
                    coinCost={event.totalCoins}
                    showPrestigeHalo={priceSpec.band >= 4}
                  />
                </button>

                <button
                  type="button"
                  onClick={onComplete}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#fef6e4]">
                    <CheckCircle2 size={13} className="text-[#22c55e] shrink-0" />
                    <span className="truncate">{t.autoGiftSendAnimTitle}</span>
                    <Sparkles
                      size={11}
                      className="shrink-0"
                      style={{ color: auraSpec.glowHex }}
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
                </button>
              </div>

              {/* Dynamic Ritual Progress Bar + Swipe-Up Blessing Trigger */}
              {ritualSequence && ritualProgress && (
                <div className="relative space-y-1.5 pt-1 border-t border-white/10">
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
                      onClick={handleTriggerBlessing}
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

