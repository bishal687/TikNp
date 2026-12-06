import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { useAVYRA } from '../context/AVYRAContext';
import { GIFT_CATALOG } from '../data/seedData';
import { giftAnimationEngine, useGiftComboHud } from '../engine/GiftAnimationEngine';
import { triggerNepaliFolkHaptic } from '../services/AVYRAEffects';
import { getGiftPriceDesignSpec } from '../engine/businessRules';
import { GiftVectorEmblem } from './GiftVisualDesigns';

/**
 * TikTok-style non-blocking HUD for Tier 1–2 gifts:
 * 1) Lower-left slide-in combo banners with spring-bounce ×N counter
 * 2) Bottom-right floating 3-second radial countdown Combo tap button
 */
export const GiftComboHUD: React.FC = () => {
  const { comboBanners, radialCombo } = useGiftComboHud();
  const { preferences, sendGift } = useAVYRA();

  if (typeof document === 'undefined') return null;
  if (comboBanners.length === 0 && !radialCombo) return null;

  const matchedRadialGift = radialCombo
    ? GIFT_CATALOG.find((g) => g.id === radialCombo.giftId)
    : undefined;
  const canComboAfford =
    Boolean(matchedRadialGift) &&
    Boolean(radialCombo) &&
    preferences.coinBalance >= (radialCombo?.unitCoins ?? Infinity);

  const ringRadius = 31;
  const ringCircumference = 2 * Math.PI * ringRadius;

  const radialPriceSpec = radialCombo
    ? getGiftPriceDesignSpec(radialCombo.unitCoins)
    : undefined;

  return createPortal(
    <>
      {/* Lower-Left Slide-In Combo Banners */}
      {comboBanners.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed left-3 bottom-24 sm:bottom-8 z-[var(--z-toast)] flex flex-col gap-2 max-w-[76vw] sm:max-w-xs"
        >
          <AnimatePresence initial={false}>
            {comboBanners.map((banner) => {
              const priceSpec = getGiftPriceDesignSpec(banner.totalCoins);
              return (
                <motion.div
                  key={banner.key}
                  layout
                  initial={{ x: -84, opacity: 0, scale: 0.92 }}
                  animate={{ x: 0, opacity: 1, scale: 1 }}
                  exit={{ x: -54, opacity: 0, scale: 0.9 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                  style={{
                    borderColor: priceSpec.borderHex,
                    boxShadow: `0 8px 28px rgba(0,0,0,0.52), 0 0 18px ${priceSpec.glowRgba}`,
                  }}
                  className="flex items-center gap-2.5 pl-2.5 pr-3.5 py-1.5 rounded-full bg-black/80 backdrop-blur-md border"
                >
                  <div
                    className="w-8 h-8 rounded-full bg-white/10 border flex items-center justify-center shrink-0"
                    style={{ borderColor: priceSpec.accentHex }}
                  >
                    <GiftVectorEmblem
                      giftId={banner.giftId}
                      emoji={banner.giftEmoji}
                      size={26}
                      coinCost={banner.totalCoins}
                      showPrestigeHalo={priceSpec.band >= 3}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-extrabold text-white truncate">
                      @{banner.senderUsername}
                    </div>
                    <div
                      className="text-[10px] font-semibold truncate"
                      style={{ color: priceSpec.accentHex }}
                    >
                      {banner.giftName} → {banner.recipientName}
                    </div>
                  </div>

                  <motion.div
                    key={`${banner.key}-${banner.comboCount}`}
                    initial={{ scale: 1.5 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 18 }}
                    className="font-mono-num tabular-nums text-base sm:text-lg font-black italic text-[#FFD166] drop-shadow-[0_2px_8px_rgba(255,209,102,0.7)] shrink-0 pl-1"
                  >
                    ×{banner.comboCount}
                  </motion.div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Bottom-Right Floating 3-Second Radial Combo Button */}
      <AnimatePresence>
        {radialCombo && matchedRadialGift && canComboAfford && radialPriceSpec && (
          <motion.div
            key="radial-combo-wrapper"
            initial={{ scale: 0.55, opacity: 0, y: 18 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.65, opacity: 0, y: 12 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            className="fixed right-4 bottom-24 sm:bottom-8 z-[var(--z-toast)] flex flex-col items-center gap-1"
          >
            <button
              type="button"
              onClick={() => {
                triggerNepaliFolkHaptic('gift_send', preferences.hapticsEnabled);
                void sendGift({
                  gift: matchedRadialGift,
                  recipientName: radialCombo.recipientName,
                  recipientUsername: radialCombo.recipientUsername,
                  recipientGender: radialCombo.recipientGender,
                  liveSessionId: radialCombo.liveSessionId,
                  pkSide: radialCombo.pkSide,
                  quantity: 1,
                });
              }}
              aria-label={`Send combo ${radialCombo.giftName}`}
              style={{
                background: radialPriceSpec.ctaGradientCss,
                boxShadow: `0 10px 30px ${radialPriceSpec.glowRgba}`,
              }}
              className="relative w-[76px] h-[76px] rounded-full flex flex-col items-center justify-center cursor-pointer active:scale-90 transition-transform"
            >
              {/* Animated SVG Radial Countdown Stroke */}
              <svg
                width="76"
                height="76"
                viewBox="0 0 76 76"
                className="absolute inset-0 -rotate-90 pointer-events-none"
                aria-hidden="true"
              >
                <circle
                  cx="38"
                  cy="38"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="3.5"
                />
                <motion.circle
                  key={radialCombo.expiresAt}
                  cx="38"
                  cy="38"
                  r={ringRadius}
                  fill="none"
                  stroke="#FFD166"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: 0 }}
                  animate={{ strokeDashoffset: ringCircumference }}
                  transition={{
                    duration: radialCombo.durationMs / 1000,
                    ease: 'linear',
                  }}
                />
              </svg>

              <GiftVectorEmblem
                giftId={radialCombo.giftId}
                emoji={radialCombo.giftEmoji}
                size={28}
                coinCost={radialCombo.unitCoins}
              />
              <span
                className="text-[9px] font-black uppercase tracking-wider leading-none mt-0.5"
                style={{ color: radialPriceSpec.ctaTextHex }}
              >
                COMBO
              </span>
              <span className="font-mono-num tabular-nums text-[9px] font-extrabold text-[#FFD166] leading-tight">
                {radialCombo.unitCoins} 🪙
              </span>

              {radialCombo.comboCount >= 1 && (
                <motion.span
                  key={`badge-${radialCombo.comboCount}`}
                  initial={{ scale: 1.45 }}
                  animate={{ scale: 1 }}
                  className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full bg-[#FFD166] text-[#090612] font-mono-num tabular-nums text-[10px] font-black shadow"
                >
                  ×{radialCombo.comboCount}
                </motion.span>
              )}
            </button>

            <button
              type="button"
              onClick={() => giftAnimationEngine.dismissRadialCombo()}
              className="text-[9px] font-bold text-white/75 hover:text-white bg-black/50 px-2 py-0.5 rounded-full cursor-pointer"
            >
              Tap fast · Hide
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body
  );
};
