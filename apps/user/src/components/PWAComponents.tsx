import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { useAVYRAI18n } from '../i18n/translations';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { t } = useAVYRAI18n();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E] text-xs font-bold">
        <Smartphone size={13} /> {t.pwaInstalled}
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isInstallable) {
            void install();
          } else {
            setShowGuide(true);
          }
        }}
        className={`inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#25F4EE] to-[#9B5DE5] text-[#090612] font-extrabold shadow-lg btn-3d cursor-pointer whitespace-nowrap ${
          compact ? 'px-3 py-1.5 text-[11px]' : 'px-4 py-2 text-xs w-full sm:w-auto'
        }`}
      >
        <Download size={14} />
        <span>{isIOS ? t.pwaInstallIos : t.pwaInstallApp}</span>
      </button>

      {showGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[var(--z-modal-base)] flex items-center justify-center bg-black/70 p-4"
            onClick={() => setShowGuide(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-[var(--bg-secondary)] glass-3d border border-[var(--border-color)] p-6 space-y-4 text-[var(--text-primary)] shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-base">{t.pwaModalTitle}</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label={t.modalCloseAria}
                  className="w-8 h-8 rounded-full bg-[var(--bg-tertiary)] flex items-center justify-center cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {t.pwaModalDesc}
              </p>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
                {isIOS ? t.pwaIosSteps : t.pwaDesktopSteps}
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2.5 rounded-full bg-[var(--accent)] text-white text-xs font-bold btn-3d cursor-pointer"
              >
                {t.pwaGotIt}
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export const OfflineIndicator: React.FC<{ label?: string }> = ({ label }) => {
  const isOnline = useOnlineStatus();
  const { t } = useAVYRAI18n();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-[74px] md:bottom-4 left-4 z-[var(--z-offline)] flex items-center gap-2 rounded-full bg-[#F59E0B] px-3.5 py-2 text-xs font-extrabold text-[#090612] shadow-xl glass-3d border border-white/30">
      <WifiOff size={14} className="shrink-0" />
      <span className="h-2 w-2 rounded-full bg-[#090612] animate-pulse shrink-0" />
      <span>{label ?? t.offlineBanner}</span>
    </div>
  );
};

