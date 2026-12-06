import React from 'react';
import {
  Activity,
  AlertTriangle,
  Eye,
  Film,
  Mic,
  Monitor,
  Radio,
  Send,
  Sparkles,
  Users,
  Video,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  CrystalGlassCard,
  FloatingGlassButton,
  LiquidGlassCard,
  AVYRAButton,
  AVYRAConfirmDialog,
  AVYRAIconButton,
  AVYRASkeleton,
  AVYRAStatusBanner,
  type GlassVariant,
} from './DesignSystem';
import { AVYRAEmptyState } from './CommonComponents';
import type { EnumeratedMediaDevice } from '../services/browserBroadcast';

// ===========================================================================
// Unified Cross-Platform Liquid Glass Primitive Aliases
// ===========================================================================

export const GlassPanel: React.FC<{
  variant?: GlassVariant;
  className?: string;
  children: React.ReactNode;
}> = ({ variant = 'frosted', className = '', children }) => (
  <LiquidGlassCard variant={variant} className={className}>
    {children}
  </LiquidGlassCard>
);

export const GlassCard = CrystalGlassCard;
export const GlassButton = AVYRAButton;

export const NeonIconButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    glow?: 'pink' | 'cyan' | 'purple';
    size?: 'sm' | 'md';
  }
> = ({ glow = 'pink', size = 'md', className = '', children, ...rest }) => {
  const glowStyle =
    glow === 'cyan'
      ? 'hover:shadow-[0_0_20px_rgba(37,244,238,0.42)] hover:border-[#25F4EE]'
      : glow === 'purple'
        ? 'hover:shadow-[0_0_20px_rgba(179,136,255,0.42)] hover:border-[#B388FF]'
        : 'hover:shadow-[0_0_20px_rgba(242,56,104,0.42)] hover:border-[#F23868]';
  return (
    <AVYRAIconButton size={size} className={`${glowStyle} ${className}`} {...rest}>
      {children}
    </AVYRAIconButton>
  );
};

export const EmptyState = AVYRAEmptyState;
export const LoadingState: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div className="space-y-3">
    {Array.from({ length: rows }).map((_, i) => (
      <AVYRASkeleton key={i} className="h-20 w-full" />
    ))}
  </div>
);
export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => <AVYRAStatusBanner tone="error" message={message} onRetry={onRetry} />;
export const ConfirmationDialog = AVYRAConfirmDialog;

// ===========================================================================
// Streaming & Gaming Studio Reusable Components
// ===========================================================================

export const StreamStatus: React.FC<{
  state: string;
  providerLabel?: string;
}> = ({ state, providerLabel }) => {
  const upper = state.toUpperCase();
  const isLive = upper === 'LIVE';
  const isWarning = upper === 'RECONNECTING' || upper === 'PREPARING' || upper === 'STARTING';
  const isErr = upper === 'FAILED';

  const dotColor = isLive
    ? 'bg-[#FF3158] animate-pulse'
    : isErr
      ? 'bg-[#EF4444]'
      : isWarning
        ? 'bg-[#FFD166]'
        : 'bg-[#25F4EE]';

  const textColor = isLive
    ? 'text-[#FF3158]'
    : isErr
      ? 'text-[#EF4444]'
      : isWarning
        ? 'text-[#FFD166]'
        : 'text-[var(--text-primary)]';

  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl lg-floating text-xs font-extrabold">
      <span className={`w-2 h-2 rounded-full ${dotColor}`} />
      <span className={`font-mono-num uppercase ${textColor}`}>{upper}</span>
      {providerLabel && (
        <>
          <span className="text-[var(--text-secondary)]">Â·</span>
          <span className="text-[var(--text-secondary)] font-semibold">{providerLabel}</span>
        </>
      )}
    </div>
  );
};

export const ViewerCounter: React.FC<{
  count: number;
  label?: string;
}> = ({ count, label }) => (
  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl lg-floating text-xs font-bold text-[var(--text-primary)]">
    <Eye size={13} className="text-[#25F4EE]" />
    <span className="font-mono-num">{count.toLocaleString()}</span>
    {label && <span className="text-[var(--text-secondary)] font-medium">{label}</span>}
  </div>
);

