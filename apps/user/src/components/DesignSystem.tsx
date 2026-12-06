import React from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Info,
  RefreshCw,
  Search,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { useAVYRAI18n } from '../i18n/translations';

export type GlassVariant = 'primary' | 'frosted' | 'floating' | 'crystal' | 'dark';

function getGlassClass(variant: GlassVariant): string {
  switch (variant) {
    case 'frosted':
      return 'lg-frosted';
    case 'floating':
      return 'lg-floating';
    case 'crystal':
      return 'lg-crystal';
    case 'dark':
      return 'lg-dark';
    default:
      return 'lg-primary';
  }
}

export const LiquidGlassCard: React.FC<{
  variant?: GlassVariant;
  interactive?: boolean;
  className?: string;
  onClick?: () => void;
  children: React.ReactNode;
}> = ({ variant = 'primary', interactive = false, className = '', onClick, children }) => (
  <div
    onClick={onClick}
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
    className={`rounded-3xl ${getGlassClass(variant)} ${
      interactive ? 'card-3d cursor-pointer hover:border-[var(--accent)]/60' : ''
    } ${className}`}
  >
    {children}
  </div>
);

export const FrostedGlassPanel: React.FC<{
  className?: string;
  children: React.ReactNode;
}> = ({ className = '', children }) => (
  <div className={`rounded-3xl lg-frosted ${className}`}>{children}</div>
);

export const CrystalGlassCard: React.FC<{
  interactive?: boolean;
  className?: string;
  onClick?: () => void;
  children: React.ReactNode;
}> = ({ interactive = false, className = '', onClick, children }) => (
  <div
    onClick={onClick}
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
    className={`rounded-3xl lg-crystal ${interactive ? 'card-3d cursor-pointer' : ''} ${className}`}
  >
    {children}
  </div>
);

export const FloatingGlassButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    active?: boolean;
    size?: 'sm' | 'md';
  }
> = ({ active = false, size = 'md', className = '', children, ...rest }) => (
  <button
    type="button"
    className={`inline-flex items-center justify-center gap-1.5 rounded-full lg-floating font-semibold cursor-pointer transition-all ${
      size === 'sm' ? 'min-h-[38px] px-3 py-1.5 text-xs' : 'min-h-[44px] px-4 py-2 text-xs'
    } ${
      active
        ? 'border-[var(--accent)] text-[var(--accent)] shadow-[0_0_20px_rgba(242,56,104,0.28)]'
        : 'text-[var(--text-primary)] hover:border-[var(--secondary-accent)]/60'
    } ${className}`}
    {...rest}
  >
    {children}
  </button>
);

export const GlassSearchBar: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onClear?: () => void;
  rightSlot?: React.ReactNode;
  className?: string;
}> = ({ value, onChange, placeholder = 'Search...', onClear, rightSlot, className = '' }) => (
  <div
    className={`flex items-center gap-2 rounded-2xl lg-frosted px-3.5 py-2 focus-within:border-[var(--secondary-accent)] transition-colors ${className}`}
  >
    <Search size={16} className="text-[var(--text-secondary)] shrink-0" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="flex-1 min-w-0 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
    />
    {value && onClear && (
      <button
        type="button"
        onClick={onClear}
        aria-label="Clear search"
        className="w-7 h-7 rounded-full bg-[var(--bg-tertiary)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
      >
        <X size={13} />
      </button>
    )}
    {rightSlot}
  </div>
);

export const GlassToolbar: React.FC<{
  className?: string;
  children: React.ReactNode;
}> = ({ className = '', children }) => (
  <div className={`rounded-2xl lg-primary px-3.5 py-2.5 flex flex-wrap items-center gap-2.5 ${className}`}>
    {children}
  </div>
);

