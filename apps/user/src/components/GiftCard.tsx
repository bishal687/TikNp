import React from 'react';
import { CalendarClock, Play, Send } from 'lucide-react';
import type { GiftItem } from '../types/AVYRA';
import {
  estimateGiftNpr,
  getAnimationTierMeta,
  getGiftAnimationTier,
  getGiftMetalTierTheme,
  getGiftPriceDesignSpec,
} from '../engine/businessRules';
import { translateCategory, useAVYRAI18n } from '../i18n/translations';
import { GiftVectorEmblem } from './GiftArtworkEmblems';
import { getGiftAnimationMeta } from './GiftVisualDesigns';

export interface GiftCardProps {
  gift: GiftItem;
  variant?: 'compact' | 'detailed';
  selected?: boolean;
  onSelect?: (gift: GiftItem) => void;
  onPreviewFx?: (gift: GiftItem) => void;
  onSchedule?: (gift: GiftItem) => void;
  onSend?: (gift: GiftItem) => void;
}

/**
 * Reusable GiftCard that dynamically styles border and multi-stop background gradient
 * themes across Bronze (1–49), Silver (50–199), Gold (200–799), and Platinum (800–2,000)
 * price tiers while preserving high-contrast legible coin & NPR pricing.
 */
export const GiftCard: React.FC<GiftCardProps> = ({
  gift,
  variant = 'compact',
  selected = false,
  onSelect,
  onPreviewFx,
  onSchedule,
  onSend,
}) => {
  const { t } = useAVYRAI18n();
  const metalTheme = getGiftMetalTierTheme(gift.coinCost);
  const priceSpec = getGiftPriceDesignSpec(gift.coinCost);
  const gTier = gift.animationTier ?? getGiftAnimationTier(gift.coinCost);
  const nprVal = gift.nprApprox ?? estimateGiftNpr(gift.coinCost);

  const isHigherTier =
    metalTheme.tierName === 'Gold' || metalTheme.tierName === 'Platinum';
  const shakeDelayStyle = isHigherTier
    ? ({ '--gift-shake-delay': `${(gift.coinCost * 13) % 1600}ms` } as React.CSSProperties)
    : undefined;

  const rarityPill = (
    <span
      data-gift-rarity-pill={metalTheme.rarityLabel.toLowerCase()}
      className="mt-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide border backdrop-blur-sm relative z-[1] whitespace-nowrap"
      style={{
        backgroundColor: metalTheme.rarityPillBg,
        borderColor: metalTheme.rarityPillBorder,
        color: metalTheme.rarityPillText,
      }}
    >
      {metalTheme.rarityLabel}
    </span>
  );

  const borderFoilOverlay = (
    <span aria-hidden="true" className="gift-border-foil-mask">
      <span className="gift-border-foil-orbit" />
      <span className="gift-border-foil-beam" />
    </span>
  );

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={() => onSelect?.(gift)}
        data-gift-id={gift.id}
        data-gift-tier={metalTheme.tierName.toLowerCase()}
        data-selected={selected ? 'true' : 'false'}
        style={{
          ...shakeDelayStyle,
          background: selected
            ? metalTheme.selectedBackgroundGradient
            : metalTheme.backgroundGradient,
          borderColor: selected ? metalTheme.selectedBorderColor : metalTheme.borderColor,
          boxShadow: selected ? metalTheme.selectedShadowCss : metalTheme.shadowCss,
        }}
        className={`gift-card-prestige ${
          metalTheme.hasMetallicSheen ? 'gift-card-foil' : ''
        } ${isHigherTier ? 'gift-spice-shake' : ''} relative p-2.5 pt-6 rounded-2xl border-[1.5px] text-center cursor-pointer flex flex-col items-center min-h-[126px] ${
          selected ? 'scale-[1.03]' : ''
        }`}
      >
        {borderFoilOverlay}
        <span
          className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase tracking-wider z-[1]"
          style={{
            backgroundColor: metalTheme.badgeBg,
            color: metalTheme.badgeText,
          }}
        >
          {metalTheme.tierName}
        </span>
        <span
          className="absolute top-1.5 right-1.5 text-[8px] font-mono-num tabular-nums font-bold z-[1]"
          style={{ color: metalTheme.accentTextHex }}
        >
          T{gTier}
        </span>

        <div
          className="w-11 h-11 rounded-xl border flex items-center justify-center relative z-[1]"
          style={{
            background: metalTheme.iconPlateBg,
            borderColor: metalTheme.iconPlateBorder,
          }}
        >
          <GiftVectorEmblem
            giftId={gift.id}
            emoji={gift.emoji}
            size={34}
            coinCost={gift.coinCost}
            showPrestigeHalo={selected || metalTheme.hasDiamondHalo || priceSpec.hasHaloFrame}
          />
        </div>
        {rarityPill}
        <div className="mt-1 font-semibold text-[11px] text-white truncate w-full relative z-[1]">
          {gift.name}
        </div>
        <div className="mt-0.5 font-mono-num tabular-nums text-[11px] font-extrabold text-[#FFD166] inline-flex items-center gap-0.5 relative z-[1]">
          <span>🪙</span>
          <span>{gift.coinCost.toLocaleString()}</span>
        </div>
        <div className="font-mono-num tabular-nums text-[9px] text-white/75 relative z-[1]">
          ≈ NPR {nprVal.toLocaleString()}
        </div>
      </button>
    );
  }

  const meta = getGiftAnimationMeta(gift.id);
  const tierMeta = getAnimationTierMeta(gTier);
  const isShortEligible = gift.coinCost < 100;

  return (
    <div
      data-gift-id={gift.id}
      data-gift-tier={metalTheme.tierName.toLowerCase()}
      style={{
        ...shakeDelayStyle,
        background: metalTheme.backgroundGradient,
        borderColor: metalTheme.borderColor,
        boxShadow: metalTheme.shadowCss,
      }}
      className={`gift-card-prestige ${
        metalTheme.hasMetallicSheen ? 'gift-card-foil' : ''
      } ${isHigherTier ? 'gift-spice-shake' : ''} rounded-3xl border-[1.5px] p-4 flex flex-col justify-between gap-3`}
    >
      {borderFoilOverlay}
      <div className="space-y-2.5 relative z-[1]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex flex-col items-center shrink-0">
              <div
                className="w-13 h-13 rounded-2xl border flex items-center justify-center"
                style={{
                  background: metalTheme.iconPlateBg,
                  borderColor: metalTheme.iconPlateBorder,
                  boxShadow: `0 0 16px ${priceSpec.glowRgba}`,
                }}
              >
                <GiftVectorEmblem
                  giftId={gift.id}
                  emoji={gift.emoji}
                  size={38}
                  coinCost={gift.coinCost}
                  showPrestigeHalo={metalTheme.hasDiamondHalo || priceSpec.band >= 4}
                />
              </div>
              {rarityPill}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-display text-sm font-extrabold text-white truncate">
                  {gift.name}
                </span>
                <span
                  className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider"
                  style={{
                    backgroundColor: metalTheme.badgeBg,
                    color: metalTheme.badgeText,
                  }}
                >
                  {metalTheme.tierName} · T{gTier}
                </span>
              </div>
              <div className="text-[11px] text-white/75 truncate">
                {translateCategory(gift.category, t)} ·{' '}
                <span className={isShortEligible ? 'text-[#25F4EE]' : 'text-[#FFD166]'}>
                  {isShortEligible ? 'Short & LIVE' : 'LIVE Only'}
                </span>
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="font-mono-num tabular-nums text-xs font-extrabold text-[#FFD166]">
              {gift.coinCost.toLocaleString()} 🪙
            </div>
            <div className="font-mono-num tabular-nums text-[10px] text-white/75">
              ≈ NPR {nprVal.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Per-Gift Screen Animation Choreography Spec */}
        <div
          className="px-3 py-2 rounded-2xl bg-black/35 border space-y-1.5"
          style={{ borderColor: metalTheme.borderColor }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-[11px] font-bold truncate"
              style={{ color: metalTheme.accentTextHex }}
            >
              🎬 {meta.choreographyTitle}
            </span>
            <span className="text-[10px] font-semibold text-white/75 shrink-0 font-mono-num tabular-nums">
              {tierMeta.coinRangeLabel}
            </span>
          </div>
          <p className="text-[11px] text-white/75 leading-snug line-clamp-1">
            {meta.screenPathLabel}
          </p>
          {meta.fxTags.length > 0 && (
            <div className="flex items-center gap-1 flex-wrap">
              {meta.fxTags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-semibold text-white/85"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {gift.description && (
          <p className="text-xs text-white/75 leading-relaxed line-clamp-2">
            {gift.description}
          </p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 relative z-[1]">
        <button
          type="button"
          onClick={() => onPreviewFx?.(gift)}
          className="min-h-[44px] rounded-xl bg-black/40 hover:border-[#25F4EE] border border-white/15 text-[#25F4EE] text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
        >
          <Play size={11} /> Screen FX
        </button>
        <button
          type="button"
          onClick={() => onSchedule?.(gift)}
          className="min-h-[44px] rounded-xl bg-black/40 hover:border-[#9B5DE5] border border-white/15 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
        >
          <CalendarClock size={11} /> Schedule
        </button>
        <button
          type="button"
          onClick={() => onSend?.(gift)}
          style={{
            background: priceSpec.ctaGradientCss,
            color: priceSpec.ctaTextHex,
            boxShadow: `0 4px 14px ${priceSpec.glowRgba}`,
          }}
          className="min-h-[44px] rounded-xl text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
        >
          <Send size={11} /> Send
        </button>
      </div>
    </div>
  );
};
