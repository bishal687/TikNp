import React, { useState } from 'react';
import { Activity, CheckCircle2, RefreshCw, Server, WifiOff } from 'lucide-react';
import { useAVYRA } from '../context/AVYRAContext';
import { useAVYRAI18n } from '../i18n/translations';
import { AVYRAButton, AVYRAPageHeader } from '../components/DesignSystem';

export const BackendCenterScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const {
    preferences,
    backendHealth,
    isProbingBackend,
    updateBackendConfig,
    applyBackendPreset,
    probeBackendHealth,
  } = useAVYRA();
  const { t } = useAVYRAI18n();

  const [host, setHost] = useState(preferences.backendHost);
  const [useTls, setUseTls] = useState(preferences.backendUseTls);
  const [apiPort, setApiPort] = useState(String(preferences.apiPort));
  const [wsPort, setWsPort] = useState(String(preferences.wsPort));
  const [webrtcPort, setWebrtcPort] = useState(String(preferences.webrtcPort));
  const [hlsPort, setHlsPort] = useState(String(preferences.hlsPort));
  const [minioPort, setMinioPort] = useState(String(preferences.minioPort));

  const saveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    updateBackendConfig({
      backendHost: host.trim() || 'localhost',
      backendUseTls: useTls,
      apiPort: Number(apiPort) || 3001,
      wsPort: Number(wsPort) || 3001,
      webrtcPort: Number(webrtcPort) || 8889,
      hlsPort: Number(hlsPort) || 8888,
      minioPort: Number(minioPort) || 9000,
    });
    probeBackendHealth();
  };

  return (
    <div className="AVYRA-page-container space-y-6">
      <AVYRAPageHeader
        onBack={onBack}
        title={t.backendTitle}
        subtitle={t.backendSubtitle}
        actions={
          <AVYRAButton
            size="sm"
            onClick={probeBackendHealth}
            disabled={isProbingBackend}
          >
            <RefreshCw size={14} className={isProbingBackend ? 'animate-spin' : ''} />
            {isProbingBackend ? t.checking : t.backendProbeBtn}
          </AVYRAButton>
        }
      />

      {/* Summary Banner */}
      <div className="p-4 rounded-2xl lg-frosted flex items-start gap-3">
        {backendHealth.apiReachable ? (
          <CheckCircle2 size={20} className="text-[#22C55E] shrink-0 mt-0.5" />
        ) : (
          <WifiOff size={20} className="text-[#25F4EE] shrink-0 mt-0.5" />
        )}
        <div className="space-y-1">
          <div className="font-display font-bold text-sm text-[var(--text-primary)]">
            {backendHealth.socketStatusLabel} ({backendHealth.activePresetLabel})
          </div>
          <p className="text-xs text-[var(--text-secondary)]">{backendHealth.summary}</p>
        </div>
      </div>

      {/* Quick Presets */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          {t.backendPresetsTitle}
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'local' as const, label: 'Localhost Dev (:3001)' },
            { id: 'lan' as const, label: 'Dev LAN (192.168.1.100)' },
            { id: 'staging' as const, label: 'Staging (HTTPS)' },
            { id: 'prod' as const, label: 'Production (api.AVYRA.np)' },
          ].map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                applyBackendPreset(preset.id);
                if (preset.id === 'local') {
                  setHost('localhost');
                  setUseTls(false);
                  setApiPort('3001');
                  setWsPort('3001');
                  setWebrtcPort('8889');
                  setHlsPort('8888');
                } else if (preset.id === 'lan') {
                  setHost('192.168.1.100');
                  setUseTls(false);
                  setApiPort('3001');
                  setWsPort('3001');
                } else if (preset.id === 'staging') {
                  setHost('staging-api.AVYRA.np');
                  setUseTls(true);
                  setApiPort('443');
                  setWsPort('443');
                  setWebrtcPort('443');
                  setHlsPort('443');
                } else {
                  setHost('api.AVYRA.np');
                  setUseTls(true);
                  setApiPort('443');
                  setWsPort('443');
                  setWebrtcPort('443');
                  setHlsPort('443');
                }
              }}
              className="px-3.5 py-2 rounded-xl lg-floating hover:border-[var(--accent)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Host & Port Form */}
      <form
        onSubmit={saveConfig}
        className="p-5 rounded-3xl lg-primary space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-sm text-[var(--text-primary)] flex items-center gap-2">
            <Server size={15} className="text-[var(--accent)]" /> {t.backendEndpointTitle}
          </h2>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={useTls}
              onChange={(e) => setUseTls(e.target.checked)}
              className="accent-[#F23868]"
            />
            {t.backendUseTls}
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="col-span-2 sm:col-span-1">
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
              {t.backendHostLabel}
            </label>
            <input
              type="text"
              value={host}
              onChange={(e) => setHost(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-mono-num"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
              {t.backendApiPort}
            </label>
            <input
              type="number"
              value={apiPort}
              onChange={(e) => setApiPort(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-mono-num"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
              {t.backendWsPort}
            </label>
            <input
              type="number"
              value={wsPort}
              onChange={(e) => setWsPort(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-mono-num"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
              {t.backendWebrtcPort}
            </label>
            <input
              type="number"
              value={webrtcPort}
              onChange={(e) => setWebrtcPort(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-mono-num"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
              {t.backendHlsPort}
            </label>
            <input
              type="number"
              value={hlsPort}
              onChange={(e) => setHlsPort(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-mono-num"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
              {t.backendMinioPort}
            </label>
            <input
              type="number"
              value={minioPort}
              onChange={(e) => setMinioPort(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-mono-num"
            />
          </div>
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-xs font-bold cursor-pointer"
        >
          {t.backendApplyProbe}
        </button>
      </form>

      {/* Port Diagnostic Cards */}
      <div className="space-y-2.5">
        <h2 className="font-display font-bold text-sm text-[var(--text-primary)] flex items-center gap-2">
          <Activity size={15} className="text-[#25F4EE]" /> {t.backendMatrixTitle}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {backendHealth.ports.map((p) => (
            <div
              key={p.service}
              className="p-3.5 rounded-2xl lg-crystal space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-xs text-[var(--text-primary)]">
                  {p.service}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full font-mono-num text-[10px] font-bold ${
                    p.reachable
                      ? 'bg-[#22C55E]/15 text-[#22C55E]'
                      : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
                  }`}
                >
                  :{p.port} â€¢ {p.protocol}
                </span>
              </div>
              <div className="font-mono-num text-[11px] text-[#25F4EE] truncate">{p.url}</div>
              <div className="text-[11px] text-[var(--text-secondary)]">{p.detail}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

