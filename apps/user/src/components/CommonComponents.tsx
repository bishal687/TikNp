import React, { useEffect, useRef, useState } from 'react';
import { Check, Heart, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { AVYRAThemeMode } from '../types/AVYRA';
import { getGenreCoverUrl } from '../data/seedData';
import { useAVYRA } from '../context/AVYRAContext';
import { formatT, useAVYRAI18n } from '../i18n/translations';

export const AVYRAPlayLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 44,
  className = '',
}) => (
  <div
    className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
    style={{ width: size, height: size }}
  >
    <div
      className="absolute inset-0 rounded-[28%] blur-md opacity-60"
      style={{ background: 'linear-gradient(135deg, #FF3B7F, #9B5DE5 55%, #27B8FF)' }}
    />
    <img
      src="/logo-192x192.png"
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className="relative z-[var(--z-stage)] rounded-[28%] object-cover ring-1 ring-white/12 shadow-[0_8px_20px_rgba(242,56,104,0.45)]"
      style={{ width: size, height: size }}
    />
  </div>
);

export const Coin3DBadge: React.FC<{
  size?: number;
  spin?: boolean;
  className?: string;
}> = ({ size = 32, spin = false, className = '' }) => (
  <span
    className={`relative inline-flex items-center justify-center rounded-full coin-3d border border-[#FFF3B0]/70 shrink-0 select-none ${
      spin ? 'coin-spin-3d' : ''
    } ${className}`}
    style={{ width: size, height: size }}
    aria-hidden="true"
  >
    <span
      className="rounded-full border border-[#9A6700]/40 flex items-center justify-center font-display font-black text-[#694100]"
      style={{
        width: Math.round(size * 0.72),
        height: Math.round(size * 0.72),
        fontSize: Math.max(9, Math.round(size * 0.38)),
      }}
    >
      रु
    </span>
  </span>
);

export const AVYRAWordmark: React.FC<{ size?: 'sm' | 'md' | 'lg'; className?: string }> = ({
  size = 'md',
  className = '',
}) => {
  const sizes = {
    sm: 'text-xl',
    md: 'text-2xl',
    lg: 'text-4xl',
  };
  return (
    <span className={`font-display font-extrabold tracking-tight select-none inline-flex items-baseline ${sizes[size]} ${className}`}>
      <span className="text-[var(--text-primary)]">AVY</span>
      <span className="bg-gradient-to-r from-[#FF3B7F] via-[#F23868] to-[#9B5DE5] bg-clip-text text-transparent">RA</span>
    </span>
  );
};

export const VerifiedBadge: React.FC<{ size?: number }> = ({ size = 14 }) => {
  const { t } = useAVYRAI18n();
  return (
    <span
      className="inline-flex items-center justify-center rounded-full bg-[#25F4EE] text-[#090612] ring-1 ring-[#090612]/15 verified-badge-3d shrink-0"
      style={{ width: size, height: size }}
      title={t.verifiedCreator}
      aria-label={t.verifiedCreator}
    >
      <Check size={Math.max(9, Math.round(size * 0.65))} strokeWidth={3.2} />
    </span>
  );
};

const AVATAR_GRADIENTS = [
  ['#F23868', '#9B5DE5'],
  ['#25F4EE', '#6C5CE7'],
  ['#FF7B54', '#F23868'],
  ['#1ABC9C', '#38BDF8'],
  ['#FFB703', '#F23868'],
  ['#9B5DE5', '#25F4EE'],
];

