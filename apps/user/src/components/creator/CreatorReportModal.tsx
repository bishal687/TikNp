import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { Flag, ShieldAlert, X } from 'lucide-react';
import { CreatorProfile } from '../../types/AVYRA';
import { useAVYRA } from '../../context/AVYRAContext';
import { triggerHaptic } from '../../services/AVYRAEffects';
import { formatT, useAVYRAI18n } from '../../i18n/translations';

export interface CreatorReportModalProps {
  open: boolean;
  creator: CreatorProfile;
  onClose: () => void;
}

export const CreatorReportModal: React.FC<CreatorReportModalProps> = ({
  open,
  creator,
  onClose,
}) => {
  const { reportContent, preferences } = useAVYRA();
  const { t } = useAVYRAI18n();
  const titleId = useId();
  const detailsId = useId();

  const reasons = [
    t.reportReason1,
    t.reportReason2,
    t.reportReason3,
    t.reportReason4,
    t.reportReason5,
  ];

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [details, setDetails] = useState('');

  useEffect(() => {
    if (!open) return;
    setSelectedIdx(0);
    setDetails('');

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, creator.id, onClose]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    triggerHaptic('button3d', preferences.hapticsEnabled);
    const baseReason = reasons[selectedIdx] ?? reasons[0];
    const trimmedDetails = details.trim();
    const finalReason = trimmedDetails ? `${baseReason}: ${trimmedDetails}` : baseReason;
    reportContent(`@${creator.username}`, finalReason);
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-modal-top)] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-0 sm:p-4"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl AVYRA-surface-5 glass-3d gift-pop-3d overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border-color)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/35 text-[#EF4444] flex items-center justify-center shrink-0">
              <ShieldAlert size={18} />
            </div>
            <div className="min-w-0">
              <h2
                id={titleId}
                className="font-display text-base font-extrabold text-[var(--text-primary)] truncate"
              >
                {t.reportCreatorTitle}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                {formatT(t.reportTarget, {
                  label: `${creator.displayName} (@${creator.username})`,
                })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.modalCloseAria}
            className="w-10 h-10 rounded-full bg-[var(--surface-2)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 min-h-0 p-5 space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              {t.reportSelectReason}
            </div>
            <div className="space-y-2" role="radiogroup" aria-label={t.reportSelectReason}>
              {reasons.map((reason, idx) => {
                const active = selectedIdx === idx;
                return (
                  <button
                    key={reason}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      triggerHaptic('tap', preferences.hapticsEnabled);
                      setSelectedIdx(idx);
                    }}
                    className={`w-full min-h-[44px] flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl border text-left text-sm cursor-pointer transition-colors ${
                      active
                        ? 'border-[#EF4444] bg-[#EF4444]/12 text-[var(--text-primary)] font-semibold'
                        : 'border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-secondary)] hover:border-[#EF4444]/40 hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="leading-snug">{reason}</span>
                    <Flag
                      size={14}
                      className={`shrink-0 ${active ? 'text-[#EF4444]' : 'opacity-40'}`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={detailsId}
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              {t.reportDetailsLabel}
            </label>
            <textarea
              id={detailsId}
              rows={2}
              maxLength={280}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder={t.reportDetailsPlaceholder}
              className="w-full rounded-2xl bg-[var(--surface-2)] border border-[var(--border-color)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/65 focus:border-[#EF4444] outline-none resize-none"
            />
          </div>

          <div className="flex items-center gap-2.5 pt-1 pb-[max(0px,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[var(--surface-2)] border border-[var(--border-color)] text-sm font-bold text-[var(--text-primary)] hover:border-[var(--secondary-accent)] whitespace-nowrap cursor-pointer transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[44px] px-5 py-2.5 rounded-full bg-[#EF4444] text-white text-sm font-bold hover:brightness-110 whitespace-nowrap cursor-pointer btn-3d inline-flex items-center justify-center gap-2"
            >
              <Flag size={14} />
              <span>{t.reportSubmit}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

