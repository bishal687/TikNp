import React, { useCallback, useId, useMemo, useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Check, Flag, Gift, MessageCircle, Share2, UserPlus } from 'lucide-react';
import { CreatorProfile, AVYRAThemeMode } from '../../types/AVYRA';
import { formatCompactCount, getGenreCoverUrl } from '../../data/seedData';
import { useAVYRA } from '../../context/AVYRAContext';
import { triggerNepaliFolkHaptic } from '../../services/AVYRAEffects';
import { formatT, translateGenre, useAVYRAI18n } from '../../i18n/translations';
import {
  generateDhakaPatternDataUri,
  getThemeDhakaPatternCssValue,
} from '../../utils/nepaliPatterns';
import { CreatorAvatar, LivePulseBadge, VerifiedBadge } from '../CommonComponents';
import { MilestoneProgressCard } from '../BusinessRuleCards';
import { CreatorReportModal } from './CreatorReportModal';

export interface CreatorCardProps {
  creator: CreatorProfile;
  variant?: 'card' | 'compact' | 'hero';
  isLoading?: boolean;
  subtitleReason?: string;
  onOpenProfile?: () => void;
  onToggleFollow: (creatorId: string) => void;
  onMessage?: () => void;
  onSendGift?: () => void;
  onReport?: (creator: CreatorProfile) => void;
  extraActions?: React.ReactNode;
  socialLinks?: React.ReactNode;
  isLiveAction?: React.ReactNode;
  className?: string;
}

const AvatarHoverTooltip: React.FC<{
  id: string;
  open: boolean;
  displayName: string;
  joinedAt?: string;
  fallbackMeta: string;
  joinedLabelTemplate: string;
  placement?: 'top-left' | 'top-center' | 'bottom-left';
  reducedMotion?: boolean;
}> = ({
  id,
  open,
  displayName,
  joinedAt,
  fallbackMeta,
  joinedLabelTemplate,
  placement = 'top-left',
  reducedMotion = false,
}) => {
  const positionClass =
    placement === 'top-center'
      ? 'bottom-full left-1/2 -translate-x-1/2 mb-2.5'
      : placement === 'bottom-left'
        ? 'top-full left-0 mt-2'
        : 'bottom-full left-0 mb-2.5';

  const motionClass = reducedMotion
    ? open
      ? 'opacity-100'
      : 'opacity-0'
    : open
      ? 'opacity-100 translate-y-0 scale-100'
      : placement === 'bottom-left'
        ? 'opacity-0 -translate-y-1 scale-95'
        : 'opacity-0 translate-y-1 scale-95';

  return (
    <div
      id={id}
      role="tooltip"
      aria-hidden={!open}
      className={`pointer-events-none absolute ${positionClass} z-[var(--z-drawer)] glass-3d border border-[var(--border-color)] rounded-xl px-3 py-2 text-left whitespace-nowrap transition-all duration-150 ${motionClass}`}
    >
      <div className="font-display text-xs font-bold text-[var(--text-primary)] leading-tight">
        {displayName}
      </div>
      <div className="mt-0.5 text-[11px] text-[var(--text-secondary)] leading-tight">
        {joinedAt ? (
          <span>{formatT(joinedLabelTemplate, { date: joinedAt })}</span>
        ) : (
          <span>{fallbackMeta}</span>
        )}
      </div>
    </div>
  );
};

