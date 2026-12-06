import React, { useId } from 'react';
import { getGiftPriceDesignSpec } from '../engine/businessRules';

export interface GiftVectorEmblemProps {
  giftId?: string;
  emoji?: string;
  size?: number;
  coinCost?: number;
  showPrestigeHalo?: boolean;
  className?: string;
}

/**
 * Bespoke crisp multi-layer SVG artwork for ALL 55 gifts in AVYRA's catalog.
 * Uses React `useId()` to isolate SVG `<defs>` gradient/filter IDs across multiple
 * cards on screen, and layers price-calibrated halos & speculars for higher-value gifts.
 */
export const GiftVectorEmblem: React.FC<GiftVectorEmblemProps> = ({
  giftId,
  emoji = '🎁',
  size = 40,
  coinCost,
  showPrestigeHalo = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '_');
  const s = size;
  const g1 = `${uid}_g1`;
  const g2 = `${uid}_g2`;

  const priceSpec = coinCost ? getGiftPriceDesignSpec(coinCost) : null;

  const renderSvg = (): React.ReactNode => {
    switch (giftId) {
      // =========================================================================
      // TIER 1: 1–20 COINS (14 gifts)
      // =========================================================================
      case 'g_rose':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="16" y1="10" x2="48" y2="42" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FF5E8E" />
                <stop offset="55%" stopColor="#E11D48" />
                <stop offset="100%" stopColor="#881337" />
              </linearGradient>
              <linearGradient id={g2} x1="20" y1="36" x2="44" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#22C55E" />
                <stop offset="100%" stopColor="#14532D" />
              </linearGradient>
            </defs>
            <path d="M32 34V57" stroke="#16A34A" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M32 45C24 41 18 43 16 48C22 50 28 49 32 45Z" fill={`url(#${g2})`} />
            <path d="M32 41C40 37 46 39 48 44C42 46 36 45 32 41Z" fill="#22C55E" />
            <path
              d="M32 10C22 10 15 18 16 27C17 35 24 39 32 39C40 39 47 35 48 27C49 18 42 10 32 10Z"
              fill={`url(#${g1})`}
              stroke="#FDA4AF"
              strokeWidth="1.2"
            />
            <path d="M22 22C24 16 30 14 35 16C39 18 41 24 36 28C31 32 25 29 24 24" stroke="#FFE4E6" strokeWidth="1.8" strokeLinecap="round" opacity="0.82" />
            <circle cx="32" cy="23" r="3.4" fill="#FFD166" />
            <circle cx="25" cy="18" r="1.4" fill="#FFFFFF" opacity="0.85" />
          </svg>
        );

      case 'g_chiya':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="16" y1="24" x2="44" y2="48" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFF7ED" />
                <stop offset="100%" stopColor="#E2D2C0" />
              </linearGradient>
            </defs>
            <path d="M23 19C21 15 24 12 22 8M31 18C29 14 32 10 30 6M39 19C37 15 40 12 38 8" stroke="#FFD166" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
            <ellipse cx="30" cy="49" rx="20" ry="5" fill="#78350F" stroke="#F59E0B" strokeWidth="1.4" />
            <path d="M16 25H44V35C44 43 38 48 30 48C22 48 16 43 16 35V25Z" fill={`url(#${g1})`} stroke="#F59E0B" strokeWidth="1.5" />
            <path d="M44 28H49C52 28 53 31 53 34C53 37 50 40 46 40H43" stroke="#FFF7ED" strokeWidth="3" strokeLinecap="round" />
            <path d="M17 31H43V35H17V31Z" fill="#D97706" opacity="0.85" />
            <ellipse cx="30" cy="25" rx="14" ry="4" fill="#B45309" stroke="#FDE68A" strokeWidth="1.2" />
            <path d="M24 25C27 23.5 33 26.5 36 25" stroke="#FEF3C7" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        );

      case 'g_ice_cream':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="22" y1="32" x2="42" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#92400E" />
              </linearGradient>
            </defs>
            <path d="M21 33L32 57L43 33H21Z" fill={`url(#${g1})`} stroke="#FDE68A" strokeWidth="1.2" />
            <path d="M25 38L36 47M27 45L35 38" stroke="#78350F" strokeWidth="1.2" opacity="0.7" />
            <circle cx="25" cy="28" r="8.5" fill="#6EE7B7" />
            <circle cx="39" cy="28" r="8.5" fill="#FDE68A" />
            <circle cx="32" cy="19" r="9.5" fill="#34D399" stroke="#ECFDF5" strokeWidth="1.2" />
            <circle cx="32" cy="10" r="3.2" fill="#F23868" />
            <circle cx="29" cy="17" r="1.4" fill="#FFFFFF" opacity="0.9" />
            <circle cx="36" cy="21" r="1.2" fill="#92400E" opacity="0.75" />
          </svg>
        );

      case 'g_heart_me':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="12" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FF5E97" />
                <stop offset="60%" stopColor="#F23868" />
                <stop offset="100%" stopColor="#9D174D" />
              </linearGradient>
            </defs>
            <path
              d="M32 53C32 53 11 40 11 24C11 17 16.5 12 23 12C27.2 12 30.2 14.2 32 17.4C33.8 14.2 36.8 12 41 12C47.5 12 53 17 53 24C53 40 32 53 32 53Z"
              fill={`url(#${g1})`}
              stroke="#FFD166"
              strokeWidth="2.2"
            />
            <path d="M25 29H39M32 22V36" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
            <circle cx="21" cy="19" r="2" fill="#FFF1F2" opacity="0.85" />
          </svg>
        );

      case 'g_gg_pulse':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#25F4EE" />
                <stop offset="100%" stopColor="#6366F1" />
              </linearGradient>
            </defs>
            <polygon points="32,7 53,19 53,45 32,57 11,45 11,19" fill="#0F172A" stroke={`url(#${g1})`} strokeWidth="2.6" />
            <path d="M35 15L21 35H31L28 49L44 28H33L35 15Z" fill="#FFD166" stroke="#FFFFFF" strokeWidth="1.1" strokeLinejoin="round" />
          </svg>
        );

      case 'g_paper_plane':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <path d="M7 51C14 45 20 42 25 38" stroke="#25F4EE" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="4 4" />
            <path d="M55 11L9 29L27 36L55 11Z" fill="#38BDF8" />
            <path d="M55 11L27 36L35 53L55 11Z" fill="#25F4EE" />
            <path d="M27 36L31 46L37 40L27 36Z" fill="#0369A1" />
          </svg>
        );

      case 'g_momo':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="12" y1="36" x2="52" y2="54" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#E3B76B" />
                <stop offset="100%" stopColor="#9A6826" />
              </linearGradient>
            </defs>
            <path d="M22 15C20 12 23 9 21 6M32 14C30 10 33 7 31 4M42 15C40 12 43 9 41 6" stroke="#FFE4B5" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
            <ellipse cx="32" cy="36" rx="21" ry="8" fill="#4D7C0F" stroke="#FDE68A" strokeWidth="2" />
            {/* 3 Pleated momos */}
            <ellipse cx="23" cy="33" rx="8" ry="6.5" fill="#FFF4DF" stroke="#D6B484" strokeWidth="1.2" />
            <ellipse cx="41" cy="33" rx="8" ry="6.5" fill="#FFF4DF" stroke="#D6B484" strokeWidth="1.2" />
            <ellipse cx="32" cy="29" rx="9" ry="7.2" fill="#FFFBEB" stroke="#D6B484" strokeWidth="1.2" />
            <path d="M29 24L32 22L35 24" stroke="#C29B61" strokeWidth="1.6" strokeLinecap="round" />
            {/* Bamboo steamer base */}
            <path d="M11 36V47C11 52 20 55 32 55C44 55 53 52 53 47V36" fill={`url(#${g1})`} stroke="#FDE68A" strokeWidth="1.4" />
            {/* Small red jhol cup */}
            <circle cx="50" cy="49" r="7" fill="#1E1B4B" stroke="#FFD166" strokeWidth="1.4" />
            <circle cx="50" cy="49" r="4.5" fill="#EF4444" />
          </svg>
        );

      case 'g_finger_heart':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <path d="M36 23C36 18.5 39.5 16 42.5 16C45 16 47 17.8 47 20.5C47 25 36 31 36 31C36 31 25 25 25 20.5C25 17.8 27 16 29.5 16C32.5 16 36 18.5 36 23Z" fill="#FF3B7F" stroke="#FFE4E6" strokeWidth="1.4" />
            <path d="M24 39L32 28L38 31L33 41L41 37C43 36 45 38 43 41L36 52H22V42L24 39Z" fill="#FDE68A" stroke="#F59E0B" strokeWidth="1.5" strokeLinejoin="round" />
            <circle cx="17" cy="20" r="2" fill="#FFD166" />
            <circle cx="51" cy="22" r="2" fill="#25F4EE" />
          </svg>
        );

      case 'g_love_heart':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="14" y1="12" x2="50" y2="52" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FF7AA2" />
                <stop offset="50%" stopColor="#F23868" />
                <stop offset="100%" stopColor="#BE123C" />
              </linearGradient>
            </defs>
            <path
              d="M32 54C32 54 10 40 10 23.5C10 16.2 16 11 23 11C27.2 11 30.4 13.4 32 16.8C33.6 13.4 36.8 11 41 11C48 11 54 16.2 54 23.5C54 40 32 54 32 54Z"
              fill={`url(#${g1})`}
              stroke="#FFC2D4"
              strokeWidth="2"
            />
            <path d="M20 21C20 18 23 16 26 17" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
            <circle cx="49" cy="14" r="2.2" fill="#FFD166" />
            <circle cx="14" cy="43" r="1.8" fill="#25F4EE" />
          </svg>
        );

      case 'g_friendship_band':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <circle cx="32" cy="32" r="19" stroke="#DC2626" strokeWidth="5.5" />
            <circle cx="32" cy="32" r="19" stroke="#FFD166" strokeWidth="1.6" strokeDasharray="4 4" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <circle
                  key={deg}
                  cx={32 + Math.cos(rad) * 19}
                  cy={32 + Math.sin(rad) * 19}
                  r="4"
                  fill={deg % 90 === 0 ? '#FFD166' : '#78350F'}
                  stroke="#FEF3C7"
                  strokeWidth="1"
                />
              );
            })}
            <circle cx="32" cy="32" r="7.5" fill="#1E1B4B" stroke="#FFD166" strokeWidth="2" />
            <path d="M28 32L31 35L36 29" stroke="#25F4EE" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );

      case 'g_boba':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <line x1="37" y1="8" x2="32" y2="30" stroke="#F23868" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M20 22H44L41 53H23L20 22Z" fill="#6EE7B7" stroke="#FFFFFF" strokeWidth="1.6" />
            <path d="M18 22C18 16 24 13 32 13C40 13 46 16 46 22H18Z" fill="#ECFDF5" opacity="0.92" />
            <circle cx="27" cy="46" r="2.7" fill="#1E1B4B" />
            <circle cx="33" cy="47" r="2.7" fill="#1E1B4B" />
            <circle cx="37" cy="43" r="2.6" fill="#1E1B4B" />
            <circle cx="29" cy="40" r="2.3" fill="#1E1B4B" />
          </svg>
        );

      case 'g_selroti':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <ellipse cx="32" cy="47" rx="24" ry="8" fill="#B45309" stroke="#FFD166" strokeWidth="1.8" />
            <ellipse cx="30" cy="38" rx="15" ry="7.5" fill="none" stroke="#F59E0B" strokeWidth="6" />
            <ellipse cx="30" cy="32" rx="14" ry="7" fill="none" stroke="#FBBF24" strokeWidth="5.5" />
            <ellipse cx="30" cy="26" rx="13" ry="6.2" fill="none" stroke="#FDE68A" strokeWidth="4.5" />
            <circle cx="48" cy="45" r="6" fill="#78350F" stroke="#FFD166" strokeWidth="1.3" />
            <circle cx="48" cy="45" r="3.8" fill="#EF4444" />
            <circle cx="15" cy="18" r="2" fill="#FFD166" />
          </svg>
        );

      case 'g_laphing':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <path d="M12 31H52C52 44 43 52 32 52C21 52 12 44 12 31Z" fill="#1E1B4B" stroke="#EF4444" strokeWidth="2" />
            <ellipse cx="32" cy="31" rx="20" ry="7" fill="#DC2626" stroke="#F97316" strokeWidth="1.5" />
            <ellipse cx="25" cy="30" rx="5.5" ry="3.5" fill="#FACC15" />
            <ellipse cx="34" cy="29" rx="5.5" ry="3.5" fill="#FDE047" />
            <ellipse cx="40" cy="32" rx="5" ry="3" fill="#FACC15" />
            <path d="M22 22C26 17 31 19 35 16" stroke="#EF4444" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="46" cy="17" r="2.2" fill="#FF7B54" />
            <circle cx="18" cy="19" r="1.8" fill="#FFD166" />
          </svg>
        );

      case 'g_perfume':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="18" y1="24" x2="46" y2="54" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#F0ABFC" />
                <stop offset="55%" stopColor="#A855F7" />
                <stop offset="100%" stopColor="#4C1D95" />
              </linearGradient>
            </defs>
            <rect x="27" y="10" width="10" height="8" rx="2" fill="#FFD166" />
            <rect x="24" y="18" width="16" height="6" rx="2" fill="#F59E0B" />
            <polygon points="20,24 44,24 50,36 44,54 20,54 14,36" fill={`url(#${g1})`} stroke="#FAE8FF" strokeWidth="1.6" />
            <path d="M25 30L39 48M22 38L33 50" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.45" />
            <circle cx="11" cy="18" r="2.2" fill="#FFD166" />
            <circle cx="53" cy="17" r="2" fill="#E879F9" />
            <circle cx="51" cy="26" r="1.5" fill="#FFFFFF" />
          </svg>
        );

      // =========================================================================
      // TIER 2 (SHORT FEED <100): 25–99 COINS (14 gifts)
      // =========================================================================
      case 'g_marigold':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <path d="M12 13C15 39 24 48 32 48C40 48 49 39 52 13" stroke="#B91C1C" strokeWidth="3" strokeLinecap="round" />
            {[
              [14, 18, '#FBBF24'],
              [18, 30, '#F97316'],
              [24, 41, '#FBBF24'],
              [32, 46, '#F59E0B'],
              [40, 41, '#F97316'],
              [46, 30, '#FBBF24'],
              [50, 18, '#F97316'],
            ].map(([cx, cy, col], i) => (
              <circle key={i} cx={cx as number} cy={cy as number} r="6.2" fill={col as string} stroke="#FEF3C7" strokeWidth="1.3" />
            ))}
            <path d="M32 51L28 59H36L32 51Z" fill="#DC2626" stroke="#FFD166" strokeWidth="1" />
          </svg>
        );

      case 'g_khukuri':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="10" y1="14" x2="54" y2="50" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="100%" stopColor="#94A3B8" />
              </linearGradient>
            </defs>
            {/* Left blade */}
            <path d="M12 48L20 40M19 41C28 31 38 20 51 12C49 23 40 31 24 43Z" fill={`url(#${g1})`} stroke="#38BDF8" strokeWidth="1.4" />
            <path d="M11 49L20 40" stroke="#78350F" strokeWidth="4.5" strokeLinecap="round" />
            {/* Right blade */}
            <path d="M52 48L44 40M45 41C36 31 26 20 13 12C15 23 24 31 40 43Z" fill={`url(#${g1})`} stroke="#38BDF8" strokeWidth="1.4" />
            <path d="M53 49L44 40" stroke="#78350F" strokeWidth="4.5" strokeLinecap="round" />
            {/* Center crest */}
            <polygon points="32,24 37,31 32,38 27,31" fill="#FFD166" stroke="#FFFFFF" strokeWidth="1.2" />
          </svg>
        );

      case 'g_yomari':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <ellipse cx="32" cy="45" rx="22" ry="9" fill="#15803D" stroke="#FFD166" strokeWidth="1.8" />
            <path d="M17 39C18 30 24 23 28 21C32 23 35 30 33 39C31 42 20 42 17 39Z" fill="#FFFBEB" stroke="#D97706" strokeWidth="1.4" />
            <path d="M31 39C32 28 38 20 42 18C46 21 48 29 46 39C44 42 33 42 31 39Z" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.4" />
            <circle cx="38" cy="33" r="3" fill="#78350F" />
            <path d="M26 14C24 11 27 8 25 5M39 13C37 10 40 7 38 4" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
          </svg>
        );

      case 'g_shooting_star':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <path d="M9 50L38 24M16 54L41 31M7 42L32 19" stroke="#38BDF8" strokeWidth="2.6" strokeLinecap="round" opacity="0.88" />
            <path d="M44 10L47.5 19L56.5 20L49.5 26L51.5 35L44 30.4L36.5 35L38.5 26L31.5 20L40.5 19L44 10Z" fill="#FFD166" stroke="#FFFBEB" strokeWidth="1.3" />
          </svg>
        );

      case 'g_teej_madal':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <ellipse cx="14" cy="36" rx="5" ry="11" fill="#1E1B4B" stroke="#FFD166" strokeWidth="2" />
            <path d="M14 25L34 21L50 26V44L34 49L14 47V25Z" fill="#991B1B" stroke="#FFD166" strokeWidth="1.6" />
            <ellipse cx="50" cy="35" rx="5" ry="9.5" fill="#FDE68A" stroke="#78350F" strokeWidth="1.6" />
            <circle cx="50" cy="35" r="4" fill="#1E1B4B" />
            <path d="M22 24V47M30 22V48M39 23V47" stroke="#FEF3C7" strokeWidth="1.6" />
            <circle cx="23" cy="14" r="5" stroke="#22C55E" strokeWidth="2.4" />
            <circle cx="29" cy="14" r="5" stroke="#FFD166" strokeWidth="2.2" />
          </svg>
        );

      case 'g_flying_kiss':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="12" y1="26" x2="46" y2="48" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FF4D88" />
                <stop offset="100%" stopColor="#BE123C" />
              </linearGradient>
            </defs>
            <path d="M12 37C17 29 24 27 29 31C34 27 41 29 46 37C38 46 20 46 12 37Z" fill={`url(#${g1})`} stroke="#FECDD3" strokeWidth="1.5" />
            <path d="M15 37C23 39 35 39 43 37" stroke="#881337" strokeWidth="2" strokeLinecap="round" />
            <path d="M46 21C46 17.5 49 15.5 51.5 15.5C53.5 15.5 55 17 55 19C55 23 46 28 46 28C46 28 37 23 37 19C37 17 38.5 15.5 40.5 15.5C43 15.5 46 17.5 46 21Z" fill="#FFD166" />
            <circle cx="20" cy="20" r="2.2" fill="#FF8FB1" />
          </svg>
        );

      case 'g_dhaka':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <path d="M15 38L18 19L33 15L47 22L49 38H15Z" fill="#7C1D3A" stroke="#FFD166" strokeWidth="1.8" />
            <path d="M21 25L26 20L31 25L26 30Z" fill="#25F4EE" />
            <path d="M34 24L39 19L44 24L39 29Z" fill="#FFD166" />
            <path d="M13 38H51V45H13V38Z" fill="#FFD166" stroke="#78350F" strokeWidth="1.4" />
            <path d="M15 38L21 31L27 38L32 29L37 38L43 31L49 38" stroke="#FFD166" strokeWidth="2.2" fill="#F59E0B" />
            <circle cx="32" cy="41.5" r="2.4" fill="#F23868" />
            <circle cx="21" cy="41.5" r="2" fill="#25F4EE" />
            <circle cx="43" cy="41.5" r="2" fill="#25F4EE" />
          </svg>
        );

      case 'g_holi_abir':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <circle cx="44" cy="18" r="8" fill="#F23868" opacity="0.85" />
            <circle cx="51" cy="27" r="6" fill="#25F4EE" opacity="0.85" />
            <circle cx="37" cy="14" r="5" fill="#FFD166" opacity="0.9" />
            <circle cx="53" cy="16" r="4" fill="#A855F7" opacity="0.9" />
            <rect x="13" y="34" width="28" height="10" rx="4" transform="rotate(-32 13 34)" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.5" />
            <path d="M35 23L42 19L44 22L37 26Z" fill="#FFD166" />
            <path d="M11 49L18 44" stroke="#25F4EE" strokeWidth="3.5" strokeLinecap="round" />
          </svg>
        );

      case 'g_scooter':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <circle cx="18" cy="45" r="8" fill="#0B111E" stroke="#FF7B54" strokeWidth="2.6" />
            <circle cx="46" cy="45" r="8" fill="#0B111E" stroke="#25F4EE" strokeWidth="2.6" />
            <path d="M14 38C14 33 21 31 28 33L37 35L40 22H45L47 36C49 38 49 42 46 43H16C13 42 13 40 14 38Z" fill="#FF7B54" stroke="#FED7AA" strokeWidth="1.2" />
            <rect x="20" y="29" width="12" height="4" rx="2" fill="#1E293B" />
            <circle cx="45" cy="24" r="3.4" fill="#FFD166" />
            <path d="M5 45H11" stroke="#25F4EE" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        );

      case 'g_lantern':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <radialGradient id={g1} cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="55%" stopColor="#FB923C" />
                <stop offset="100%" stopColor="#C2410C" />
              </radialGradient>
            </defs>
            <line x1="32" y1="6" x2="32" y2="14" stroke="#FFD166" strokeWidth="2.2" />
            <rect x="24" y="13" width="16" height="5" rx="2" fill="#78350F" stroke="#FFD166" strokeWidth="1.2" />
            <ellipse cx="32" cy="31" rx="14" ry="15" fill={`url(#${g1})`} stroke="#FDE68A" strokeWidth="1.6" />
            <path d="M32 16V46M25 18C22 25 22 37 25 44M39 18C42 25 42 37 39 44" stroke="#78350F" strokeWidth="1.2" opacity="0.55" />
            <rect x="25" y="45" width="14" height="4" rx="1.5" fill="#78350F" />
            <path d="M32 49V57M29 50L28 56M35 50L36 56" stroke="#FFD166" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );

      case 'g_tihar_diyo':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <circle cx="32" cy="40" r="20" fill="#2E1065" stroke="#FFD166" strokeWidth="1.8" strokeDasharray="5 3" />
            <circle cx="32" cy="40" r="14" fill="#9F1239" stroke="#25F4EE" strokeWidth="1.4" />
            <path d="M18 39H46C45 46 39 50 32 50C25 50 19 46 18 39Z" fill="#D97706" stroke="#FDE68A" strokeWidth="1.4" />
            <path d="M32 14C36 20 37 26 32 30C27 26 28 20 32 14Z" fill="#FFD166" />
            <path d="M32 19C34 23 34 26 32 28C30 26 30 23 32 19Z" fill="#FFFBEB" />
          </svg>
        );

      case 'g_trophy':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="20" y1="14" x2="44" y2="48" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="55%" stopColor="#FFD166" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
            </defs>
            <path d="M20 14H44V26C44 33 39 38 32 38C25 38 20 33 20 26V14Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.3" />
            <path d="M20 17H13C13 24 16 28 20 28M44 17H51C51 24 48 28 44 28" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
            <rect x="29" y="38" width="6" height="8" fill="#F59E0B" />
            <rect x="21" y="46" width="22" height="6" rx="2" fill="#92400E" stroke="#FFD166" strokeWidth="1.4" />
            <path d="M32 19L34 23L38 23.5L35 26.5L35.8 30.5L32 28.5L28.2 30.5L29 26.5L26 23.5L30 23L32 19Z" fill="#FFFBEB" />
          </svg>
        );

      case 'g_bouquet':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <path d="M20 30L32 54L44 30H20Z" fill="#9D174D" stroke="#FFD166" strokeWidth="1.6" />
            <path d="M26 36H38" stroke="#FFD166" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="24" cy="24" r="7" fill="#F23868" />
            <circle cx="40" cy="24" r="7" fill="#FB7185" />
            <circle cx="32" cy="18" r="8" fill="#FF3B7F" stroke="#FFF1F2" strokeWidth="1.3" />
            <circle cx="32" cy="28" r="5" fill="#F43F5E" />
          </svg>
        );

      case 'g_love_letter':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <rect x="10" y="21" width="44" height="29" rx="5" fill="#FFF1F2" stroke="#F23868" strokeWidth="2" />
            <path d="M11 22L32 37L53 22" stroke="#F43F5E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="32" cy="36" r="6" fill="#E11D48" stroke="#FFD166" strokeWidth="1.5" />
            <path d="M32 14L35 17L32 20L29 17Z" fill="#FFD166" />
          </svg>
        );

      // =========================================================================
      // TIER 2 (LIVE INTERACTIVE AR): 100–199 COINS (7 gifts)
      // =========================================================================
      case 'g_sarangi':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="18" y1="12" x2="42" y2="54" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#D97706" />
                <stop offset="100%" stopColor="#78350F" />
              </linearGradient>
            </defs>
            <path d="M28 11H36V23L41 29V49C41 53 23 53 23 49V29L28 23V11Z" fill={`url(#${g1})`} stroke="#FFD166" strokeWidth="1.6" />
            <ellipse cx="32" cy="40" rx="5" ry="7" fill="#1E1B4B" stroke="#FDE68A" strokeWidth="1.2" />
            <line x1="30" y1="14" x2="30" y2="48" stroke="#FEF3C7" strokeWidth="1" />
            <line x1="34" y1="14" x2="34" y2="48" stroke="#FEF3C7" strokeWidth="1" />
            <line x1="12" y1="45" x2="52" y2="27" stroke="#A78BFA" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M47 13V21L52 19V11L47 13Z" fill="#25F4EE" />
          </svg>
        );

      case 'g_confetti_blast':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <path d="M12 52L21 25L39 43L12 52Z" fill="#F23868" stroke="#FFD166" strokeWidth="1.8" />
            <path d="M18 35L29 46" stroke="#FFD166" strokeWidth="2.5" />
            <path d="M35 24C41 18 46 19 52 14" stroke="#25F4EE" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M38 33C45 31 50 33 55 29" stroke="#FFD166" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="32" cy="14" r="3" fill="#FFD166" />
            <rect x="44" y="21" width="5" height="5" rx="1" transform="rotate(22 44 21)" fill="#A855F7" />
            <circle cx="51" cy="39" r="2.6" fill="#22C55E" />
          </svg>
        );

      case 'g_tika_jamara':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <circle cx="32" cy="34" r="22" fill="#92400E" stroke="#FFD166" strokeWidth="2.4" />
            <circle cx="32" cy="34" r="17" fill="#78350F" />
            <circle cx="25" cy="34" r="7" fill="#E11D48" stroke="#FECDD3" strokeWidth="1.4" />
            <path d="M35 39C35 28 38 22 42 18M38 40C40 31 44 25 48 22M33 39C32 30 34 24 37 19" stroke="#4ADE80" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="32" cy="18" r="4" fill="#FFD166" />
          </svg>
        );

      case 'g_chhath_arghya':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <circle cx="32" cy="24" r="11" fill="#FFD166" stroke="#F97316" strokeWidth="2" />
            <path d="M32 7V11M18 14L21 17M46 14L43 17M13 25H17M47 25H51" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M13 40H51L44 50H20L13 40Z" fill="#D97706" stroke="#FEF3C7" strokeWidth="1.6" />
            <circle cx="26" cy="38" r="4" fill="#B45309" stroke="#FDE68A" strokeWidth="1" />
            <circle cx="35" cy="37" r="4.5" fill="#F59E0B" />
            <path d="M10 55C18 52 25 57 32 54C39 51 46 57 54 54" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        );

      case 'g_damaru_trishul':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <line x1="32" y1="10" x2="32" y2="55" stroke="#FFD166" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M21 14C20 22 25 27 32 27C39 27 44 22 43 14" stroke="#FFD166" strokeWidth="2.8" strokeLinecap="round" />
            <polygon points="32,6 35,14 29,14" fill="#FEF08A" />
            <path d="M22 33L42 43L42 33L22 43Z" fill="#991B1B" stroke="#FFD166" strokeWidth="1.6" strokeLinejoin="round" />
            <circle cx="19" cy="46" r="2.5" fill="#A78BFA" />
            <circle cx="45" cy="46" r="2.5" fill="#A78BFA" />
          </svg>
        );

      case 'g_sunglasses_ar':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <rect x="7" y="23" width="22" height="16" rx="4.5" fill="#0F172A" stroke="#25F4EE" strokeWidth="2.5" />
            <rect x="35" y="23" width="22" height="16" rx="4.5" fill="#0F172A" stroke="#F23868" strokeWidth="2.5" />
            <path d="M29 29H35" stroke="#FFD166" strokeWidth="3" strokeLinecap="round" />
            <path d="M12 27L21 35M40 27L49 35" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
          </svg>
        );

      case 'g_dj_booth':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <rect x="7" y="24" width="50" height="26" rx="6" fill="#131026" stroke="#25F4EE" strokeWidth="2" />
            <circle cx="20" cy="37" r="8" fill="#090612" stroke="#F23868" strokeWidth="2.2" />
            <circle cx="20" cy="37" r="2.4" fill="#FFD166" />
            <circle cx="44" cy="37" r="8" fill="#090612" stroke="#25F4EE" strokeWidth="2.2" />
            <circle cx="44" cy="37" r="2.4" fill="#FFD166" />
            <path d="M28 19V12M32 19V9M36 19V14" stroke="#B388FF" strokeWidth="2.6" strokeLinecap="round" />
            <rect x="30" y="30" width="4" height="14" rx="2" fill="#FFD166" />
          </svg>
        );

      // =========================================================================
      // TIER 3 (MID-SCREEN 3D STAGE): 200–999 COINS (7 gifts)
      // =========================================================================
      case 'g_yacht':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <path d="M9 37H55L47 46H16L9 37Z" fill="#F8FAFC" stroke="#BAE6FD" strokeWidth="1.2" />
            <path d="M12 40H51" stroke="#25F4EE" strokeWidth="2.6" />
            <path d="M20 37L24 27H42L45 37H20Z" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.2" />
            <path d="M28 27V14M28 15L42 25H28Z" stroke="#FFD166" strokeWidth="2.1" fill="#25F4EE" fillOpacity="0.5" />
            <path d="M6 51C12 48 18 54 24 51C30 48 36 54 42 51C48 48 54 54 58 51" stroke="#25F4EE" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        );

      case 'g_birthday_stage':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <rect x="14" y="40" width="36" height="12" rx="3" fill="#F23868" stroke="#FFE4E6" strokeWidth="1.4" />
            <rect x="19" y="30" width="26" height="10" rx="3" fill="#FF8FB1" stroke="#FFF1F2" strokeWidth="1.2" />
            <rect x="24" y="21" width="16" height="9" rx="2.5" fill="#FDE68A" stroke="#FFFFFF" strokeWidth="1.2" />
            <line x1="29" y1="14" x2="29" y2="21" stroke="#25F4EE" strokeWidth="2.2" />
            <line x1="35" y1="14" x2="35" y2="21" stroke="#25F4EE" strokeWidth="2.2" />
            <circle cx="29" cy="11.5" r="2.2" fill="#FFD166" />
            <circle cx="35" cy="11.5" r="2.2" fill="#FFD166" />
            <path d="M10 53H54" stroke="#FFD166" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        );

      case 'g_superbike':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="12" y1="20" x2="54" y2="44" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#25F4EE" />
                <stop offset="55%" stopColor="#8B5CF6" />
                <stop offset="100%" stopColor="#F23868" />
              </linearGradient>
            </defs>
            <path d="M5 47H18M2 41H13" stroke="#25F4EE" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
            <circle cx="17" cy="44" r="9.5" fill="#0B0F1A" stroke="#25F4EE" strokeWidth="2.8" />
            <circle cx="17" cy="44" r="3.6" fill="#FFD166" />
            <circle cx="48" cy="44" r="9.5" fill="#0B0F1A" stroke="#F23868" strokeWidth="2.8" />
            <circle cx="48" cy="44" r="3.6" fill="#FFD166" />
            <path d="M7 39L14 37L12 41Z" fill="#FFD166" />
            <path d="M15 36L26 27H39L50 34L44 40H24L15 36Z" fill={`url(#${g1})`} stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.2" />
            <path d="M36 27L43 21L48 27Z" fill="#38BDF8" opacity="0.92" />
            <path d="M44 29L48 44" stroke="#E2E8F0" strokeWidth="2.8" strokeLinecap="round" />
            <ellipse cx="52.5" cy="31.5" rx="3" ry="2" fill="#E0F7FF" />
          </svg>
        );

      case 'g_money_gun':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <rect x="13" y="23" width="33" height="14" rx="4" fill="#FFD166" stroke="#B45309" strokeWidth="1.6" />
            <path d="M21 37L16 53H25L29 37H21Z" fill="#B45309" />
            <rect x="44" y="26" width="9" height="8" rx="2" fill="#22C55E" />
            <rect x="45" y="13" width="13" height="7" rx="1.5" transform="rotate(-14 45 13)" fill="#22C55E" stroke="#DCFCE7" strokeWidth="1.1" />
            <rect x="38" y="8" width="11" height="6" rx="1.5" transform="rotate(14 38 8)" fill="#4ADE80" />
            <circle cx="24" cy="30" r="3.8" fill="#16A34A" />
          </svg>
        );

      case 'g_rocket':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <path d="M32 7C40 16 42 28 40 40H24C22 28 24 16 32 7Z" fill="#F8FAFC" stroke="#25F4EE" strokeWidth="1.8" />
            <path d="M32 7C36 13 38 18 39 22H25C26 18 28 13 32 7Z" fill="#F23868" />
            <circle cx="32" cy="28" r="5" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
            <path d="M24 34L14 44L24 41V34Z" fill="#FF7B54" />
            <path d="M40 34L50 44L40 41V34Z" fill="#FF7B54" />
            <path d="M27 42L32 57L37 42H27Z" fill="#FFD166" />
          </svg>
        );

      case 'g_supercar':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="8" y1="24" x2="56" y2="42" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#A855F7" />
                <stop offset="100%" stopColor="#6D28D9" />
              </linearGradient>
            </defs>
            <path d="M7 40L13 30L25 23H42L53 31L57 38V42H7V40Z" fill={`url(#${g1})`} stroke="#E9D5FF" strokeWidth="1.3" />
            <path d="M23 25H40L47 31H18L23 25Z" fill="#0F172A" />
            <circle cx="19" cy="43" r="6.5" fill="#090D16" stroke="#25F4EE" strokeWidth="2.5" />
            <circle cx="46" cy="43" r="6.5" fill="#090D16" stroke="#F23868" strokeWidth="2.5" />
            <rect x="49" y="34" width="6" height="3" rx="1.5" fill="#25F4EE" />
            <path d="M4 47H60" stroke="#25F4EE" strokeWidth="1.8" strokeLinecap="round" opacity="0.75" />
          </svg>
        );

      case 'g_promise_ring':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <rect x="14" y="35" width="36" height="18" rx="5" fill="#4C1D95" stroke="#FFD166" strokeWidth="1.6" />
            <circle cx="32" cy="31" r="10.5" stroke="#E2E8F0" strokeWidth="3.5" />
            <polygon points="32,10 40,17 32,25 24,17" fill="#BAE6FD" stroke="#FFFFFF" strokeWidth="1.4" />
            <circle cx="16" cy="18" r="2" fill="#FFD166" />
            <circle cx="49" cy="17" r="2.2" fill="#38BDF8" />
          </svg>
        );

      // =========================================================================
      // TIER 4 (ROYAL VIP & CELESTIAL TAKEOVER): 1,000–44,999 COINS (13 gifts)
      // =========================================================================
      case 'g_palace':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <path d="M12 50H52V54H12V50Z" fill="#FFD166" />
            <rect x="18" y="37" width="28" height="13" fill="#9F1239" />
            <path d="M13 37L32 28L51 37H13Z" fill="#FFD166" />
            <rect x="22" y="23" width="20" height="8" fill="#BE123C" />
            <path d="M18 23L32 13L46 23H18Z" fill="#FFD166" />
            <line x1="32" y1="8" x2="32" y2="14" stroke="#FFFBEB" strokeWidth="2.4" />
            <circle cx="14" cy="15" r="2.4" fill="#F23868" />
            <circle cx="50" cy="15" r="2.4" fill="#25F4EE" />
          </svg>
        );

      case 'g_love_wings':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="6" y1="16" x2="58" y2="46" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="55%" stopColor="#FFD166" />
                <stop offset="100%" stopColor="#F59E0B" />
              </linearGradient>
            </defs>
            <path d="M28 32C19 29 10 22 7 14C14 14 23 19 28 27Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.2" />
            <path d="M27 36C18 36 12 31 9 25C16 26 23 29 27 33Z" fill="#F59E0B" />
            <path d="M36 32C45 29 54 22 57 14C50 14 41 19 36 27Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.2" />
            <path d="M37 36C46 36 52 31 55 25C48 26 41 29 37 33Z" fill="#F59E0B" />
            <path d="M32 49C32 49 21 41 21 31C21 26.5 24.5 23.5 28 23.5C30 23.5 31.3 24.8 32 26.5C32.7 24.8 34 23.5 36 23.5C39.5 23.5 43 26.5 43 31C43 41 32 49 32 49Z" fill="#F23868" stroke="#FFD166" strokeWidth="1.6" />
            <path d="M27 17L30 13L32 16L34 13L37 17H27Z" fill="#FFD166" />
          </svg>
        );

      case 'g_helicopter':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <line x1="8" y1="16" x2="54" y2="16" stroke="#25F4EE" strokeWidth="3" strokeLinecap="round" />
            <rect x="29" y="16" width="4" height="7" rx="1.5" fill="#FFD166" />
            <path d="M18 33C18 25 25 22 35 22C43 22 49 27 49 33C49 38 44 41 34 41H22C19 41 18 37 18 33Z" fill="#38BDF8" />
            <path d="M35 24C42 24 46 28 46 33H33V24H35Z" fill="#0F172A" stroke="#BAE6FD" strokeWidth="1.2" />
            <path d="M19 32L7 29V34L19 36Z" fill="#0284C7" />
            <circle cx="7" cy="31" r="4" stroke="#FFD166" strokeWidth="2" />
            <path d="M23 41L21 47M39 41L41 47M17 47H45" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M40 41L32 58H50L44 41Z" fill="#FFD166" opacity="0.3" />
          </svg>
        );

      case 'g_everest':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="12" y1="18" x2="52" y2="50" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#0369A1" />
              </linearGradient>
            </defs>
            <path d="M7 50L26 17L37 35L45 23L57 50H7Z" fill={`url(#${g1})`} stroke="#BAE6FD" strokeWidth="1.2" />
            <path d="M26 17L32 28L26 26L21 29L26 17Z" fill="#F8FAFC" />
            <path d="M45 23L49 32L44 30L40 33L45 23Z" fill="#F8FAFC" />
            <path d="M20 14L23 8L26 11L29 8L32 14H20Z" fill="#FFD166" />
          </svg>
        );

      case 'g_phoenix':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="10" y1="12" x2="54" y2="54" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFD166" />
                <stop offset="55%" stopColor="#FF7B54" />
                <stop offset="100%" stopColor="#F23868" />
              </linearGradient>
            </defs>
            <path d="M32 9L36 22C44 17 53 15 57 19C52 27 45 33 38 35C44 41 43 49 32 56C21 49 20 41 26 35C19 33 12 27 7 19C11 15 20 17 28 22L32 9Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.1" />
            <circle cx="32" cy="24" r="3" fill="#FFF8E7" />
            <circle cx="20" cy="48" r="2" fill="#FFD166" />
            <circle cx="45" cy="46" r="2.2" fill="#FFD166" />
          </svg>
        );

      case 'g_diamond_gun':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="12" y1="22" x2="48" y2="38" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#7DD3FC" />
                <stop offset="50%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#6366F1" />
              </linearGradient>
            </defs>
            <rect x="11" y="23" width="35" height="13" rx="4" fill={`url(#${g1})`} stroke="#E0F2FE" strokeWidth="1.6" />
            <path d="M20 36L15 52H24L29 36H20Z" fill="#0369A1" stroke="#BAE6FD" strokeWidth="1" />
            <polygon points="49,12 58,20 49,29 40,20" fill="#E0F2FE" stroke="#25F4EE" strokeWidth="1.8" />
            <circle cx="23" cy="29.5" r="3.2" fill="#FFD166" />
          </svg>
        );

      case 'g_galaxy':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <ellipse cx="32" cy="32" rx="24" ry="9" transform="rotate(-22 32 32)" stroke="#25F4EE" strokeWidth="2.5" />
            <circle cx="32" cy="32" r="11" fill="#A855F7" stroke="#E9D5FF" strokeWidth="1.4" />
            <circle cx="32" cy="32" r="5" fill="#FFD166" />
            <circle cx="15" cy="18" r="2.2" fill="#FFFFFF" />
            <circle cx="50" cy="44" r="2.4" fill="#FFD166" />
          </svg>
        );

      case 'g_interstellar':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="20" y1="36" x2="44" y2="57" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#25F4EE" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#A855F7" stopOpacity="0.05" />
              </linearGradient>
            </defs>
            <polygon points="24,36 40,36 48,56 16,56" fill={`url(#${g1})`} />
            <path d="M21 27C21 19 26 14 32 14C38 14 43 19 43 27H21Z" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.4" />
            <ellipse cx="32" cy="29" rx="23" ry="7.5" fill="#1E1B4B" stroke="#25F4EE" strokeWidth="2.4" />
            <circle cx="20" cy="29" r="2" fill="#FFD166" />
            <circle cx="32" cy="31" r="2.2" fill="#F23868" />
            <circle cx="44" cy="29" r="2" fill="#FFD166" />
          </svg>
        );

      case 'g_planet':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <ellipse cx="32" cy="32" rx="26" ry="8.5" transform="rotate(-18 32 32)" stroke="#FFD166" strokeWidth="3" />
            <circle cx="32" cy="32" r="13" fill="#0EA5E9" stroke="#BAE6FD" strokeWidth="1.3" />
            <path d="M22 27C27 29 36 28 42 24" stroke="#BAE6FD" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="51" cy="22" r="3.4" fill="#F23868" stroke="#FFD166" strokeWidth="1.1" />
          </svg>
        );

      case 'g_diamond_flight':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="10" y1="18" x2="54" y2="48" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#E0F2FE" />
                <stop offset="55%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#2563EB" />
              </linearGradient>
            </defs>
            <path d="M8 38L54 16L40 47L30 37L19 46L23 34L8 38Z" fill={`url(#${g1})`} stroke="#FFFFFF" strokeWidth="1.5" />
            <path d="M30 37L54 16L40 47L30 37Z" fill="#25F4EE" opacity="0.88" />
            <path d="M12 52L26 43" stroke="#FFD166" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="14" cy="49" r="2.4" fill="#FFD166" />
          </svg>
        );

      case 'g_lion':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <radialGradient id={g1} cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#FDE047" />
                <stop offset="65%" stopColor="#D97706" />
                <stop offset="100%" stopColor="#78350F" />
              </radialGradient>
            </defs>
            <circle cx="32" cy="35" r="20" fill="#92400E" stroke="#FFD166" strokeWidth="2.6" strokeDasharray="6 2" />
            <circle cx="32" cy="35" r="13.5" fill={`url(#${g1})`} stroke="#FEF3C7" strokeWidth="1.2" />
            <path d="M21 15L25 8L32 13L39 8L43 15H21Z" fill="#FFD166" stroke="#FFFBEB" strokeWidth="1.2" />
            <circle cx="27" cy="32" r="2.3" fill="#0F172A" />
            <circle cx="37" cy="32" r="2.3" fill="#0F172A" />
            <polygon points="32,37 28.5,41 35.5,41" fill="#78350F" />
          </svg>
        );

      case 'g_thunder_garuda':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <linearGradient id={g1} x1="8" y1="14" x2="56" y2="52" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="55%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#0EA5E9" />
              </linearGradient>
            </defs>
            <path d="M32 12L36 22C45 17 54 17 57 22C50 28 43 32 37 34L42 48L32 42L22 48L27 34C21 32 14 28 7 22C10 17 19 17 28 22L32 12Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.4" />
            <path d="M16 42L10 53H16L13 59L23 48H17L16 42Z" fill="#38BDF8" />
            <path d="M48 42L42 53H48L45 59L55 48H49L48 42Z" fill="#FFD166" />
          </svg>
        );

      case 'g_universe':
        return (
          <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
            <defs>
              <radialGradient id={g1} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#F0ABFC" />
                <stop offset="50%" stopColor="#4C1D95" />
                <stop offset="100%" stopColor="#090612" />
              </radialGradient>
            </defs>
            <circle cx="32" cy="32" r="22" fill={`url(#${g1})`} stroke="#E879F9" strokeWidth="2.2" />
            <ellipse cx="32" cy="32" rx="26" ry="9" transform="rotate(24 32 32)" stroke="#FFD166" strokeWidth="2.4" />
            <ellipse cx="32" cy="32" rx="24" ry="8" transform="rotate(-28 32 32)" stroke="#25F4EE" strokeWidth="2.2" />
            <circle cx="32" cy="32" r="7.5" fill="#FFD166" stroke="#FFFBEB" strokeWidth="1.4" />
            <path d="M27 12L30 8L32 11L34 8L37 12H27Z" fill="#FFD166" />
            <circle cx="16" cy="18" r="2.2" fill="#FFFFFF" />
            <circle cx="48" cy="46" r="2.2" fill="#25F4EE" />
          </svg>
        );

      default:
        return (
          <span
            className={`inline-flex items-center justify-center leading-none select-none ${className}`}
            style={{ fontSize: `${Math.round(size * 0.72)}px` }}
          >
            {emoji}
          </span>
        );
    }
  };

  if (!showPrestigeHalo || !priceSpec || priceSpec.band < 4) {
    return <>{renderSvg()}</>;
  }

  return (
    <span className="relative inline-flex items-center justify-center">
      <span
        aria-hidden="true"
        className="gift-emblem-halo pointer-events-none absolute -inset-1 rounded-full"
        style={{
          background: `radial-gradient(circle, ${priceSpec.glowRgba} 0%, transparent 72%)`,
        }}
      />
      <span className="relative z-10 inline-flex items-center justify-center">{renderSvg()}</span>
    </span>
  );
};

/**
 * Unused IDs check helper preserved as empty object reference if needed by tooling.
 */
void (0 as unknown as typeof useId);