export const HealthIndicator: React.FC<{
  reachable: boolean;
  label: string;
  detail?: string;
  latencyMs?: number | null;
}> = ({ reachable, label, detail, latencyMs }) => (
  <div className="p-3 rounded-2xl lg-primary flex items-start justify-between gap-2.5">
    <div className="flex items-start gap-2 min-w-0">
      {reachable ? (
        <Wifi size={15} className="text-[#22C55E] shrink-0 mt-0.5" />
      ) : (
        <WifiOff size={15} className="text-[#FFD166] shrink-0 mt-0.5" />
      )}
      <div className="min-w-0">
        <div className="text-xs font-bold text-[var(--text-primary)] truncate">{label}</div>
        {detail && <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{detail}</div>}
      </div>
    </div>
    <span
      className={`font-mono-num text-[11px] font-bold shrink-0 ${
        reachable ? 'text-[#22C55E]' : 'text-[#FFD166]'
      }`}
    >
      {reachable ? (latencyMs != null ? `${latencyMs}ms` : 'OK') : 'OFFLINE'}
    </span>
  </div>
);

export const AudioMeter: React.FC<{
  label: string;
  levelPct: number;
  muted?: boolean;
  accent?: 'cyan' | 'pink';
}> = ({ label, levelPct, muted = false, accent = 'cyan' }) => {
  const clamped = muted ? 0 : Math.max(0, Math.min(100, Math.round(levelPct)));
  const barBg =
    clamped > 85
      ? 'bg-[#EF4444]'
      : accent === 'pink'
        ? 'bg-gradient-to-r from-[#F23868] to-[#FF8FAB]'
        : 'bg-gradient-to-r from-[#25F4EE] to-[#B388FF]';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)] truncate">
          <Mic size={12} className={muted ? 'text-[#EF4444]' : 'text-[#25F4EE]'} />
          <span className="truncate">{label}</span>
        </span>
        <span className="font-mono-num text-[var(--text-secondary)] font-bold">
          {muted ? 'MUTED' : `${clamped}%`}
        </span>
      </div>
      <div className="h-2 rounded-full bg-black/40 border border-white/10 overflow-hidden">
        <div className={`h-full transition-all duration-75 ${barBg}`} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
};

export const DeviceSelector: React.FC<{
  label: string;
  devices: EnumeratedMediaDevice[];
  kind: 'videoinput' | 'audioinput';
  selectedDeviceId: string;
  onChange: (deviceId: string) => void;
}> = ({ label, devices, kind, selectedDeviceId, onChange }) => {
  const filtered = devices.filter((d) => d.kind === kind);
  return (
    <div className="space-y-1">
      <label className="text-[11px] font-bold text-[var(--text-secondary)] flex items-center gap-1.5">
        {kind === 'videoinput' ? (
          <Video size={12} className="text-[#F23868]" />
        ) : (
          <Mic size={12} className="text-[#25F4EE]" />
        )}
        <span>{label}</span>
      </label>
      <select
        value={selectedDeviceId}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--bg-primary)]/70 border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#25F4EE]"
      >
        <option value="">Default System {kind === 'videoinput' ? 'Camera' : 'Microphone'}</option>
        {filtered.map((d) => (
          <option key={d.deviceId} value={d.deviceId}>
            {d.label}
          </option>
        ))}
      </select>
    </div>
  );
};

export const StreamPreview: React.FC<{
  videoRef: React.RefObject<HTMLVideoElement | null>;
  active: boolean;
  mirrored?: boolean;
  filterCssClass?: string;
  fallbackCoverUrl: string;
  placeholderTitle: string;
  placeholderSub: string;
  topLeftBadge?: React.ReactNode;
  topRightBadge?: React.ReactNode;
}> = ({
  videoRef,
  active,
  mirrored = false,
  filterCssClass = '',
  fallbackCoverUrl,
  placeholderTitle,
  placeholderSub,
  topLeftBadge,
  topRightBadge,
}) => (
  <div className="relative w-full aspect-video rounded-3xl overflow-hidden bg-[#0B0C10] border border-white/15 shadow-2xl">
    {active ? (
      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        className={`w-full h-full object-contain bg-black ${mirrored ? '-scale-x-100' : ''} ${filterCssClass}`}
      />
    ) : (
      <div className="relative w-full h-full flex items-center justify-center">
        <img
          src={fallbackCoverUrl}
          alt={placeholderTitle}
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C10] via-[#0B0C10]/60 to-transparent" />
        <div className="relative z-10 text-center px-6 max-w-md space-y-2">
          <div className="w-12 h-12 rounded-2xl lg-crystal mx-auto flex items-center justify-center">
            <Monitor size={22} className="text-[#25F4EE]" />
          </div>
          <div className="font-display text-base font-extrabold text-white">{placeholderTitle}</div>
          <p className="text-xs text-white/70">{placeholderSub}</p>
        </div>
      </div>
    )}
    {(topLeftBadge || topRightBadge) && (
      <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto">{topLeftBadge}</div>
        <div className="pointer-events-auto">{topRightBadge}</div>
      </div>
    )}
  </div>
);