export const CreatorCardSkeleton: React.FC<{
  variant?: 'card' | 'compact' | 'hero';
  className?: string;
}> = ({ variant = 'card', className = '' }) => {
  const { t } = useAVYRAI18n();

  if (variant === 'compact') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={t.loading}
        className={`creator-card-3d rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-[48px] h-[48px] rounded-full skeleton-3d shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-32 rounded-full skeleton-3d" />
            <div className="h-3 w-44 max-w-full rounded-full skeleton-3d" />
            <div className="h-3 w-28 rounded-full skeleton-3d" />
          </div>
        </div>
        <div className="flex items-center justify-end gap-1.5 shrink-0">
          <div className="h-10 w-20 rounded-full skeleton-3d" />
          <div className="h-10 w-10 sm:w-20 rounded-full skeleton-3d" />
          <div className="h-10 w-10 rounded-full skeleton-3d" />
          <div className="h-10 w-10 rounded-full skeleton-3d" />
        </div>
      </div>
    );
  }

  if (variant === 'hero') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={t.loading}
        className={`creator-card-3d creator-card-3d-hero rounded-3xl overflow-hidden ${className}`}
      >
        <div className="h-28 sm:h-36 w-full skeleton-3d rounded-none" />
        <div className="px-5 sm:px-7 pb-6 -mt-12 relative z-[var(--z-stage)] flex flex-col items-center space-y-4">
          <div className="w-[94px] h-[94px] rounded-full skeleton-3d" />
          <div className="space-y-2 flex flex-col items-center w-full max-w-xs">
            <div className="h-6 w-40 rounded-full skeleton-3d" />
            <div className="h-3.5 w-52 max-w-full rounded-full skeleton-3d" />
          </div>
          <div className="w-full max-w-md h-16 rounded-2xl skeleton-3d" />
          <div className="h-4 w-64 max-w-full rounded-full skeleton-3d" />
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <div className="h-11 w-28 rounded-full skeleton-3d" />
            <div className="h-11 w-28 rounded-full skeleton-3d" />
            <div className="h-11 w-24 rounded-full skeleton-3d" />
            <div className="h-11 w-24 rounded-full skeleton-3d" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t.loading}
      className={`creator-card-3d rounded-3xl overflow-hidden flex flex-col justify-between h-full ${className}`}
    >
      <div>
        <div className="h-16 w-full skeleton-3d rounded-none" />
        <div className="px-4 -mt-7 relative z-[var(--z-stage)] flex items-end justify-between gap-2">
          <div className="w-[60px] h-[60px] rounded-full skeleton-3d shrink-0" />
          <div className="flex items-center gap-1.5">
            <div className="h-10 w-20 rounded-full skeleton-3d" />
            <div className="h-10 w-24 rounded-full skeleton-3d" />
          </div>
        </div>
        <div className="px-4 pt-3 space-y-2">
          <div className="h-5 w-36 rounded-full skeleton-3d" />
          <div className="h-3.5 w-48 max-w-full rounded-full skeleton-3d" />
        </div>
      </div>
      <div className="px-4 pb-4 pt-3 space-y-2.5">
        <div className="h-14 w-full rounded-2xl skeleton-3d" />
        <div className="space-y-1.5">
          <div className="h-3 w-full rounded-full skeleton-3d" />
          <div className="h-3 w-4/5 rounded-full skeleton-3d" />
        </div>
        <div className="flex items-center justify-between pt-1">
          <div className="h-10 w-24 rounded-full skeleton-3d" />
          <div className="h-10 w-24 rounded-full skeleton-3d" />
        </div>
      </div>
    </div>
  );
};

export const CreatorCard: React.FC<CreatorCardProps> = ({
  creator,
  variant = 'card',
  isLoading = false,
  subtitleReason,
  onOpenProfile,
  onToggleFollow,
  onMessage,
  onSendGift,
  onReport,
  extraActions,
  socialLinks,
  isLiveAction,
  className = '',
}) => {
  const { preferences, showMessage, openOrCreateConversation } = useAVYRA();
  const { t } = useAVYRAI18n();
  const shouldReduceMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const tooltipId = useId();
  const [avatarTooltipOpen, setAvatarTooltipOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);

  // Framer Motion pointer-driven 3D tilt + specular sheen coordinates
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const sheenX = useMotionValue(50);
  const sheenY = useMotionValue(25);

  const springConfig = { stiffness: 260, damping: 22, mass: 0.6 };
  const smoothX = useSpring(pointerX, springConfig);
  const smoothY = useSpring(pointerY, springConfig);
  const smoothSheenX = useSpring(sheenX, { stiffness: 200, damping: 24 });
  const smoothSheenY = useSpring(sheenY, { stiffness: 200, damping: 24 });

  const tiltDeg = variant === 'hero' ? 2.5 : variant === 'compact' ? 4 : 6.5;
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [tiltDeg, -tiltDeg]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-tiltDeg, tiltDeg]);
  const avatarParallaxX = useTransform(smoothX, [-0.5, 0.5], [-3.5, 3.5]);
  const avatarParallaxY = useTransform(smoothY, [-0.5, 0.5], [-3.5, 3.5]);
  const specularSheen = useMotionTemplate`radial-gradient(280px circle at ${smoothSheenX}% ${smoothSheenY}%, rgba(255, 255, 255, 0.12), transparent 65%)`;

  const disableTilt =
    shouldReduceMotion || preferences.powerEfficiencyForced;

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (disableTilt) return;
      const el = cardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      pointerX.set(nx);
      pointerY.set(ny);
      sheenX.set((nx + 0.5) * 100);
      sheenY.set((ny + 0.5) * 100);
    },
    [disableTilt, pointerX, pointerY, sheenX, sheenY]
  );

  const handleMouseLeave = useCallback(() => {
    pointerX.set(0);
    pointerY.set(0);
    sheenX.set(50);
    sheenY.set(25);
  }, [pointerX, pointerY, sheenX, sheenY]);

  const hoverScale = disableTilt ? 1 : variant === 'hero' ? 1.008 : 1.022;
  const hoverLiftY = disableTilt ? 0 : variant === 'hero' ? -2 : -4;

  const isFestiveTheme = preferences.themeKey === AVYRAThemeMode.NEPALI_FESTIVE;

  const dhakaOverlayPattern = useMemo(() => {
    if (isFestiveTheme) {
      return generateDhakaPatternDataUri({
        size: variant === 'hero' ? 52 : 44,
        primaryColor: '#b91c3c',
        accentColor: '#eab308',
        secondaryColor: '#22c55e',
        opacity: variant === 'hero' ? 0.13 : 0.14,
        variant: 'festive',
      });
    }
    return getThemeDhakaPatternCssValue(
      preferences.themeKey,
      variant === 'hero' ? 4 : 3
    );
  }, [isFestiveTheme, preferences.themeKey, variant]);

  const coverUrl = getGenreCoverUrl(creator.genreKey);
  const genreLabel = translateGenre(creator.genreKey, t);
  const genderLabel =
    creator.gender === 'female'
      ? t.sendGiftGenderFemale
      : creator.gender === 'duo'
        ? t.sendGiftGenderDuo
        : t.sendGiftGenderMale;
  const tooltipFallbackMeta = `@${creator.username} Â· ${creator.location}`;

  const handleFollowClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const nextFollowing = !creator.isFollowing;
    if (nextFollowing) {
      triggerNepaliFolkHaptic(
        isFestiveTheme ? 'festive_celebrate' : 'creator_follow',
        preferences.hapticsEnabled
      );
    } else {
      triggerNepaliFolkHaptic('creator_follow', preferences.hapticsEnabled, 0.72);
    }
    onToggleFollow(creator.id);
    showMessage(
      nextFollowing
        ? formatT(t.creatorFollowedToast, { name: creator.displayName })
        : formatT(t.creatorUnfollowedToast, { name: creator.displayName })
    );
  };

  const handleMessageClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    triggerNepaliFolkHaptic('creator_message', preferences.hapticsEnabled);
    if (onMessage) {
      onMessage();
      return;
    }
    const conv = openOrCreateConversation(creator);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('AVYRA:navigate', {
          detail: { name: 'ChatThread', conversationId: conv.id },
        })
      );
    }
  };

  const handleShareClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    triggerNepaliFolkHaptic('creator_share', preferences.hapticsEnabled);
    const profileUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/@${creator.username}`
        : `https://AVYRA.app/@${creator.username}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${creator.displayName} (@${creator.username})`,
          text: creator.bio || `@${creator.username} on AVYRA`,
          url: profileUrl,
        });
        showMessage(formatT(t.creatorSharedToast, { name: creator.displayName }));
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      await navigator.clipboard?.writeText(profileUrl);
      showMessage(formatT(t.creatorShareCopiedToast, { name: creator.displayName }));
    } catch {
      showMessage(profileUrl);
    }
  };

  const handleReportClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    triggerNepaliFolkHaptic('creator_report', preferences.hapticsEnabled);
    if (onReport) {
      onReport(creator);
      return;
    }
    setReportModalOpen(true);
  };

  if (isLoading) {
    return <CreatorCardSkeleton variant={variant} className={className} />;
  }

  const reportModalNode = !onReport && (
    <CreatorReportModal
      open={reportModalOpen}
      creator={creator}
      onClose={() => setReportModalOpen(false)}
    />
  );

  if (variant === 'compact') {
    return (
      <>
        <div className={`scene-3d relative hover:z-[var(--z-controls)] focus-within:z-[var(--z-controls)] ${className}`}>
          <motion.div
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={
              disableTilt
                ? undefined
                : {
                    rotateX,
                    rotateY,
                    transformPerspective: 1050,
                    transformStyle: 'preserve-3d',
                  }
            }
            whileHover={{ scale: hoverScale, y: hoverLiftY }}
            whileTap={disableTilt ? undefined : { scale: 0.99 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className="creator-card-3d rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[inherit] z-0"
              style={{
                backgroundImage: dhakaOverlayPattern,
                backgroundRepeat: 'repeat',
              }}
            />
            {!disableTilt && (
              <div className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0">
                <motion.div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{ background: specularSheen }}
                />
              </div>
            )}

            <div className="relative z-[var(--z-stage)] flex items-center gap-3 min-w-0 flex-1">
              <div
                className="relative shrink-0"
                onMouseEnter={() => setAvatarTooltipOpen(true)}
                onMouseLeave={() => setAvatarTooltipOpen(false)}
                onFocus={() => setAvatarTooltipOpen(true)}
                onBlur={() => setAvatarTooltipOpen(false)}
                aria-describedby={avatarTooltipOpen ? tooltipId : undefined}
              >
                <div className="creator-avatar-plinth-3d">
                  <CreatorAvatar
                    displayName={creator.displayName}
                    size={42}
                    isLive={creator.isLiveNow}
                    avatarUrl={creator.avatarUrl}
                    onClick={onOpenProfile}
                  />
                </div>
                <AvatarHoverTooltip
                  id={tooltipId}
                  open={avatarTooltipOpen}
                  displayName={creator.displayName}
                  joinedAt={creator.joinedAt}
                  fallbackMeta={tooltipFallbackMeta}
                  joinedLabelTemplate={t.creatorJoinedLabel}
                  placement="bottom-left"
                  reducedMotion={Boolean(disableTilt)}
                />
              </div>

              <button
                type="button"
                onClick={onOpenProfile}
                disabled={!onOpenProfile}
                className={`min-w-0 flex-1 text-left ${
                  onOpenProfile ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-display font-bold text-sm text-[var(--text-primary)] truncate">
                    {creator.displayName}
                  </span>
                  {creator.verified && <VerifiedBadge size={13} />}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] truncate">
                  @{creator.username} Â· {creator.location}
                </div>
                <div className="mt-1 flex items-center gap-2 text-[11px] font-mono-num text-[var(--text-secondary)] truncate">
                  <span>
                    <strong className="text-[var(--text-primary)]">
                      {formatCompactCount(creator.followersCount)}
                    </strong>{' '}
                    {t.followers}
                  </span>
                  <span aria-hidden="true">Â·</span>
                  <span>
                    <strong className="text-[var(--secondary-accent)]">
                      {formatCompactCount(creator.likesCount)}
                    </strong>{' '}
                    {t.notifCatLikes}
                  </span>
                </div>
                {creator.bio && (
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)] line-clamp-2 leading-snug">
                    {creator.bio}
                  </p>
                )}
              </button>
            </div>

            <div className="relative z-[var(--z-stage)] flex items-center flex-wrap sm:flex-nowrap justify-end gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleFollowClick}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer btn-3d ${
                  creator.isFollowing
                    ? 'bg-[var(--surface-3)] border border-[var(--border-color)] text-[var(--text-primary)] hover:border-[var(--secondary-accent)]'
                    : isFestiveTheme
                      ? 'bg-gradient-to-r from-[#9E1B32] via-[#B91C3C] to-[#D97706] text-[#FEF6E4] border border-[#EAB308]/55'
                      : 'bg-gradient-to-r from-[#F23868] to-[#FF3158] text-white'
                }`}
              >
                {creator.isFollowing ? (
                  <>
                    <Check size={13} className="text-[var(--secondary-accent)]" strokeWidth={2.8} />
                    <span>{t.following}</span>
                  </>
                ) : (
                  <>
                    <UserPlus size={13} />
                    <span>{t.follow}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleMessageClick}
                aria-label={t.profileMessage}
                title={t.profileMessage}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--border-color)] hover:border-[var(--secondary-accent)] text-xs font-bold text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer btn-3d"
              >
                <MessageCircle size={13} className="text-[var(--secondary-accent)]" />
                <span className="hidden sm:inline">{t.profileMessage}</span>
              </button>
              <button
                type="button"
                onClick={handleShareClick}
                aria-label={formatT(t.creatorShareAria, { name: creator.displayName })}
                title={t.feedShare}
                className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--border-color)] hover:border-[var(--secondary-accent)] text-xs font-bold text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Share2 size={13} className="text-[var(--secondary-accent)]" />
              </button>
              <button
                type="button"
                onClick={handleReportClick}
                aria-label={formatT(t.reportCreatorAria, { name: creator.displayName })}
                title={t.reportBtn}
                className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--border-color)] hover:border-[#EF4444]/60 text-xs font-bold text-[var(--text-secondary)] hover:text-[#EF4444] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Flag size={13} />
              </button>
            </div>
          </motion.div>
        </div>
        {reportModalNode}
      </>
    );
  }

  if (variant === 'hero') {
    return (
      <>
        <div className={`scene-3d relative hover:z-[var(--z-controls)] focus-within:z-[var(--z-controls)] ${className}`}>
          <motion.div
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={
              disableTilt
                ? undefined
                : {
                    rotateX,
                    rotateY,
                    transformPerspective: 1150,
                    transformStyle: 'preserve-3d',
                  }
            }
            whileHover={{ scale: hoverScale, y: hoverLiftY }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="creator-card-3d creator-card-3d-hero rounded-3xl"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[inherit] z-0"
              style={{
                backgroundImage: dhakaOverlayPattern,
                backgroundRepeat: 'repeat',
              }}
            />
            {!disableTilt && (
              <div className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0">
                <motion.div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{ background: specularSheen }}
                />
              </div>
            )}

            {/* Tier 1: Elevated Genre Cover Horizon */}
            <div
              className="relative h-28 sm:h-36 w-full rounded-t-3xl overflow-hidden"
              style={{
                background: isFestiveTheme
                  ? 'linear-gradient(135deg, rgba(158,27,50,0.46), rgba(234,179,8,0.24), rgba(24,140,72,0.26))'
                  : 'linear-gradient(135deg, rgba(242,56,104,0.28), rgba(155,93,229,0.28), rgba(37,244,238,0.16))',
              }}
            >
              <img
                src={coverUrl}
                alt={creator.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/35 to-[var(--surface-1)]" />
              {creator.isLiveNow && (
                <div className="absolute top-3.5 right-4 z-[var(--z-stage)]">
                  <LivePulseBadge />
                </div>
              )}
            </div>

            {/* Tier 2 & 3: Avatar Plinth + Identity + Quick Stats Pedestal */}
            <div className="px-5 sm:px-7 pb-6 -mt-12 relative z-[var(--z-stage)] flex flex-col items-center text-center space-y-4">
              <div
                className="relative shrink-0"
                tabIndex={0}
                onMouseEnter={() => setAvatarTooltipOpen(true)}
                onMouseLeave={() => setAvatarTooltipOpen(false)}
                onFocus={() => setAvatarTooltipOpen(true)}
                onBlur={() => setAvatarTooltipOpen(false)}
                aria-describedby={avatarTooltipOpen ? tooltipId : undefined}
              >
                <div className="creator-avatar-plinth-3d">
                  <CreatorAvatar
                    displayName={creator.displayName}
                    size={88}
                    isLive={creator.isLiveNow}
                    genreKey={creator.genreKey}
                    avatarUrl={creator.avatarUrl}
                  />
                </div>
                <AvatarHoverTooltip
                  id={tooltipId}
                  open={avatarTooltipOpen}
                  displayName={creator.displayName}
                  joinedAt={creator.joinedAt}
                  fallbackMeta={tooltipFallbackMeta}
                  joinedLabelTemplate={t.creatorJoinedLabel}
                  placement="top-center"
                  reducedMotion={Boolean(disableTilt)}
                />
              </div>

              <div className="space-y-1.5 max-w-lg">
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] tracking-tight">
                    {creator.displayName}
                  </h1>
                  {creator.verified && <VerifiedBadge size={18} />}
                </div>
                <div className="flex items-center justify-center gap-1.5 flex-wrap text-xs text-[var(--text-secondary)]">
                  <span className="font-semibold text-[var(--text-primary)]">@{creator.username}</span>
                  <span aria-hidden="true">Â·</span>
                  <span>{creator.location}</span>
                  <span aria-hidden="true">Â·</span>
                  <span className="capitalize">{genreLabel}</span>
                  <span aria-hidden="true">Â·</span>
                  <span>{genderLabel}</span>
                </div>
                <div className="pt-1 flex justify-center">
                  <MilestoneProgressCard followersCount={creator.followersCount} compact />
                </div>
              </div>

              {socialLinks}

              {/* Quick Stats 3D Stepped Plinth */}
              <div className="creator-plinth-3d w-full max-w-md rounded-2xl grid grid-cols-3 divide-x divide-[var(--border-color)] py-3 px-2">
                <div className="px-2">
                  <div className="font-mono-num text-base sm:text-lg font-extrabold text-[var(--text-primary)]">
                    {formatCompactCount(creator.followingCount)}
                  </div>
                  <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                    {t.following}
                  </div>
                </div>
                <div className="px-2">
                  <div className="font-mono-num text-base sm:text-lg font-extrabold text-[var(--accent)]">
                    {formatCompactCount(creator.followersCount)}
                  </div>
                  <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                    {t.followers}
                  </div>
                </div>
                <div className="px-2">
                  <div className="font-mono-num text-base sm:text-lg font-extrabold text-[var(--secondary-accent)]">
                    {formatCompactCount(creator.likesCount)}
                  </div>
                  <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                    {t.notifCatLikes}
                  </div>
                </div>
              </div>

              {creator.bio && (
                <p className="text-sm text-[var(--text-secondary)] line-clamp-2 max-w-lg leading-relaxed">
                  {creator.bio}
                </p>
              )}

              {/* Action Dock */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleFollowClick}
                  className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer btn-3d ${
                    creator.isFollowing
                      ? 'bg-[var(--surface-3)] border border-[var(--border-color)] text-[var(--text-primary)] hover:border-[var(--secondary-accent)]'
                      : isFestiveTheme
                        ? 'bg-gradient-to-r from-[#9E1B32] via-[#B91C3C] to-[#D97706] text-[#FEF6E4] border border-[#EAB308]/55'
                        : 'bg-gradient-to-r from-[#F23868] to-[#FF3158] text-white'
                  }`}
                >
                  {creator.isFollowing ? (
                    <>
                      <Check size={14} className="text-[var(--secondary-accent)]" strokeWidth={2.8} />
                      <span>{t.following}</span>
                    </>
                  ) : (
                    <>
                      <UserPlus size={14} />
                      <span>{t.follow}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleMessageClick}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-[var(--surface-2)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] hover:border-[var(--secondary-accent)] whitespace-nowrap cursor-pointer btn-3d"
                >
                  <MessageCircle size={14} className="text-[var(--secondary-accent)]" />
                  <span>{t.profileMessage}</span>
                </button>

                {onSendGift && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerNepaliFolkHaptic('gift_send', preferences.hapticsEnabled);
                      onSendGift();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-[#FFD166] text-[#090612] text-xs font-extrabold whitespace-nowrap cursor-pointer btn-3d"
                  >
                    <Gift size={14} /> {t.feedSendGift}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleShareClick}
                  aria-label={formatT(t.creatorShareAria, { name: creator.displayName })}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-[var(--surface-2)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] hover:border-[var(--secondary-accent)] whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Share2 size={14} className="text-[var(--secondary-accent)]" />
                  <span>{t.feedShare}</span>
                </button>

                <button
                  type="button"
                  onClick={handleReportClick}
                  aria-label={formatT(t.reportCreatorAria, { name: creator.displayName })}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-[var(--surface-2)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-secondary)] hover:border-[#EF4444]/60 hover:text-[#EF4444] whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Flag size={14} />
                  <span>{t.reportBtn}</span>
                </button>

                {extraActions}
                {isLiveAction}
              </div>
            </div>
          </motion.div>
        </div>
        {reportModalNode}
      </>
    );
  }

  // Default: Multi-layered 3D Grid Card with Framer Motion mouse-hover tilt & scale-up
  return (
    <>
      <div className={`scene-3d relative hover:z-[var(--z-controls)] focus-within:z-[var(--z-controls)] h-full ${className}`}>
        <motion.article
          ref={cardRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          style={
            disableTilt
              ? undefined
              : {
                  rotateX,
                  rotateY,
                  transformPerspective: 1050,
                  transformStyle: 'preserve-3d',
                }
          }
          whileHover={{ scale: hoverScale, y: hoverLiftY }}
          whileTap={disableTilt ? undefined : { scale: 0.992 }}
          transition={{ type: 'spring', stiffness: 300, damping: 24 }}
          className="creator-card-3d rounded-3xl flex flex-col justify-between h-full"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] z-0"
            style={{
              backgroundImage: dhakaOverlayPattern,
              backgroundRepeat: 'repeat',
            }}
          />
          {!disableTilt && (
            <div className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0">
              <motion.div
                aria-hidden="true"
                className="absolute inset-0"
                style={{ background: specularSheen }}
              />
            </div>
          )}

          <div className="relative z-[var(--z-stage)]">
            {/* Elevated Atmospheric Cover Ribbon */}
            <div
              className="relative h-16 w-full rounded-t-3xl overflow-hidden"
              style={{
                background: isFestiveTheme
                  ? 'linear-gradient(135deg, rgba(158,27,50,0.44), rgba(234,179,8,0.22), rgba(24,140,72,0.24))'
                  : 'linear-gradient(135deg, rgba(242,56,104,0.24), rgba(155,93,229,0.22), rgba(37,244,238,0.16))',
              }}
            >
              <img
                src={coverUrl}
                alt={creator.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/30 to-[var(--surface-1)]" />
              {creator.isLiveNow && (
                <div className="absolute top-2.5 right-3 z-[var(--z-stage)]">
                  <LivePulseBadge />
                </div>
              )}
            </div>

            {/* Identity Header + Floating 3D Avatar Plinth */}
            <div className="px-4 -mt-7 relative z-[var(--z-fx)] flex items-end justify-between gap-2">
              <div
                className="relative shrink-0"
                tabIndex={onOpenProfile ? undefined : 0}
                onMouseEnter={() => setAvatarTooltipOpen(true)}
                onMouseLeave={() => setAvatarTooltipOpen(false)}
                onFocus={() => setAvatarTooltipOpen(true)}
                onBlur={() => setAvatarTooltipOpen(false)}
                aria-describedby={avatarTooltipOpen ? tooltipId : undefined}
              >
                <motion.div
                  style={disableTilt ? undefined : { x: avatarParallaxX, y: avatarParallaxY }}
                  className="creator-avatar-plinth-3d"
                >
                  <CreatorAvatar
                    displayName={creator.displayName}
                    size={54}
                    isLive={creator.isLiveNow}
                    genreKey={creator.genreKey}
                    avatarUrl={creator.avatarUrl}
                    onClick={onOpenProfile}
                  />
                </motion.div>
                <AvatarHoverTooltip
                  id={tooltipId}
                  open={avatarTooltipOpen}
                  displayName={creator.displayName}
                  joinedAt={creator.joinedAt}
                  fallbackMeta={tooltipFallbackMeta}
                  joinedLabelTemplate={t.creatorJoinedLabel}
                  placement="top-left"
                  reducedMotion={Boolean(disableTilt)}
                />
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleFollowClick}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer btn-3d ${
                    creator.isFollowing
                      ? 'bg-[var(--surface-3)] border border-[var(--border-color)] text-[var(--text-primary)] hover:border-[var(--secondary-accent)]'
                      : isFestiveTheme
                        ? 'bg-gradient-to-r from-[#9E1B32] via-[#B91C3C] to-[#D97706] text-[#FEF6E4] border border-[#EAB308]/55'
                        : 'bg-gradient-to-r from-[#F23868] to-[#FF3158] text-white'
                  }`}
                >
                  {creator.isFollowing ? (
                    <>
                      <Check size={13} className="text-[var(--secondary-accent)]" strokeWidth={2.8} />
                      <span>{t.following}</span>
                    </>
                  ) : (
                    <>
                      <UserPlus size={13} />
                      <span>{t.follow}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleMessageClick}
                  aria-label={t.profileMessage}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--border-color)] hover:border-[var(--secondary-accent)] text-xs font-bold text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer btn-3d"
                >
                  <MessageCircle size={13} className="text-[var(--secondary-accent)]" />
                  <span>{t.profileMessage}</span>
                </button>
              </div>
            </div>

            {/* Creator Name, Verified Badge & Unboxed Metadata */}
            <button
              type="button"
              onClick={onOpenProfile}
              disabled={!onOpenProfile}
              className={`w-full px-4 pt-3 text-left block ${
                onOpenProfile ? 'cursor-pointer' : 'cursor-default'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <h3 className="font-display text-base font-extrabold text-[var(--text-primary)] truncate">
                  {creator.displayName}
                </h3>
                {creator.verified && <VerifiedBadge size={15} />}
              </div>

              <div className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                <span>@{creator.username}</span>
                <span aria-hidden="true"> Â· </span>
                <span>{creator.location}</span>
                <span aria-hidden="true"> Â· </span>
                <span className="capitalize">{genreLabel}</span>
                {subtitleReason && (
                  <>
                    <span aria-hidden="true"> Â· </span>
                    <span className="text-[var(--secondary-accent)] font-medium">{subtitleReason}</span>
                  </>
                )}
              </div>
              <div className="mt-2">
                <MilestoneProgressCard followersCount={creator.followersCount} compact />
              </div>
            </button>
          </div>

          {/* Stepped 3D Quick Stats Plinth â€” Followers & Likes + Truncated Bio + Utility Row */}
          <div className="relative z-[var(--z-stage)] px-4 pb-4 pt-3 space-y-2.5">
            <div className="creator-plinth-3d rounded-2xl grid grid-cols-2 divide-x divide-[var(--border-color)] py-2.5 text-center">
              <div className="px-2">
                <div className="font-mono-num text-sm font-extrabold text-[var(--text-primary)]">
                  {formatCompactCount(creator.followersCount)}
                </div>
                <div className="text-[10px] font-medium text-[var(--text-secondary)] truncate">
                  {t.followers}
                </div>
              </div>
              <div className="px-2">
                <div className="font-mono-num text-sm font-extrabold text-[var(--secondary-accent)]">
                  {formatCompactCount(creator.likesCount)}
                </div>
                <div className="text-[10px] font-medium text-[var(--text-secondary)] truncate">
                  {t.notifCatLikes}
                </div>
              </div>
            </div>

            {creator.bio && (
              <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed px-0.5">
                {creator.bio}
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)]/60">
              <button
                type="button"
                onClick={handleShareClick}
                aria-label={formatT(t.creatorShareAria, { name: creator.displayName })}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--border-color)] hover:border-[var(--secondary-accent)] text-xs font-bold text-[var(--text-primary)] whitespace-nowrap cursor-pointer transition-colors"
              >
                <Share2 size={13} className="text-[var(--secondary-accent)]" />
                <span>{t.feedShare}</span>
              </button>
              <button
                type="button"
                onClick={handleReportClick}
                aria-label={formatT(t.reportCreatorAria, { name: creator.displayName })}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--border-color)] hover:border-[#EF4444]/60 text-xs font-bold text-[var(--text-secondary)] hover:text-[#EF4444] whitespace-nowrap cursor-pointer transition-colors"
              >
                <Flag size={13} />
                <span>{t.reportBtn}</span>
              </button>
            </div>
          </div>
        </motion.article>
      </div>
      {reportModalNode}
    </>
  );
};