export const AVYRACard: React.FC<{
  level?: 1 | 2 | 3 | 4 | 5;
  interactive?: boolean;
  className?: string;
  onClick?: () => void;
  children: React.ReactNode;
}> = ({ level = 1, interactive = false, className = '', onClick, children }) => {
  const surfaceClass =
    level >= 4
      ? 'lg-frosted'
      : level === 3
        ? 'lg-crystal'
        : level === 2
          ? 'lg-primary'
          : 'AVYRA-surface-1';
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
      className={`rounded-2xl ${surfaceClass} ${
        interactive ? 'card-3d cursor-pointer hover:border-[var(--accent)]/60' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
};

export const AVYRAIconButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'surface' | 'ghost' | 'accent';
    size?: 'sm' | 'md';
  }
> = ({ variant = 'surface', size = 'md', className = '', children, ...rest }) => {
  const sizeCls =
    size === 'sm'
      ? 'min-h-[40px] min-w-[40px]'
      : 'min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px]';

  const variantCls =
    variant === 'accent'
      ? 'bg-gradient-to-r from-[#F23868] to-[#FF3158] text-white btn-3d border border-white/20'
      : variant === 'ghost'
        ? 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'
        : 'lg-floating text-[var(--text-primary)] hover:border-[var(--accent)]/60';

  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center rounded-full transition-all active:scale-95 cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${sizeCls} ${variantCls} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

export const AVYRAButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'cyan' | 'gold';
    size?: 'sm' | 'md' | 'lg';
  }
> = ({ variant = 'primary', size = 'md', className = '', children, ...rest }) => {
  const sizeCls =
    size === 'sm'
      ? 'min-h-[40px] px-3.5 py-2 text-xs'
      : size === 'lg'
        ? 'min-h-[48px] px-6 py-3 text-sm'
        : 'min-h-[44px] px-4 py-2 text-xs';

  const variantCls =
    variant === 'primary'
      ? 'bg-gradient-to-r from-[#F23868] to-[#FF3158] text-white border border-white/20 btn-3d font-bold'
      : variant === 'cyan'
        ? 'bg-[#25F4EE] text-[#0B0C10] font-extrabold hover:opacity-90'
        : variant === 'gold'
          ? 'bg-[#FFD166]/15 border border-[#FFD166]/45 text-[#FFD166] font-bold hover:bg-[#FFD166]/25'
          : variant === 'danger'
            ? 'bg-[#EF4444] text-white font-bold hover:opacity-90'
            : variant === 'ghost'
              ? 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)] font-semibold'
              : 'lg-floating text-[var(--text-primary)] hover:border-[var(--accent)]/60 font-semibold';

  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-full transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${sizeCls} ${variantCls} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

export const AVYRAPageHeader: React.FC<{
  title: string;
  subtitle?: string;
  metaText?: string;
  onBack?: () => void;
  backLabel?: string;
  actions?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, metaText, onBack, backLabel, actions, className = '' }) => {
  const { t } = useAVYRAI18n();
  return (
    <header className={`flex flex-wrap items-center justify-between gap-3 ${className}`}>
      <div className="flex items-center gap-3 min-w-0">
        {onBack && (
          <AVYRAIconButton onClick={onBack} aria-label={backLabel ?? t.back}>
            <ArrowLeft size={17} />
          </AVYRAIconButton>
        )}
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] tracking-tight truncate">
            {title}
          </h1>
          {(subtitle || metaText) && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)] mt-0.5">
              {subtitle && <span className="truncate">{subtitle}</span>}
              {subtitle && metaText && <span aria-hidden="true">·</span>}
              {metaText && (
                <span className="font-medium text-[#25F4EE] whitespace-nowrap">{metaText}</span>
              )}
            </div>
          )}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </header>
  );
};

export function AVYRATabs<T extends string = string>({
  tabs,
  activeId,
  onChange,
  className = '',
}: {
  tabs: { id: T; label: string; badge?: string | number; count?: string | number; icon?: React.ReactNode }[];
  activeId: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1.5 rounded-2xl lg-primary ${className}`}
      role="tablist"
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        const badgeValue = tab.badge ?? tab.count;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              active
                ? 'bg-gradient-to-r from-[#F23868] to-[#B388FF] text-white shadow-[0_6px_18px_rgba(242,56,104,0.32)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {badgeValue !== undefined && (
              <span
                className={`font-mono-num text-[11px] font-bold ${
                  active ? 'text-white/90' : 'text-[var(--text-secondary)]'
                }`}
              >
                ({badgeValue})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export const AVYRASectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  metaText?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, metaText, action }) => (
  <div className="flex items-start justify-between gap-3 flex-wrap">
    <div className="min-w-0">
      <div className="flex items-center gap-2 flex-wrap">
        <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--text-primary)]">
          {title}
        </h2>
        {metaText && (
          <span className="text-xs font-semibold text-[#25F4EE]">· {metaText}</span>
        )}
      </div>
      {subtitle && (
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">{subtitle}</p>
      )}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const AVYRASkeleton: React.FC<{ className?: string }> = ({ className = 'h-24 w-full' }) => (
  <div className={`rounded-2xl skeleton-3d ${className}`} aria-hidden="true" />
);

