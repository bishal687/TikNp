import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Archive,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Eye,
  MapPin,
  Music2,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Loader2,
  X,
} from 'lucide-react';
import { coreApi, hasCoreToken } from '../services/coreApi';
import { useAVYRA } from '../context/AVYRAContext';
import { useFrontendGaps } from '../context/FrontendGapsContext';
import { CURATED_PHOTO_PRESETS } from '../data/previewFixtures';
import { MUSIC_TRACKS } from '../data/seedData';
import { StoryAudience } from '../types/frontendGaps';
import { useAVYRAI18n } from '../i18n/translations';
import { CreatorAvatar, VerifiedBadge } from './CommonComponents';

export const StoriesTray: React.FC<{
  compact?: boolean;
  className?: string;
}> = ({ compact = false, className = '' }) => {
  const { preferences } = useAVYRA();
  const { stories, seenStoryIds, openStoryViewer, openStoryCreator } = useFrontendGaps();
  const { t } = useAVYRAI18n();

  const activeStories = useMemo(() => stories.filter((s) => !s.isArchived), [stories]);

  return (
    <div className={`flex items-center gap-3 overflow-x-auto no-scrollbar ${className}`}>
      <button
        type="button"
        onClick={openStoryCreator}
        className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group"
      >
        <div
          className={`relative rounded-full p-[2px] border border-dashed border-[#25F4EE]/70 flex items-center justify-center bg-[var(--bg-secondary)] group-hover:border-[#F23868] transition-colors ${
            compact ? 'w-12 h-12' : 'w-14 h-14'
          }`}
        >
          <CreatorAvatar displayName={preferences.myDisplayName} size={compact ? 40 : 48} />
          <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#F23868] text-white flex items-center justify-center shadow border-2 border-[var(--bg-primary)]">
            <Plus size={11} strokeWidth={3} />
          </span>
        </div>
        <span className="text-[10px] font-semibold text-[var(--text-secondary)] max-w-[60px] truncate">
          {t.storiesAdd}
        </span>
      </button>

      {activeStories.map((story) => {
        const isSeen = seenStoryIds.includes(story.id);
        return (
          <button
            key={story.id}
            type="button"
            onClick={() => openStoryViewer(story.id)}
            className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <div
              className={`rounded-full p-[2.5px] ${
                isSeen
                  ? 'bg-[var(--border-color)]'
                  : 'bg-gradient-to-tr from-[#F23868] via-[#B388FF] to-[#25F4EE]'
              }`}
            >
              <div className="rounded-full p-[2px] bg-[var(--bg-primary)]">
                <CreatorAvatar
                  displayName={story.creatorDisplayName}
                  size={compact ? 40 : 48}
                />
              </div>
            </div>
            <span className="text-[10px] font-semibold text-[var(--text-primary)] max-w-[64px] truncate">
              @{story.creatorUsername}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export const StoryViewerModal: React.FC = () => {
  const { showMessage, state: AVYRAState } = useAVYRA();
  const {
    stories,
    activeStoryViewerId,
    closeStoryViewer,
    openStoryViewer,
    reactToStory,
    toggleStoryHighlight,
    toggleStoryArchive,
    deleteStory,
  } = useFrontendGaps();
  const { t } = useAVYRAI18n();

  const [replyText, setReplyText] = useState('');
  const [showViewersDrawer, setShowViewersDrawer] = useState(false);

  const visibleStories = useMemo(() => stories.filter((s) => !s.isArchived), [stories]);
  const currentIdx = useMemo(
    () => visibleStories.findIndex((s) => s.id === activeStoryViewerId),
    [visibleStories, activeStoryViewerId]
  );
  const activeStory = currentIdx >= 0 ? visibleStories[currentIdx] : null;

  if (!activeStory || typeof document === 'undefined') return null;

  const goPrev = () => {
    if (currentIdx > 0) {
      openStoryViewer(visibleStories[currentIdx - 1].id);
    }
  };

  const goNext = () => {
    if (currentIdx < visibleStories.length - 1) {
      openStoryViewer(visibleStories[currentIdx + 1].id);
    } else {
      closeStoryViewer();
    }
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    const text = replyText.trim();
    if (!text || !activeStory) return;
    if (!hasCoreToken()) {
      showMessage('Please sign in to reply to stories.');
      return;
    }
    void coreApi
      .replyToStory(activeStory.id, text)
      .then(() => showMessage(`Reply sent to @${activeStory.creatorUsername}`))
      .catch(() => showMessage('Could not send reply.'));
    setReplyText('');
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-modal-fullscreen)] bg-black/95 flex items-center justify-center p-0 sm:p-4"
      onClick={closeStoryViewer}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full h-dvh sm:h-[88dvh] sm:max-w-[420px] sm:rounded-3xl overflow-hidden bg-[#0B0C10] border border-white/15 flex flex-col justify-between"
      >
        {activeStory.mediaUrl ? (
          <img
            src={activeStory.mediaUrl}
            alt={activeStory.textSticker || activeStory.creatorDisplayName}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className={`absolute inset-0 bg-gradient-to-br ${activeStory.gradientClass}`} />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/10 to-black/52 pointer-events-none" />

        {/* Tap Nav Zones */}
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous story"
          className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-[var(--z-controls)] w-9 h-9 rounded-full feed-glass-pill text-white items-center justify-center cursor-pointer"
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          onClick={goNext}
          aria-label="Next story"
          className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-[var(--z-controls)] w-9 h-9 rounded-full feed-glass-pill text-white items-center justify-center cursor-pointer"
        >
          <ChevronRight size={18} />
        </button>

        {/* Top Progress + Header */}
        <div className="relative z-[var(--z-controls)] p-3.5 pt-[max(14px,env(safe-area-inset-top))] space-y-2.5">
          <div className="flex items-center gap-1">
            {visibleStories.map((st, idx) => (
              <div key={st.id} className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    idx <= currentIdx ? 'w-full bg-white' : 'w-0'
                  }`}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <CreatorAvatar displayName={activeStory.creatorDisplayName} size={36} />
              <div className="min-w-0 text-white">
                <div className="flex items-center gap-1 text-xs font-bold truncate">
                  <span className="truncate">{activeStory.creatorDisplayName}</span>
                  {activeStory.creatorVerified && <VerifiedBadge size={12} />}
                </div>
                <div className="text-[10px] text-white/75 truncate">
                  @{activeStory.creatorUsername} Â· {activeStory.createdAtLabel} Â· {activeStory.audience}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  toggleStoryHighlight(activeStory.id);
                  showMessage(
                    activeStory.isHighlighted ? 'Removed from Highlights' : t.storiesHighlighted
                  );
                }}
                className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                  activeStory.isHighlighted ? 'bg-[#FFD166] text-[#0B0C10]' : 'feed-glass-pill text-white'
                }`}
                title={t.storiesSaveHighlight}
              >
                <Bookmark size={15} />
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleStoryArchive(activeStory.id);
                  showMessage(t.storiesArchived);
                  closeStoryViewer();
                }}
                className="w-9 h-9 rounded-full feed-glass-pill text-white flex items-center justify-center cursor-pointer"
                title={t.storiesArchive}
              >
                <Archive size={15} />
              </button>
              {activeStory.creatorId === AVYRAState.preferences.serverUserId && (
                <button
                  type="button"
                  onClick={() => {
                    deleteStory(activeStory.id);
                    showMessage('Story deleted.');
                    closeStoryViewer();
                  }}
                  className="w-9 h-9 rounded-full feed-glass-pill text-[#FF5CA8] flex items-center justify-center cursor-pointer"
                  title="Delete story"
                >
                  <Trash2 size={15} />
                </button>
              )}
              <button
                type="button"
                onClick={closeStoryViewer}
                aria-label={t.modalCloseAria}
                className="w-9 h-9 rounded-full feed-glass-pill text-white flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Center Sticker & Metadata */}
        <div
          onClick={goNext}
          className="relative z-[var(--z-stage)] flex-1 flex flex-col items-center justify-center px-6 text-center cursor-pointer"
        >
          {activeStory.textSticker && (
            <div className="px-4 py-2.5 rounded-2xl feed-glass-surface text-white font-display font-bold text-base shadow-xl feed-text-shadow">
              {activeStory.textSticker}
            </div>
          )}
          <div className="mt-3 flex items-center justify-center gap-2 flex-wrap text-[11px] text-white/95 feed-text-shadow">
            {activeStory.locationTag && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full feed-glass-pill">
                <MapPin size={11} className="text-[#25F4EE]" /> {activeStory.locationTag}
              </span>
            )}
            {activeStory.musicTag && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full feed-glass-pill">
                <Music2 size={11} className="text-[#F23868]" /> {activeStory.musicTag}
              </span>
            )}
          </div>
        </div>

        {/* Bottom Reactions + Viewers + Reply */}
        <div className="relative z-[var(--z-controls)] p-3.5 pb-[max(14px,env(safe-area-inset-bottom))] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {['â¤ï¸', 'ðŸ”¥', 'ðŸ‘', 'ðŸ”ï¸', 'ðŸ¥Ÿ'].map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => reactToStory(activeStory.id, emoji)}
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-base transition-transform hover:scale-110 cursor-pointer ${
                    activeStory.myReaction === emoji
                      ? 'bg-[#F23868] scale-110 shadow'
                      : 'feed-glass-pill'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowViewersDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full feed-glass-pill text-white text-[11px] font-bold feed-text-shadow cursor-pointer"
            >
              <Eye size={13} />
              <span className="font-mono-num">{activeStory.viewersPreview.length}</span>
            </button>
          </div>

          {showViewersDrawer && (
            <div className="p-3 rounded-2xl bg-[#14161C]/95 border border-white/15 space-y-2 max-h-40 overflow-y-auto">
              <div className="text-[11px] font-bold text-white/80 flex items-center justify-between">
                <span>{t.storiesViewersTitle}</span>
              </div>
              {activeStory.viewersPreview.length === 0 ? (
                <div className="text-[11px] text-white/60">{t.storiesViewersEmpty}</div>
              ) : (
                activeStory.viewersPreview.map((v) => (
                  <div key={v.username} className="flex items-center justify-between text-xs text-white">
                    <span>
                      @{v.username} <span className="text-white/60">Â· {v.viewedAt}</span>
                    </span>
                    {v.reaction && <span>{v.reaction}</span>}
                  </div>
                ))
              )}
            </div>
          )}

          <form onSubmit={handleSendReply} className="flex items-center gap-2">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={t.storiesViewerReplyPlaceholder}
              className="flex-1 min-h-[40px] px-4 rounded-full feed-glass-pill text-xs text-white placeholder:text-white/70 focus:outline-none focus:border-[#25F4EE]"
            />
            <button
              type="submit"
              disabled={!replyText.trim()}
              className="w-10 h-10 rounded-full bg-[#F23868] text-white flex items-center justify-center disabled:opacity-45 cursor-pointer shrink-0"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      </div>
    </div>,
    document.body
  );
};

export const StoryCreatorModal: React.FC = () => {
  const { preferences, showMessage } = useAVYRA();
  const { showStoryCreatorModal, closeStoryCreator, createStory } = useFrontendGaps();
  const { t } = useAVYRAI18n();

  const [sticker, setSticker] = useState('Morning vibes from Nepal ðŸ”ï¸');
  const [musicTag, setMusicTag] = useState(MUSIC_TRACKS[0]?.title ?? 'Resham Firiri');
  const [locationTag, setLocationTag] = useState(preferences.myLocation || 'Kathmandu, Nepal');
  const [audience, setAudience] = useState<StoryAudience>('Public');
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(
    CURATED_PHOTO_PRESETS[0]?.imageUrl ?? null
  );
  const [gradientClass, setGradientClass] = useState('from-[#F23868] via-[#B388FF] to-[#25F4EE]');
  const [uploading, setUploading] = useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const handleFilePick = (file: File) => {
    if (!hasCoreToken()) {
      showMessage('Please sign in to upload media.');
      return;
    }
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = String(reader.result ?? '');
        const base64 = dataUrl.split(',')[1] ?? '';
        const res = await coreApi.uploadMedia({
          filename: file.name,
          contentType: file.type || 'image/jpeg',
          dataBase64: base64,
        });
        setSelectedPhoto(res.url);
      } catch {
        showMessage('Media upload failed.');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  if (!showStoryCreatorModal || typeof document === 'undefined') return null;

  const handlePublish = () => {
    if (!hasCoreToken()) {
      showMessage('Please sign in to publish a story.');
      return;
    }
    createStory({
      creatorUsername: preferences.myUsername,
      creatorDisplayName: preferences.myDisplayName,
      textSticker: sticker.trim() || 'AVYRA Story',
      musicTag: musicTag.trim() || undefined,
      locationTag: locationTag.trim() || undefined,
      audience,
      mediaUrl: selectedPhoto,
      gradientClass,
    });
    showMessage(t.storiesPublishBtn);
    closeStoryCreator();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-modal-elevated)] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-0 sm:p-4"
      onClick={closeStoryCreator}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl AVYRA-surface-5 overflow-hidden gift-pop-3d"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-2">
            <Sparkles size={17} className="text-[#F23868]" />
            <h3 className="font-display text-base font-extrabold text-[var(--text-primary)]">
              {t.storiesCreatorTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={closeStoryCreator}
            aria-label={t.modalCloseAria}
            className="w-8 h-8 rounded-full bg-[var(--bg-tertiary)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {/* Preview Canvas */}
          <div className="relative h-52 rounded-2xl overflow-hidden border border-[var(--border-color)] flex items-center justify-center">
            {selectedPhoto ? (
              <img src={selectedPhoto} alt={sticker} className="absolute inset-0 w-full h-full object-cover" />
            ) : (
              <div className={`absolute inset-0 bg-gradient-to-br ${gradientClass}`} />
            )}
            <div className="absolute inset-0 bg-black/30" />
            <div className="relative z-[var(--z-stage)] px-4 py-2 rounded-2xl bg-black/60 border border-white/20 text-white font-display font-bold text-sm text-center max-w-[85%]">
              {sticker || 'AVYRA Story'}
            </div>
          </div>

          {/* Background Selector */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFilePick(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              title="Upload photo or video"
              className="w-14 h-14 rounded-xl bg-white/5 border-2 border-dashed border-white/25 shrink-0 flex items-center justify-center text-white/70 hover:border-[#25F4EE] hover:text-[#25F4EE] disabled:opacity-50 cursor-pointer"
            >
              {uploading ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedPhoto(null);
                setGradientClass('from-[#F23868] via-[#B388FF] to-[#25F4EE]');
              }}
              className={`w-14 h-14 rounded-xl bg-gradient-to-br from-[#F23868] via-[#B388FF] to-[#25F4EE] shrink-0 border-2 cursor-pointer ${
                !selectedPhoto ? 'border-white' : 'border-transparent'
              }`}
            />
            {CURATED_PHOTO_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPhoto(p.imageUrl)}
                className={`w-14 h-14 rounded-xl overflow-hidden shrink-0 border-2 cursor-pointer ${
                  selectedPhoto === p.imageUrl ? 'border-[#25F4EE]' : 'border-transparent'
                }`}
              >
                <img src={p.imageUrl} alt={p.title} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                {t.storiesStickerLabel}
              </label>
              <input
                type="text"
                value={sticker}
                onChange={(e) => setSticker(e.target.value)}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                  {t.storiesMusicLabel}
                </label>
                <select
                  value={musicTag}
                  onChange={(e) => setMusicTag(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)]"
                >
                  {MUSIC_TRACKS.map((m) => (
                    <option key={m.id} value={m.title}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                  {t.storiesLocationLabel}
                </label>
                <input
                  type="text"
                  value={locationTag}
                  onChange={(e) => setLocationTag(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                {t.storiesAudienceLabel}
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(['Public', 'Friends', 'Close Friends'] as StoryAudience[]).map((aud) => (
                  <button
                    key={aud}
                    type="button"
                    onClick={() => setAudience(aud)}
                    className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      audience === aud
                        ? 'border-[#25F4EE] bg-[#25F4EE]/15 text-[#25F4EE]'
                        : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {aud}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePublish}
            className="w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#F23868] to-[#B388FF] text-white font-display font-extrabold text-sm btn-3d cursor-pointer"
          >
            {t.storiesPublishBtn}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