export const CreatorAvatar: React.FC<{
  displayName: string;
  size?: number;
  isLive?: boolean;
  genreKey?: string;
  avatarUrl?: string | null;
  onClick?: () => void;
}> = ({ displayName, size = 44, isLive = false, genreKey, avatarUrl, onClick }) => {
  const { t } = useAVYRAI18n();
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'TN';

  const hash = displayName.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const [from, to] = AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 select-none ${
        onClick ? 'cursor-pointer hover:scale-105 transition-transform' : ''
      }`}
      style={{
        width: size,
        height: size,
        padding: isLive ? 2.5 : 0,
        background: isLive ? 'linear-gradient(135deg, #F23868, #25F4EE)' : undefined,
      }}
    >
      <div
        className="w-full h-full rounded-full flex items-center justify-center overflow-hidden font-display font-bold text-white shadow-inner border border-white/15"
        style={{
          background: `linear-gradient(135deg, ${from}, ${to})`,
          fontSize: Math.max(11, Math.round(size * 0.36)),
        }}
      >
        {avatarUrl && !imgError ? (
          <img
            src={avatarUrl}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : genreKey && size >= 64 ? (
          <img
            src={getGenreCoverUrl(genreKey)}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover opacity-85"
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      {isLive && (
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded text-[8px] font-extrabold tracking-wider bg-[#F23868] text-white uppercase shadow whitespace-nowrap">
          {t.live}
        </span>
      )}
    </div>
  );
};

export const LivePulseBadge: React.FC<{ label?: string }> = ({ label }) => {
  const { t } = useAVYRAI18n();
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#FF3B7F] text-white text-[10px] font-extrabold tracking-wider uppercase whitespace-nowrap shrink-0 tilt-badge-3d">
      <span className="w-1.5 h-1.5 rounded-full bg-white animate-live-dot" />
      {label ?? t.live}
    </span>
  );
};

export const BackendHealthBadge: React.FC<{ onClick?: () => void }> = ({ onClick }) => {
  const { backendHealth, isProbingBackend } = useAVYRA();
  const { t } = useAVYRAI18n();
  const isOnline = backendHealth.apiReachable;
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
    >
      <span
        className={`w-2 h-2 rounded-full ${
          isProbingBackend
            ? 'bg-[#F59E0B]'
            : isOnline
              ? 'bg-[#22C55E]'
              : 'bg-[#25F4EE]'
        }`}
      />
      <span>{isProbingBackend ? t.checking : isOnline ? t.apiOnline : t.localPreview}</span>
    </button>
  );
};

export const AVYRAEmptyState: React.FC<{
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, subtitle, actionLabel, onAction }) => (
  <div className="flex flex-col items-center justify-center text-center px-6 py-12 rounded-3xl border border-[var(--border-color)] bg-[var(--bg-secondary)] card-3d">
    <img
      src="/assets/images/img_empty_orbit.jpg"
      alt={title}
      referrerPolicy="no-referrer"
      className="w-24 h-24 rounded-full object-cover mb-4 border-2 border-[var(--accent)]/50 shadow-xl float-3d"
    />
    <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">{title}</h3>
    <p className="text-sm text-[var(--text-secondary)] max-w-sm mt-1.5">{subtitle}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-sm font-semibold btn-3d whitespace-nowrap cursor-pointer"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const ThemeSelectorRow: React.FC = () => {
  const { preferences, setThemeMode } = useAVYRA();
  const { t } = useAVYRAI18n();
  const options: {
    mode: AVYRAThemeMode;
    label: string;
    dot: string;
    swatchAccent?: string;
    swatchThird?: string;
  }[] = [
    { mode: AVYRAThemeMode.DARK, label: t.themeDark, dot: '#0A0A0F' },
    { mode: AVYRAThemeMode.LIGHT, label: t.themeLight, dot: '#FFF8FA' },
    {
      mode: AVYRAThemeMode.SYSTEM,
      label: 'System',
      dot: '#0A0A0F',
      swatchAccent: '#FFF8FA',
      swatchThird: '#25F4EE',
    },
    { mode: AVYRAThemeMode.PINK, label: t.themePink, dot: '#C08A5E' },
    {
      mode: AVYRAThemeMode.NEPALI_FESTIVE,
      label: t.themeNepaliFestive,
      dot: '#5E1328',
      swatchAccent: '#EAB308',
      swatchThird: '#188C48',
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
      {options.map((opt) => {
        const active = preferences.themeKey === opt.mode;
        const isFestive = opt.mode === AVYRAThemeMode.NEPALI_FESTIVE;
        const isSystem = opt.mode === AVYRAThemeMode.SYSTEM;
        return (
          <button
            key={opt.mode}
            type="button"
            aria-pressed={active}
            onClick={() => setThemeMode(opt.mode)}
            className={`min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl border text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
              active
                ? isFestive
                  ? 'border-[#EAB308] lg-crystal text-[var(--text-primary)] shadow-[0_6px_18px_-6px_rgba(234,179,8,0.45)]'
                  : 'border-[var(--accent)] lg-crystal text-[var(--text-primary)]'
                : 'lg-floating text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)]/60'
            }`}
          >
            {isFestive || isSystem ? (
              <span
                aria-hidden="true"
                className="w-4 h-4 rounded-full border border-white/35 shrink-0 shadow-inner"
                style={{
                  background: `conic-gradient(${opt.dot} 0deg 140deg, ${opt.swatchAccent} 140deg 250deg, ${opt.swatchThird} 250deg 360deg)`,
                }}
              />
            ) : (
              <span
                aria-hidden="true"
                className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                style={{ backgroundColor: opt.dot }}
              />
            )}
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export function getFilterCssClass(preset?: string): string {
  switch (preset) {
    case 'Himalayan Crisp':
      return 'contrast-110 saturate-125 brightness-105';
    case 'Kathmandu Neon':
      return 'contrast-125 saturate-150 hue-rotate-15';
    case 'Warm Chiya':
      return 'sepia-[.28] contrast-105 brightness-105 saturate-115';
    case 'Monochrome':
      return 'grayscale contrast-125';
    default:
      return '';
  }
}

export const AVYRAVideoPlayer: React.FC<{
  videoUri: string | null;
  genreKey: string;
  isActive: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  onDoubleTapLike?: () => void;
  onProgress?: (pct: number) => void;
  autoAdvance?: boolean;
  onEnded?: () => void;
  playbackRate?: number;
  onCycleSpeed?: () => void;
  filterPreset?: string;
  textOverlay?: string;
  trimStartSec?: number;
  trimEndSec?: number;
  unmuteHint?: string;
  className?: string;
  muteClassName?: string;
}> = ({
  videoUri,
  genreKey,
  isActive,
  isMuted,
  onToggleMute,
  onDoubleTapLike,
  onProgress,
  autoAdvance = false,
  onEnded,
  playbackRate = 1,
  onCycleSpeed,
  filterPreset,
  textOverlay,
  trimStartSec = 0,
  trimEndSec,
  unmuteHint,
  className = '',
  muteClassName = 'top-16 right-3',
}) => {
  const { t } = useAVYRAI18n();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [holdSpeed, setHoldSpeed] = useState<0.5 | 2 | null>(null);
  const [burstHearts, setBurstHearts] = useState<{ id: number; x: number; y: number }[]>([]);
  const lastTapRef = useRef<number>(0);
  const holdTimerRef = useRef<number | null>(null);
  const didHoldRef = useRef<boolean>(false);
  const heartTimersRef = useRef<number[]>([]);

  const resolvedSrc = videoUri || '';
  const hasPlayableVideo =
    Boolean(resolvedSrc) &&
    resolvedSrc !== '/assets/media/demo_video.mp4' &&
    !resolvedSrc.endsWith('/demo_video.mp4');
  const posterUrl = getGenreCoverUrl(genreKey);
  const effectiveSpeed = holdSpeed ?? playbackRate;
  const clipStart = Math.max(0, trimStartSec || 0);
  const clipEnd = trimEndSec && trimEndSec > clipStart ? trimEndSec : null;

  const clearHoldSpeed = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldSpeed(null);
  };

  useEffect(() => {
    setVideoFailed(false);
    setIsPaused(false);
    clearHoldSpeed();
  }, [resolvedSrc]);

  useEffect(() => {
    if (!isActive) {
      clearHoldSpeed();
    }
  }, [isActive]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
      }
      heartTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      heartTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = isMuted;
  }, [isMuted]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.playbackRate = effectiveSpeed;
  }, [effectiveSpeed, resolvedSrc]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (isActive && !isPaused) {
      if (clipStart > 0 && vid.currentTime < clipStart) vid.currentTime = clipStart;
      if (clipEnd && vid.currentTime >= clipEnd) vid.currentTime = clipStart;
      vid.play().catch(() => {
        // Autoplay policy fallback handled by poster + play button
      });
    } else {
      vid.pause();
    }
  }, [isActive, isPaused, resolvedSrc, clipStart, clipEnd]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement | null)?.closest('button')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
    const targetSpeed: 0.5 | 2 = relX < 0.35 ? 0.5 : 2;
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
    }
    didHoldRef.current = false;
    holdTimerRef.current = window.setTimeout(() => {
      didHoldRef.current = true;
      setIsPaused(false);
      setHoldSpeed(targetSpeed);
    }, 260);
  };

  const handleSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (didHoldRef.current) {
      didHoldRef.current = false;
      return;
    }

    const now = Date.now();
    const delta = now - lastTapRef.current;
    lastTapRef.current = now;

    if (delta < 280) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const heartId = now;
      setBurstHearts((prev) => [...prev.slice(-4), { id: heartId, x, y }]);
      const timerId = window.setTimeout(() => {
        setBurstHearts((prev) => prev.filter((h) => h.id !== heartId));
      }, 800);
      heartTimersRef.current.push(timerId);
      onDoubleTapLike?.();
      return;
    }

    setIsPaused((prev) => !prev);
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerUp={clearHoldSpeed}
      onPointerLeave={clearHoldSpeed}
      onPointerCancel={clearHoldSpeed}
      onContextMenu={(e) => e.preventDefault()}
      onClick={handleSurfaceClick}
      className={`relative w-full h-full overflow-hidden bg-black select-none cursor-pointer touch-pan-y ${className}`}
    >
      {/* Background atmospheric cover */}
      <img
        src={posterUrl}
        alt={genreKey}
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover ${getFilterCssClass(filterPreset)} ${
          videoFailed || !hasPlayableVideo ? 'opacity-100' : 'opacity-45'
        }`}
      />

      {hasPlayableVideo && !videoFailed && (
        <video
          key={resolvedSrc}
          ref={videoRef}
          src={resolvedSrc}
          poster={posterUrl}
          playsInline
          loop={!autoAdvance}
          muted={isMuted}
          preload="auto"
          onEnded={() => {
            if (autoAdvance) {
              onEnded?.();
            }
          }}
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            if (clipStart > 0 && Number.isFinite(el.duration) && el.duration > clipStart) {
              el.currentTime = clipStart;
            }
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            if (clipEnd && el.currentTime >= clipEnd) {
              if (autoAdvance) {
                onEnded?.();
              } else {
                el.currentTime = clipStart;
              }
            }
            if (el.duration > 0 && onProgress) {
              const span = clipEnd ? Math.max(0.1, clipEnd - clipStart) : el.duration;
              const offset = clipEnd ? el.currentTime - clipStart : el.currentTime;
              onProgress(Math.min(100, Math.max(0, (offset / span) * 100)));
            }
          }}
          onError={() => {
            setVideoFailed(true);
          }}
          className={`relative z-[var(--z-stage)] w-full h-full object-cover ${getFilterCssClass(filterPreset)}`}
        />
      )}

      {/* Optional creator text overlay */}
      {textOverlay && (
        <div className="absolute inset-x-6 top-1/3 z-[var(--z-fx)] pointer-events-none flex justify-center">
          <span className="px-4 py-2 rounded-xl bg-black/65 backdrop-blur-sm text-white font-display font-bold text-lg text-center shadow-lg border border-white/15">
            {textOverlay}
          </span>
        </div>
      )}

      {/* Tap-and-hold speed HUD (0.5x left hold, 2x right hold) */}
      {holdSpeed !== null && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-[var(--z-fx-top)] pointer-events-none inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full feed-glass-pill text-white text-xs font-mono-num font-extrabold feed-text-shadow shadow-xl">
          <span>{holdSpeed === 0.5 ? '⏪' : '⏩'}</span>
          <span>{formatT(t.feedHoldSpeed, { speed: holdSpeed })}</span>
        </div>
      )}

      {/* Subtle top and bottom scrims for legible controls without dulling video */}
      <div className="absolute inset-0 z-[var(--z-scrim)] pointer-events-none bg-gradient-to-b from-black/26 via-transparent to-black/38" />

      {/* Center play indicator when paused */}
      {isPaused && (
        <div className="absolute inset-0 z-[var(--z-fx)] flex items-center justify-center pointer-events-none">
          <div className="w-16 h-16 rounded-full feed-glass-pill flex items-center justify-center text-white shadow-2xl">
            <Play size={30} fill="currentColor" className="ml-0.5" />
          </div>
        </div>
      )}

      {/* Double-tap heart burst */}
      {burstHearts.map((heart) => (
        <div
          key={heart.id}
          className="absolute z-[var(--z-controls)] pointer-events-none animate-heart-burst text-[#F23868]"
          style={{ left: heart.x - 36, top: heart.y - 36 }}
        >
          <Heart size={72} fill="#F23868" />
        </div>
      ))}

      {/* Mute / Unmute + Optional Speed Controls */}
      <div className={`absolute ${muteClassName} z-[var(--z-controls)] flex items-center gap-1.5`}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleMute();
          }}
          aria-label={isMuted ? t.unmuteVideo : t.muteVideo}
          className="inline-flex items-center gap-1.5 min-h-[40px] min-w-[40px] px-3 rounded-full feed-glass-pill justify-center text-white feed-text-shadow active:scale-95 transition-all cursor-pointer"
        >
          {isMuted ? (
            <VolumeX size={15} className="text-white/95" />
          ) : (
            <Volume2 size={15} className="text-[#25F4EE]" />
          )}
          {isMuted && unmuteHint && (
            <span className="text-[11px] font-semibold pr-0.5 whitespace-nowrap tracking-tight">
              {unmuteHint}
            </span>
          )}
        </button>

        {onCycleSpeed && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCycleSpeed();
            }}
            aria-label={formatT(t.feedSpeedLabel, { speed: effectiveSpeed })}
            className={`inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2.5 rounded-full text-[11px] font-mono-num font-bold active:scale-95 transition-all cursor-pointer ${
              effectiveSpeed !== 1
                ? 'bg-[#25F4EE] border border-[#25F4EE] text-[#090612] shadow-lg'
                : 'feed-glass-pill text-white feed-text-shadow'
            }`}
          >
            {effectiveSpeed}x
          </button>
        )}
      </div>

      {!isPaused && isActive && (
        <span className="sr-only">
          <Pause size={12} />
        </span>
      )}
    </div>
  );
};