export const AVYRAStatusBanner: React.FC<{
  tone: 'preview' | 'offline' | 'error' | 'info' | 'warning';
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}> = ({ tone, message, onRetry, retryLabel, className = '' }) => {
  const { t } = useAVYRAI18n();
  const styles: Record<typeof tone, string> = {
    preview: 'border-[#B388FF]/45 bg-[#B388FF]/12 text-[var(--text-primary)]',
    offline: 'border-[#F59E0B]/45 bg-[#F59E0B]/12 text-[var(--text-primary)]',
    error: 'border-[#EF4444]/45 bg-[#EF4444]/12 text-[var(--text-primary)]',
    warning: 'border-[#FFD166]/45 bg-[#FFD166]/12 text-[var(--text-primary)]',
    info: 'border-[#25F4EE]/45 bg-[#25F4EE]/12 text-[var(--text-primary)]',
  };

  const Icon =
    tone === 'offline'
      ? WifiOff
      : tone === 'error' || tone === 'warning'
        ? AlertTriangle
        : tone === 'preview'
          ? Sparkles
          : Info;

  return (
    <div
      className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border lg-frosted text-xs ${styles[tone]} ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon size={15} className="shrink-0 opacity-90" />
        <span className="font-medium leading-snug">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full lg-floating text-[11px] font-bold shrink-0 cursor-pointer"
        >
          <RefreshCw size={12} />
          <span>{retryLabel ?? t.retryBtn}</span>
        </button>
      )}
    </div>
  );
};

export const AVYRAMetricTile: React.FC<{
  label: string;
  value: string | number;
  hint?: string;
  accentColor?: string;
}> = ({ label, value, hint, accentColor }) => (
  <AVYRACard level={2} className="p-3.5">
    <div className="text-[11px] font-medium text-[var(--text-secondary)] truncate">{label}</div>
    <div
      className="font-mono-num text-lg sm:text-xl font-extrabold mt-1 truncate"
      style={accentColor ? { color: accentColor } : undefined}
    >
      {value}
    </div>
    {hint && <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 truncate">{hint}</div>}
  </AVYRACard>
);

export const AVYRAConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, message, confirmLabel, cancelLabel, danger = false, onConfirm, onCancel }) => {
  const { t } = useAVYRAI18n();
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-modal-elevated)] flex items-center justify-center bg-black/65 backdrop-blur-md p-4"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl lg-frosted p-5 space-y-4 gift-pop-3d"
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-base font-extrabold text-[var(--text-primary)]">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t.modalCloseAria}
            className="w-8 h-8 rounded-full lg-floating text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{message}</p>
        <div className="flex items-center gap-2 pt-1">
          <AVYRAButton variant="secondary" className="flex-1" onClick={onCancel}>
            {cancelLabel ?? t.cancel}
          </AVYRAButton>
          <AVYRAButton
            variant={danger ? 'danger' : 'primary'}
            className="flex-1"
            onClick={onConfirm}
          >
            {confirmLabel}
          </AVYRAButton>
        </div>
      </div>
    </div>,
    document.body
  );
};