export const SceneSwitcher: React.FC<{
  scenes: Array<{ sceneName: string }>;
  currentScene: string | null;
  onSelectScene: (name: string) => void;
  disabled?: boolean;
}> = ({ scenes, currentScene, onSelectScene, disabled = false }) => {
  if (scenes.length === 0) {
    return (
      <div className="text-xs text-[var(--text-secondary)] py-2">
        Connect local OBS Studio to discover and switch OBS scenes.
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2">
      {scenes.map((scene) => {
        const active = scene.sceneName === currentScene;
        return (
          <FloatingGlassButton
            key={scene.sceneName}
            disabled={disabled}
            active={active}
            onClick={() => onSelectScene(scene.sceneName)}
            className="!rounded-xl !justify-start px-3 truncate"
          >
            <Film size={12} className={active ? 'text-[#F23868]' : 'text-[#25F4EE]'} />
            <span className="truncate">{scene.sceneName}</span>
          </FloatingGlassButton>
        );
      })}
    </div>
  );
};

export const ChatPanel: React.FC<{
  messages: Array<{ id: string; senderName: string; message: string; isGift?: boolean; giftEmoji?: string }>;
  draft: string;
  onDraftChange: (v: string) => void;
  onSend: () => void;
  placeholder?: string;
}> = ({ messages, draft, onDraftChange, onSend, placeholder = 'Send LIVE message...' }) => (
  <div className="flex flex-col h-full min-h-[240px]">
    <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-64">
      {messages.length === 0 ? (
        <div className="text-xs text-[var(--text-secondary)] py-4 text-center">No chat messages yet.</div>
      ) : (
        messages.map((m) => (
          <div
            key={m.id}
            className={`px-3 py-2 rounded-xl text-xs ${
              m.isGift
                ? 'bg-[#F23868]/15 border border-[#F23868]/35 text-[var(--text-primary)]'
                : 'bg-[var(--bg-primary)]/50 border border-white/10 text-[var(--text-primary)]'
            }`}
          >
            <span className="font-bold text-[#25F4EE] mr-1.5">@{m.senderName}</span>
            <span>{m.message}</span>
            {m.giftEmoji && <span className="ml-1">{m.giftEmoji}</span>}
          </div>
        ))
      )}
    </div>
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
      className="mt-2.5 flex items-center gap-2"
    >
      <input
        type="text"
        value={draft}
        onChange={(e) => onDraftChange(e.target.value)}
        placeholder={placeholder}
        className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl bg-[var(--bg-primary)]/70 border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[#25F4EE]"
      />
      <AVYRAIconButton size="sm" variant="accent" type="submit" aria-label="Send">
        <Send size={13} />
      </AVYRAIconButton>
    </form>
  </div>
);

export const GiftAlert: React.FC<{
  senderUsername: string;
  giftName: string;
  emoji: string;
  coins: number;
}> = ({ senderUsername, giftName, emoji, coins }) => (
  <div className="px-3.5 py-2.5 rounded-2xl lg-crystal flex items-center justify-between gap-2 text-xs">
    <div className="flex items-center gap-2 min-w-0">
      <span className="text-lg shrink-0">{emoji}</span>
      <div className="min-w-0 truncate">
        <span className="font-bold text-[var(--text-primary)]">@{senderUsername}</span>{' '}
        <span className="text-[var(--text-secondary)]">sent {giftName}</span>
      </div>
    </div>
    <span className="font-mono-num font-extrabold text-[#FFD166] shrink-0">+{coins}</span>
  </div>
);

export const CreatorNavigationBanner: React.FC<{
  followersCount: number;
  eligible: boolean;
}> = ({ followersCount, eligible }) => (
  <div className="p-3 rounded-2xl lg-primary flex items-center justify-between gap-2 text-xs">
    <div className="flex items-center gap-2 min-w-0">
      {eligible ? (
        <Radio size={14} className="text-[#22C55E] shrink-0" />
      ) : (
        <AlertTriangle size={14} className="text-[#FFD166] shrink-0" />
      )}
      <span className="truncate font-semibold text-[var(--text-primary)]">
        {eligible
          ? 'Creator LIVE unlocked (>1,000 followers)'
          : `Requires >1,000 followers (${followersCount.toLocaleString()} / 1,001)`}
      </span>
    </div>
    <span className="inline-flex items-center gap-1 font-mono-num text-[11px] font-bold text-[#25F4EE] shrink-0">
      <Users size={12} /> {followersCount.toLocaleString()}
    </span>
  </div>
);

export { Activity, Sparkles };

