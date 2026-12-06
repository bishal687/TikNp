import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Clapperboard,
  Monitor,
  Play,
  Scissors,
  Trash2,
} from 'lucide-react';
import type { AppRoute } from '../types/AVYRA';
import { useAVYRA } from '../context/AVYRAContext';
import { useAVYRAI18n } from '../i18n/translations';
import {
  deleteRecordingBlob,
  loadRecordingBlobUrl,
} from '../services/browserBroadcast';
import { platformApi, type VerifiedRecordingDto } from '../services/platformClient';
import {
  AVYRAButton,
  AVYRAPageHeader,
  AVYRAStatusBanner,
} from '../components/DesignSystem';
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/StudioPrimitives';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const RecordingsScreen: React.FC<{
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ onBack, onNavigate }) => {
  const { preferences, showMessage } = useAVYRA();
  const { t } = useAVYRAI18n();
  const [recordings, setRecordings] = useState<VerifiedRecordingDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<VerifiedRecordingDto | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [blobMissing, setBlobMissing] = useState(false);
  const [highlightLabel, setHighlightLabel] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<VerifiedRecordingDto | null>(null);
  const videoElRef = React.useRef<HTMLVideoElement | null>(null);

  const loadList = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await platformApi.listRecordings();
      setRecordings(res.recordings);
      if (res.recordings.length > 0 && !selected) {
        setSelected(res.recordings[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load recordings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadList();
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!selected) {
      setPreviewUrl(null);
      setBlobMissing(false);
      return;
    }

    setBlobMissing(false);
    void loadRecordingBlobUrl(selected.localBlobKey).then((url) => {
      if (cancelled) return;
      if (!url) {
        setPreviewUrl(null);
        setBlobMissing(true);
      } else {
        setPreviewUrl(url);
        setBlobMissing(false);
      }
    });

    // URLs are cached by blob key in browserBroadcast so the clip stays
    // playable when handed off to Create / Short Studio.
    return () => {
      cancelled = true;
    };
  }, [selected?.id, selected?.localBlobKey]);

  const handleAddHighlight = async () => {
    if (!selected) return;
    const atSec = Math.round(videoElRef.current?.currentTime ?? 0);
    try {
      const res = await platformApi.addHighlight(
        selected.id,
        atSec,
        highlightLabel.trim() || `Clutch Moment (${atSec}s)`
      );
      setRecordings((prev) => prev.map((r) => (r.id === res.recording.id ? res.recording : r)));
      setSelected(res.recording);
      setHighlightLabel('');
      showMessage(`Added highlight marker at ${atSec}s`);
    } catch (err) {
      showMessage(err instanceof Error ? err.message : 'Could not add highlight.');
    }
  };

  const handleTrimUpdate = async (start: number, end: number) => {
    if (!selected) return;
    try {
      const res = await platformApi.updateTrim(selected.id, start, end);
      setRecordings((prev) => prev.map((r) => (r.id === res.recording.id ? res.recording : r)));
      setSelected(res.recording);
      showMessage(`Clip trim updated (${res.recording.clipStartSec}s â€“ ${res.recording.clipEndSec}s)`);
    } catch (err) {
      showMessage(err instanceof Error ? err.message : 'Trim update failed.');
    }
  };

  const openInCreate = async () => {
    if (!selected) return;
    const url = previewUrl ?? (await loadRecordingBlobUrl(selected.localBlobKey));
    if (!url) {
      setBlobMissing(true);
      showMessage('Clip file is missing from this browser. Record a fresh clip to edit it.');
      return;
    }
    onNavigate({
      name: 'Create',
      aiDraft: {
        videoUrl: url,
        filterPreset: 'Kathmandu Neon',
        speed: 1,
        textOverlay: selected.gameCategory,
        soundId: 'm5',
        trimStart: selected.clipStartSec,
        trimEnd: selected.clipEndSec,
        caption: `${selected.title} #NepalGaming #AVYRA`,
        hashtagsText: '#NepalGaming #AVYRA',
        genreKey: 'gaming',
        appliedDesignName: selected.title,
        sourceLabel: `Recording Â· ${selected.captureSource.replace('_', ' ')}`,
      },
    });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteRecordingBlob(deleteTarget.localBlobKey);
    await platformApi.deleteRecording(deleteTarget.id);
    setRecordings((prev) => prev.filter((r) => r.id !== deleteTarget.id));
    if (selected?.id === deleteTarget.id) {
      setSelected(null);
    }
    setDeleteTarget(null);
    showMessage('Recording removed from browser storage & metadata index.');
  };

  return (
    <div className="AVYRA-page-container space-y-6">
      <AVYRAPageHeader
        onBack={onBack}
        title={t.recordingsTitle}
        subtitle={t.recordingsSub}
        actions={
          <AVYRAButton
            size="sm"
            variant="primary"
            onClick={() => onNavigate({ name: 'GoLivePreview', initialMode: 'gaming' })}
          >
            <Monitor size={14} /> Capture in Gaming Studio
          </AVYRAButton>
        }
      />

      {loading ? (
        <LoadingState rows={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadList} />
      ) : recordings.length === 0 ? (
        <EmptyState
          title={t.recordingsEmpty}
          subtitle={t.recordingsEmptySub}
          actionLabel="Open Go LIVE"
          onAction={() => onNavigate({ name: 'GoLivePreview', initialMode: 'gaming' })}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-start">
          {/* Recordings List */}
          <div className="space-y-2.5">
            {recordings.map((rec) => {
              const active = selected?.id === rec.id;
              return (
                <div
                  key={rec.id}
                  onClick={() => setSelected(rec)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setSelected(rec)}
                  className={`p-3.5 rounded-2xl cursor-pointer transition-all space-y-1.5 ${
                    active ? 'lg-crystal !border-[#25F4EE]' : 'lg-primary hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-[var(--text-primary)] truncate">
                      {rec.title}
                    </span>
                    <span className="font-mono-num text-[11px] font-bold text-[#25F4EE] shrink-0">
                      {rec.durationSec}s
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                    <span>{rec.gameCategory}</span>
                    <span className="font-mono-num">{formatBytes(rec.sizeBytes)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-[var(--text-secondary)]">
                    <span>{rec.verified ? 'Verified MediaRecorder Clip' : 'Unverified'}</span>
                    <span>{rec.highlights.length} markers</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Recording Inspector & Clip Trimmer */}
          {selected && (
            <div className="rounded-3xl lg-primary p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-extrabold text-[var(--text-primary)] truncate">
                    {selected.title}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Captured via {selected.captureSource.replace('_', ' ')} Â· {formatBytes(selected.sizeBytes)} Â· Retention {selected.retentionDays}d
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <AVYRAButton
                    size="sm"
                    variant="secondary"
                    disabled={blobMissing}
                    title={blobMissing ? 'Clip file is not available in this browser' : undefined}
                    onClick={() => void openInCreate()}
                  >
                    <Clapperboard size={13} /> Edit as Short
                  </AVYRAButton>
                  <AVYRAButton
                    size="sm"
                    variant="danger"
                    onClick={() => setDeleteTarget(selected)}
                  >
                    <Trash2 size={13} /> Delete
                  </AVYRAButton>
                </div>
              </div>

              {blobMissing ? (
                <AVYRAStatusBanner
                  tone="warning"
                  message="Video binary belongs to a different browser session or was cleared from local IndexedDB storage. Record a fresh clip in this browser to preview playback."
                />
              ) : previewUrl ? (
                <video
                  ref={videoElRef}
                  src={previewUrl}
                  controls
                  playsInline
                  className="w-full aspect-video rounded-2xl bg-black border border-white/10"
                />
              ) : (
                <LoadingState rows={1} />
              )}

              {/* Clip Trim & Highlight Controls */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="p-3.5 rounded-2xl lg-frosted space-y-2.5">
                  <div className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                    <Scissors size={14} className="text-[#F23868]" /> Clip Trim Window
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-[var(--text-secondary)]">
                    <span>Start: {selected.clipStartSec}s</span>
                    <span>End: {selected.clipEndSec}s</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, selected.durationSec - 1)}
                      value={selected.clipStartSec}
                      onChange={(e) => void handleTrimUpdate(Number(e.target.value), selected.clipEndSec)}
                      className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-mono-num"
                    />
                    <input
                      type="number"
                      min={1}
                      max={selected.durationSec}
                      value={selected.clipEndSec}
                      onChange={(e) => void handleTrimUpdate(selected.clipStartSec, Number(e.target.value))}
                      className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-mono-num"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl lg-frosted space-y-2.5">
                  <div className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                    <BookmarkPlus size={14} className="text-[#25F4EE]" /> Highlight Markers
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={highlightLabel}
                      onChange={(e) => setHighlightLabel(e.target.value)}
                      placeholder="Highlight note (optional)"
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs"
                    />
                    <AVYRAButton size="sm" variant="cyan" onClick={handleAddHighlight}>
                      <Play size={11} /> Mark
                    </AVYRAButton>
                  </div>
                  {selected.highlights.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {selected.highlights.map((hl) => (
                        <button
                          key={hl.id}
                          type="button"
                          onClick={() => {
                            if (videoElRef.current) {
                              videoElRef.current.currentTime = hl.atSec;
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white/10 text-[11px] font-mono-num text-[#25F4EE] hover:bg-[#25F4EE]/20 cursor-pointer"
                        >
                          @{hl.atSec}s Â· {hl.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="text-[11px] text-[var(--text-secondary)]">
                Creator @{preferences.myUsername} Â· Local browser IndexedDB clips remain private on this device unless explicitly exported to Short Studio.
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete Recording?"
        message="This permanently removes the recorded video blob from browser IndexedDB and deletes its metadata record."
        confirmLabel="Delete Recording"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};

