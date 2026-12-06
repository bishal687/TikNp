import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  MessageSquare,
  Repeat2,
  Scissors,
  Send,
  Share2,
  Users,
  X,
} from 'lucide-react';
import { AppRoute } from '../types/AVYRA';
import { MUSIC_TRACKS } from '../data/seedData';
import { useAVYRA } from '../context/AVYRAContext';
import { useFrontendGaps } from '../context/FrontendGapsContext';
import { triggerHaptic } from '../services/AVYRAEffects';
import { formatT, useAVYRAI18n } from '../i18n/translations';
import { CreatorAvatar } from './CommonComponents';

export interface ShareTargetPayload {
  kind: 'video' | 'profile' | 'live';
  id: string;
  title: string;
  subtitle: string;
  shareUrl: string;
  postId?: string;
}

export const ShareSheetModal: React.FC<{
  target: ShareTargetPayload | null;
  onClose: () => void;
  onShared?: () => void;
}> = ({ target, onClose, onShared }) => {
  const {
    state,
    preferences,
    sendDirectMediaShare,
    incrementShare,
    toggleSave,
    showMessage,
  } = useAVYRA();
  const { repostedPostIds, toggleRepost } = useFrontendGaps();
  const { t } = useAVYRAI18n();
  const [copied, setCopied] = useState(false);
  const [sentToIds, setSentToIds] = useState<Record<string, boolean>>({});
  const [friendFilter, setFriendFilter] = useState('');

  if (!target || typeof document === 'undefined') return null;

  const targetPost =
    target.kind === 'video' && target.postId
      ? state.posts.find((p) => p.id === target.postId)
      : undefined;
  const isReposted = Boolean(targetPost && repostedPostIds.includes(targetPost.id));

  const dispatchRoute = (route: AppRoute) => {
    window.dispatchEvent(new CustomEvent<AppRoute>('AVYRA:navigate', { detail: route }));
  };

  const friends = state.creators.filter(
    (c) =>
      !c.isBlocked &&
      (c.displayName.toLowerCase().includes(friendFilter.toLowerCase()) ||
        c.username.toLowerCase().includes(friendFilter.toLowerCase()))
  );

  const recordPlatformShare = (platformName: string) => {
    triggerHaptic('button3d', preferences.hapticsEnabled);
    if (target.kind === 'video' && target.postId) {
      incrementShare(target.postId);
    }
    onShared?.();
    showMessage(formatT(t.shareSharedTo, { platform: platformName }));
  };

  const handleCopy = async () => {
    triggerHaptic('button3d', preferences.hapticsEnabled);
    try {
      await navigator.clipboard?.writeText(target.shareUrl);
    } catch {
      // Fallback ignored
    }
    if (target.kind === 'video' && target.postId) {
      incrementShare(target.postId);
    }
    setCopied(true);
    onShared?.();
    showMessage(t.shareCopied);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleNativeShare = async () => {
    triggerHaptic('button3d', preferences.hapticsEnabled);
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: target.title,
          text: target.subtitle,
          url: target.shareUrl,
        });
        if (target.kind === 'video' && target.postId) incrementShare(target.postId);
        onShared?.();
        onClose();
        return;
      } catch {
        // User cancelled or blocked in iframe; fallback to copy
      }
    }
    await handleCopy();
  };

  const encodedText = encodeURIComponent(`${target.title} â€” ${target.subtitle} ${target.shareUrl}`);
  const encodedUrl = encodeURIComponent(target.shareUrl);

  const socialPlatforms = [
    {
      name: 'WhatsApp',
      bg: 'from-[#22C55E] to-[#16A34A]',
      emoji: 'ðŸ’¬',
      href: `https://wa.me/?text=${encodedText}`,
    },
    {
      name: 'Facebook',
      bg: 'from-[#1877F2] to-[#0C5AC8]',
      emoji: 'ðŸ“˜',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    },
    {
      name: 'X / Twitter',
      bg: 'from-[#1F2937] to-[#090612]',
      emoji: 'ð•',
      href: `https://twitter.com/intent/tweet?text=${encodedText}`,
    },
    {
      name: 'Telegram',
      bg: 'from-[#38BDF8] to-[#0284C7]',
      emoji: 'âœˆï¸',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(target.title)}`,
    },
  ];

  const sheetTitle =
    target.kind === 'video'
      ? t.shareTitleReel
      : target.kind === 'profile'
        ? t.shareTitleProfile
        : t.shareTitleLive;

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-modal-sheet)] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--bg-secondary)] glass-3d border border-[var(--border-color)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] space-y-4 text-[var(--text-primary)] shadow-2xl gift-pop-3d"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display font-bold text-base">{sheetTitle}</h3>
            <p className="text-xs text-[var(--text-secondary)] truncate max-w-[280px]">
              {target.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.shareCloseAria}
            className="w-9 h-9 rounded-full bg-[var(--bg-tertiary)] flex items-center justify-center cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Send directly to AVYRA Friends in Inbox */}
        <div className="space-y-2.5 p-3.5 rounded-2xl bg-[var(--bg-primary)]/70 border border-[var(--border-color)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold flex items-center gap-1.5 text-[#25F4EE]">
              <MessageSquare size={13} /> {t.shareSendFriend}
            </span>
            <input
              type="text"
              value={friendFilter}
              onChange={(e) => setFriendFilter(e.target.value)}
              placeholder={t.shareFilterFriends}
              className="w-32 px-2.5 py-1 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[11px] focus:outline-none focus:border-[#25F4EE]"
            />
          </div>
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {friends.slice(0, 7).map((friend) => {
              const sent = Boolean(sentToIds[friend.id]);
              return (
                <button
                  key={friend.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('button3d', preferences.hapticsEnabled);
                    sendDirectMediaShare(
                      friend,
                      `${t.shareLinkPrefix} ${target.title} (${target.shareUrl})`
                    );
                    if (target.kind === 'video' && target.postId) {
                      incrementShare(target.postId);
                    }
                    setSentToIds((prev) => ({ ...prev, [friend.id]: true }));
                    onShared?.();
                  }}
                  className="flex flex-col items-center gap-1 w-16 shrink-0 cursor-pointer group"
                >
                  <div className="relative">
                    <CreatorAvatar displayName={friend.displayName} size={44} isLive={friend.isLiveNow} />
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full flex items-center justify-center border border-black text-white shadow ${
                        sent ? 'bg-[#22C55E]' : 'bg-[#F23868]'
                      }`}
                    >
                      {sent ? <Check size={10} /> : <Send size={9} />}
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold truncate w-full text-center">
                    {sent ? t.shareSent : friend.displayName.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Social Media Share Platforms */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            {t.shareQuickPlatforms}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {socialPlatforms.map((platform) => (
              <a
                key={platform.name}
                href={platform.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => recordPlatformShare(platform.name)}
                className="flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] hover:border-[var(--accent)] transition-all card-3d cursor-pointer"
              >
                <span
                  className={`w-10 h-10 rounded-full bg-gradient-to-br ${platform.bg} text-white text-base flex items-center justify-center shadow-lg`}
                >
                  {platform.emoji}
                </span>
                <span className="text-[10px] font-bold flex items-center gap-0.5">
                  {platform.name.split(' ')[0]} <ExternalLink size={8} className="opacity-60" />
                </span>
              </a>
            ))}
          </div>
        </div>

        {/* TikTok-native Video Action Row: Duet, Remix, Save, Repost */}
        {targetPost && (
          <div className="grid grid-cols-4 gap-2 pt-1 border-t border-[var(--border-color)]">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('button3d', preferences.hapticsEnabled);
                onClose();
                dispatchRoute({
                  name: 'Create',
                  initialMode: 'duet',
                  duetSourcePostId: targetPost.id,
                });
              }}
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] hover:border-[#B388FF] cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-[#B388FF]/15 text-[#B388FF] flex items-center justify-center">
                <Users size={16} />
              </span>
              <span className="text-[10px] font-bold truncate w-full text-center">
                {t.duetModeLabel.split('&')[0].trim()}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('button3d', preferences.hapticsEnabled);
                const matchedTrack = MUSIC_TRACKS.find(
                  (tr) => tr.title.toLowerCase() === targetPost.soundTitle.toLowerCase()
                );
                onClose();
                dispatchRoute({
                  name: 'Create',
                  initialMode: 'short',
                  initialSoundId: matchedTrack?.id,
                  duetSourcePostId: targetPost.id,
                });
              }}
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] hover:border-[#25F4EE] cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-[#25F4EE]/15 text-[#25F4EE] flex items-center justify-center">
                <Scissors size={16} />
              </span>
              <span className="text-[10px] font-bold truncate w-full text-center">
                Remix
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', preferences.hapticsEnabled);
                toggleSave(targetPost.id);
              }}
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] hover:border-[#FFD166] cursor-pointer"
            >
              <span
                className={`w-9 h-9 rounded-full flex items-center justify-center ${
                  targetPost.isSaved
                    ? 'bg-[#FFD166]/20 text-[#FFD166]'
                    : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                }`}
              >
                <Bookmark size={16} fill={targetPost.isSaved ? '#FFD166' : 'none'} />
              </span>
              <span className="text-[10px] font-bold truncate w-full text-center">
                {t.save}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', preferences.hapticsEnabled);
                const active = toggleRepost(targetPost.id);
                showMessage(active ? t.feedRepostedLabel : 'Removed repost');
              }}
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] hover:border-[#22C55E] cursor-pointer"
            >
              <span
                className={`w-9 h-9 rounded-full flex items-center justify-center ${
                  isReposted
                    ? 'bg-[#22C55E]/20 text-[#22C55E]'
                    : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                }`}
              >
                <Repeat2 size={16} />
              </span>
              <span className="text-[10px] font-bold truncate w-full text-center">
                {isReposted ? t.feedRepostedLabel : t.feedRepostBtn}
              </span>
            </button>
          </div>
        )}

        {/* Link + Copy + System Share */}
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-mono-num text-[var(--text-secondary)] truncate">
            {target.shareUrl}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-tertiary)] border border-[var(--border-color)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer btn-3d shrink-0"
          >
            {copied ? <Check size={14} className="text-[#22C55E]" /> : <Copy size={14} />}
            <span>{copied ? t.shareCopied : t.shareCopy}</span>
          </button>
          <button
            type="button"
            onClick={handleNativeShare}
            className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer btn-3d shrink-0"
          >
            <Share2 size={14} /> {t.feedShare}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

