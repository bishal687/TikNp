import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  Clapperboard,
  Coins,
  Flag,
  Gift,
  Heart,
  HelpCircle,
  History,
  Minus,
  Play,
  Plus,
  Radio,
  Reply,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import {
  AppRoute,
  CreatorGender,
  CreatorProfile,
  ExpenseGiftPackage,
  GiftCelebrationEvent,
  GiftCategory,
  GiftItem,
  GiftPanelGroup,
  VideoPost,
} from '../types/AVYRA';
import {
  EXPENSE_GIFT_PACKAGES,
  GIFT_CATALOG,
  GIFT_CATEGORIES,
  resolveCreatorGender,
} from '../data/seedData';
import { useAVYRA } from '../context/AVYRAContext';
import { giftAnimationEngine, resolveGiftAnimationSpec } from '../engine/GiftAnimationEngine';
import { triggerHaptic, triggerNepaliFolkHaptic } from '../services/AVYRAEffects';
import { coreApi, hasCoreToken, type CoreUser } from '../services/coreApi';
import { formatT, translateCategory, useAVYRAI18n } from '../i18n/translations';
import { GiftAnimationStage } from './GiftAnimationStage';
import { GiftVectorEmblem, getGiftAnimationMeta } from './GiftVisualDesigns';
import {
  Coin3DBadge,
  CreatorAvatar,
  ThemeSelectorRow,
} from './CommonComponents';
import { CreatorCard } from './creator/CreatorCard';
import { GiftEligibilityNotice } from './BusinessRuleCards';
import {
  estimateGiftNpr,
  getGiftAnimationTier,
  getGiftPriceDesignSpec,
  getGifterLevelInfo,
  isGiftEligibleForSurface,
} from '../engine/businessRules';

const SheetOverlay: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  footer?: React.ReactNode;
  zIndexClass?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, footer, zIndexClass = 'z-[var(--z-modal-base)]', children }) => {
  const { t } = useAVYRAI18n();
  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md p-0 sm:p-4`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg md:max-w-xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl lg-frosted gift-pop-3d overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-color)]/60 shrink-0">
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-[var(--text-primary)] truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.modalCloseAria}
            className="w-8 h-8 rounded-full lg-floating text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 min-h-0">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-[var(--border-color)]/60 lg-frosted px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export const CommentsBottomSheet: React.FC<{
  post: VideoPost | null;
  onClose: () => void;
}> = ({ post, onClose }) => {
  const { state, addComment, toggleCommentLike } = useAVYRA();
  const { t } = useAVYRAI18n();
  const [text, setText] = useState('');
  const [replyTarget, setReplyTarget] = useState<{ id: string; username: string } | null>(null);

  const postComments = useMemo(() => {
    if (!post) return [];
    return state.comments.filter((c) => c.postId === post.id);
  }, [post, state.comments]);

  const topLevel = useMemo(
    () => postComments.filter((c) => !c.parentCommentId),
    [postComments]
  );

  const repliesByParent = useMemo(() => {
    const map: Record<string, typeof postComments> = {};
    for (const c of postComments) {
      if (c.parentCommentId) {
        map[c.parentCommentId] = [...(map[c.parentCommentId] ?? []), c];
      }
    }
    return map;
  }, [postComments]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || !text.trim()) return;
    addComment(post.id, text, replyTarget?.id ?? null);
    setText('');
    setReplyTarget(null);
  };

  return (
    <SheetOverlay
      open={Boolean(post)}
      onClose={onClose}
      title={`${postComments.length} ${t.commentsCount}`}
      subtitle={post ? formatT(t.commentsOnVideo, { username: post.creatorUsername }) : undefined}
      footer={
        <form onSubmit={handleSubmit} className="space-y-2">
          {replyTarget && (
            <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[var(--bg-tertiary)] text-xs text-[var(--text-secondary)]">
              <span>{formatT(t.commentsReplyingTo, { username: replyTarget.username })}</span>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="text-[var(--accent)] font-semibold cursor-pointer"
              >
                {t.cancel}
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                replyTarget
                  ? formatT(t.commentsReplyPlaceholder, { username: replyTarget.username })
                  : t.commentsPlaceholder
              }
              className="flex-1 px-4 py-2.5 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              className="w-10 h-10 rounded-full bg-[var(--accent)] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Send size={16} />
            </button>
          </div>
        </form>
      }
    >
      <div className="px-5 py-4 space-y-4">
        {topLevel.length === 0 ? (
          <div className="text-center py-10 text-sm text-[var(--text-secondary)]">
            {t.commentsEmpty}
          </div>
        ) : (
          topLevel.map((comment) => {
            const replies = repliesByParent[comment.id] ?? [];
            return (
              <div key={comment.id} className="space-y-2.5">
                <div className="flex items-start gap-3">
                  <CreatorAvatar displayName={comment.authorName} size={34} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        @{comment.authorUsername}
                      </span>
                      <span className="text-[var(--text-secondary)]">{comment.createdAtLabel}</span>
                    </div>
                    <p className="text-sm text-[var(--text-primary)] mt-1 break-words">
                      {comment.text}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setReplyTarget({ id: comment.id, username: comment.authorUsername })
                      }
                      className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer"
                    >
                      <Reply size={12} /> {t.commentsReply}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCommentLike(comment.id)}
                    className="flex flex-col items-center gap-0.5 text-xs text-[var(--text-secondary)] cursor-pointer shrink-0"
                  >
                    <Heart
                      size={15}
                      className={comment.isLiked ? 'text-[#F23868]' : ''}
                      fill={comment.isLiked ? '#F23868' : 'none'}
                    />
                    <span className="font-mono-num text-[11px]">{comment.likesCount}</span>
                  </button>
                </div>

                {replies.length > 0 && (
                  <div className="pl-11 space-y-2 border-l border-[var(--border-color)] ml-4">
                    {replies.map((reply) => (
                      <div key={reply.id} className="flex items-start gap-2.5">
                        <CreatorAvatar displayName={reply.authorName} size={26} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold text-[var(--text-primary)]">
                              @{reply.authorUsername}
                            </span>
                            <span className="text-[var(--text-secondary)]">
                              {reply.createdAtLabel}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-primary)] mt-0.5 break-words">
                            {reply.text}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleCommentLike(reply.id)}
                          className="flex items-center gap-1 text-xs text-[var(--text-secondary)] cursor-pointer"
                        >
                          <Heart
                            size={13}
                            className={reply.isLiked ? 'text-[#F23868]' : ''}
                            fill={reply.isLiked ? '#F23868' : 'none'}
                          />
                          <span className="font-mono-num text-[11px]">{reply.likesCount}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </SheetOverlay>
  );
};

export const SendCoinsBottomSheet: React.FC<{
  open: boolean;
  recipientName: string;
  recipientUsername: string;
  recipientGender?: CreatorGender;
  liveSessionId?: string;
  defaultTier?: 'short_feed' | 'live_premium';
  pkSide?: 'host' | 'opponent';
  pkOpponentName?: string;
  pkOpponentUsername?: string;
  onClose: () => void;
  onNavigateWallet: () => void;
}> = ({
  open,
  recipientName,
  recipientUsername,
  recipientGender,
  liveSessionId,
  defaultTier,
  pkSide,
  pkOpponentName,
  pkOpponentUsername,
  onClose,
  onNavigateWallet,
}) => {
  const { state, preferences, sendGift, sendGiftPackage, showMessage } = useAVYRA();
  const { t } = useAVYRAI18n();
  type GiftSheetTab = 'short_feed' | 'live_premium' | 'packages' | 'all';
  const giftSurface: 'short_feed' | 'live' =
    liveSessionId || defaultTier === 'live_premium' ? 'live' : 'short_feed';
  const initialTab: GiftSheetTab =
    giftSurface === 'live' ? 'all' : 'short_feed';

  const [tierTab, setTierTab] = useState<GiftSheetTab>(initialTab);
  const [panelTab, setPanelTab] = useState<'all' | GiftPanelGroup>('all');
  const [animTierFilter, setAnimTierFilter] = useState<'all' | 1 | 2 | 3 | 4>('all');
  const [categoryFilter, setCategoryFilter] = useState<'All' | GiftCategory>('All');
  const [selectedGift, setSelectedGift] = useState<GiftItem>(GIFT_CATALOG[0]);
  const [selectedPackage, setSelectedPackage] = useState<ExpenseGiftPackage>(
    EXPENSE_GIFT_PACKAGES[0]
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [selectedSide, setSelectedSide] = useState<'host' | 'opponent'>(pkSide ?? 'host');

  const gifterLevel = useMemo(
    () => getGifterLevelInfo(preferences.totalSpentCoins),
    [preferences.totalSpentCoins]
  );

  const hasPkChoice = Boolean(pkOpponentName && pkOpponentUsername);
  const targetName =
    hasPkChoice && selectedSide === 'opponent' ? pkOpponentName! : recipientName;
  const targetUsername =
    hasPkChoice && selectedSide === 'opponent' ? pkOpponentUsername! : recipientUsername;

  const matchedCreator = useMemo(
    () =>
      state.creators.find(
        (c) => c.username.toLowerCase() === targetUsername.toLowerCase()
      ),
    [state.creators, targetUsername]
  );

  const recipientFollowersCount = matchedCreator?.followersCount ?? 0;

  const resolvedGender: CreatorGender = useMemo(() => {
    if (matchedCreator?.gender) return matchedCreator.gender;
    if (recipientGender && selectedSide !== 'opponent') return recipientGender;
    return resolveCreatorGender(targetUsername, state.creators);
  }, [matchedCreator, recipientGender, selectedSide, state.creators, targetUsername]);

  const surfacePackages = useMemo(
    () =>
      giftSurface === 'short_feed'
        ? EXPENSE_GIFT_PACKAGES.filter((p) => p.totalCoins < 100)
        : EXPENSE_GIFT_PACKAGES,
    [giftSurface]
  );

  useEffect(() => {
    const resolvedTab: GiftSheetTab =
      giftSurface === 'live' ? (defaultTier ?? 'all') : 'short_feed';
    setTierTab(resolvedTab);
    setPanelTab('all');
    setAnimTierFilter('all');
    setCategoryFilter('All');
    const firstMatch =
      GIFT_CATALOG.find(
        (g) =>
          (resolvedTab === 'all' || g.tier === resolvedTab) &&
          isGiftEligibleForSurface(g.coinCost, giftSurface, recipientFollowersCount).allowed
      ) ??
      GIFT_CATALOG.find((g) => isGiftEligibleForSurface(g.coinCost, giftSurface, recipientFollowersCount).allowed) ??
      GIFT_CATALOG[0];
    setSelectedGift(firstMatch);
    setSelectedPackage(surfacePackages[0] ?? EXPENSE_GIFT_PACKAGES[0]);
    setQuantity(1);
    if (pkSide) setSelectedSide(pkSide);
    else setSelectedSide('host');
  }, [pkSide, open, defaultTier, liveSessionId, giftSurface, recipientFollowersCount, surfacePackages]);

  const visibleGifts = useMemo(() => {
    return GIFT_CATALOG.filter((g) => {
      if (!isGiftEligibleForSurface(g.coinCost, giftSurface, recipientFollowersCount).allowed) {
        return false;
      }
      if (tierTab === 'short_feed' && g.coinCost >= 100) return false;
      if (tierTab === 'live_premium' && g.coinCost < 100) return false;
      if (panelTab !== 'all' && g.panelGroup !== panelTab) return false;
      const gTier = g.animationTier ?? getGiftAnimationTier(g.coinCost);
      if (animTierFilter !== 'all' && gTier !== animTierFilter) return false;
      if (categoryFilter !== 'All' && g.category !== categoryFilter) return false;
      return true;
    });
  }, [tierTab, panelTab, animTierFilter, categoryFilter, giftSurface, recipientFollowersCount]);

  const isPackageMode = tierTab === 'packages';
  const totalCost = isPackageMode
    ? selectedPackage.totalCoins
    : selectedGift.coinCost * quantity;
  const selectedEligibility = isPackageMode
    ? { allowed: true }
    : isGiftEligibleForSurface(selectedGift.coinCost, giftSurface, recipientFollowersCount);
  const canAffordSelected = preferences.coinBalance >= totalCost;

  const handleSend = () => {
    if (!isPackageMode && !selectedEligibility.allowed) {
      showMessage(selectedEligibility.reason ?? 'Gift unavailable on this surface.');
      return;
    }
    triggerNepaliFolkHaptic(
      isPackageMode ? 'gift_package' : 'gift_send',
      preferences.hapticsEnabled
    );
    if (isPackageMode) {
      void sendGiftPackage({
        pkg: selectedPackage,
        recipientName: targetName,
        recipientUsername: targetUsername,
        recipientGender: resolvedGender,
        liveSessionId,
        pkSide: hasPkChoice || pkSide ? selectedSide : undefined,
      }).then((ok) => {
        if (ok) onClose();
      });
      return;
    }

    void sendGift({
      gift: selectedGift,
      recipientName: targetName,
      recipientUsername: targetUsername,
      recipientGender: resolvedGender,
      liveSessionId,
      pkSide: hasPkChoice || pkSide ? selectedSide : undefined,
      quantity,
    }).then((ok) => {
      if (ok) onClose();
    });
  };

  const handleSendPackage = (pkg: ExpenseGiftPackage) => {
    triggerNepaliFolkHaptic('gift_package', preferences.hapticsEnabled);
    void sendGiftPackage({
      pkg,
      recipientName: targetName,
      recipientUsername: targetUsername,
      recipientGender: resolvedGender,
      liveSessionId,
      pkSide: hasPkChoice || pkSide ? selectedSide : undefined,
    }).then((ok) => {
      if (ok) {
        onClose();
      }
    });
  };

  const selectedPkgItems = useMemo(
    () =>
      selectedPackage.giftIds
        .map((id) => GIFT_CATALOG.find((g) => g.id === id))
        .filter((g): g is GiftItem => Boolean(g)),
    [selectedPackage]
  );

  // Sticky Footer — Guarantees Send Gift / Send Package CTA is ALWAYS visible above the fold
  const pinnedFooter = (
    <div className="space-y-2.5">
      {isPackageMode ? (
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex -space-x-1 shrink-0">
              {selectedPkgItems.map((it) => (
                <span key={it.id} className="text-xl drop-shadow">
                  {it.emoji}
                </span>
              ))}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                {selectedPackage.name}
              </div>
              <div className="text-[11px] font-mono-num text-[#FFD166] truncate">
                {selectedPackage.totalCoins.toLocaleString()} {t.coins} · ≈ NPR{' '}
                {selectedPackage.priceNprEst.toLocaleString()}
              </div>
            </div>
          </div>
          <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#9B5DE5]/20 text-[#D8B4FE] border border-[#9B5DE5]/40">
            {selectedPackage.expenseBand}
          </span>
        </div>
      ) : (
        <>
          {(() => {
            const selectedPriceSpec = getGiftPriceDesignSpec(selectedGift.coinCost);
            return (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0"
                    style={{
                      background: selectedPriceSpec.cardBgCss,
                      borderColor: selectedPriceSpec.borderHex,
                      boxShadow: `0 0 16px ${selectedPriceSpec.glowRgba}`,
                    }}
                  >
                    <GiftVectorEmblem
                      giftId={selectedGift.id}
                      emoji={selectedGift.emoji}
                      size={32}
                      coinCost={selectedGift.coinCost}
                      showPrestigeHalo={selectedPriceSpec.band >= 4}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {selectedGift.name}
                      </span>
                      <span
                        className="px-1.5 py-0.2 rounded text-[8px] font-extrabold uppercase tracking-wider shrink-0"
                        style={{
                          backgroundColor: `${selectedPriceSpec.accentHex}28`,
                          color: selectedPriceSpec.accentHex,
                        }}
                      >
                        {selectedPriceSpec.prestigeName}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono-num tabular-nums text-[#FFD166] truncate">
                      {selectedGift.coinCost.toLocaleString()} {t.coins} •{' '}
                      <span style={{ color: selectedPriceSpec.accentHex }}>
                        {getGiftAnimationMeta(selectedGift.id).choreographyTitle}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap', preferences.hapticsEnabled);
                      giftAnimationEngine.enqueue({
                        id: Date.now(),
                        giftId: selectedGift.id,
                        category: selectedGift.category,
                        rarity: selectedGift.rarity,
                        senderUsername: preferences.myUsername,
                        recipientName: targetName,
                        recipientUsername: targetUsername,
                        giftName: selectedGift.name,
                        giftEmoji: selectedGift.emoji,
                        quantity,
                        totalCoins: totalCost,
                        isPremium: selectedGift.tier === 'live_premium',
                        isPreview: true,
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[var(--bg-primary)] border border-[#25F4EE]/45 text-[#25F4EE] text-[10px] font-extrabold hover:bg-[#25F4EE]/15 cursor-pointer"
                    title={t.preview3d}
                  >
                    <Play size={10} fill="currentColor" />
                    <span>3D</span>
                  </button>

                  <div className="inline-flex items-center gap-1.5 px-1.5 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label={t.sendGiftDecQtyAria}
                      className="w-7 h-7 rounded-full bg-[var(--bg-tertiary)] text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                    >
                      <Minus size={13} />
                    </button>
                    <span className="font-mono-num tabular-nums text-xs font-extrabold w-6 text-center text-[var(--text-primary)]">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                      aria-label={t.sendGiftIncQtyAria}
                      className="w-7 h-7 rounded-full bg-[var(--bg-tertiary)] text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {[1, 5, 10, 25].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuantity(q)}
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono-num tabular-nums font-bold cursor-pointer ${
                    quantity === q
                      ? 'bg-[#F23868] text-white'
                      : 'bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-secondary)]'
                  }`}
                >
                  ×{q}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-mono-num tabular-nums text-[var(--text-secondary)]">
              ≈ NPR {Math.max(1, Math.round(totalCost * 0.9)).toLocaleString()}
            </span>
          </div>
        </>
      )}

      {canAffordSelected ? (
        (() => {
          const ctaPriceSpec = getGiftPriceDesignSpec(
            isPackageMode ? selectedPackage.totalCoins : totalCost
          );
          return (
            <button
              type="button"
              onClick={handleSend}
              style={{
                background: ctaPriceSpec.ctaGradientCss,
                color: ctaPriceSpec.ctaTextHex,
                boxShadow: `0 8px 24px ${ctaPriceSpec.glowRgba}`,
              }}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-full font-display font-extrabold text-sm btn-3d cursor-pointer flex items-center justify-center gap-2"
            >
              <Send size={15} />
              <span className="truncate font-mono-num tabular-nums">
                {isPackageMode
                  ? formatT(t.sendGiftSendPackBtn, {
                      name: selectedPackage.name,
                      cost: totalCost.toLocaleString(),
                    })
                  : formatT(t.sendGiftSendBtn, {
                      name: selectedGift.name,
                      qty: quantity,
                      cost: totalCost.toLocaleString(),
                    })}
              </span>
            </button>
          );
        })()
      ) : (
        <button
          type="button"
          onClick={() => {
            onClose();
            onNavigateWallet();
          }}
          className="w-full min-h-[44px] py-2.5 px-4 rounded-full bg-[#FFD166] text-[#090612] font-display font-extrabold text-sm btn-3d cursor-pointer"
        >
          {formatT(t.sendGiftNeedCoins, {
            amount: (totalCost - preferences.coinBalance).toLocaleString(),
          })}
        </button>
      )}
    </div>
  );

  return (
    <SheetOverlay
      open={open}
      onClose={onClose}
      title={t.sendGiftTitle}
      subtitle={formatT(t.sendGiftTo, { name: targetName, username: targetUsername })}
      footer={pinnedFooter}
    >
      <div className="p-4 space-y-3.5">
        {hasPkChoice && (
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
            <button
              type="button"
              onClick={() => setSelectedSide('host')}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer truncate ${
                selectedSide === 'host'
                  ? 'bg-[#F23868] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              🔴 {recipientName}
            </button>
            <button
              type="button"
              onClick={() => setSelectedSide('opponent')}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer truncate ${
                selectedSide === 'opponent'
                  ? 'bg-[#25F4EE] text-[#0A0A0F]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              ⚡ {pkOpponentName}
            </button>
          </div>
        )}

        <GiftEligibilityNotice
          surface={giftSurface}
          recipientName={targetName}
          recipientFollowersCount={recipientFollowersCount}
        />

        {/* Balance & Gifter Level Progress Card */}
        <div className="p-3 rounded-2xl lg-crystal space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Coin3DBadge size={32} spin />
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                  {t.sendGiftBalance}
                </div>
                <div className="font-mono-num font-extrabold text-sm text-[var(--text-primary)]">
                  {preferences.coinBalance.toLocaleString()} {t.coins}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigateWallet();
              }}
              className="px-3.5 py-1.5 rounded-full bg-[#FFD166] text-[#0A0A0F] text-xs font-extrabold hover:opacity-90 whitespace-nowrap cursor-pointer"
            >
              {t.sendGiftRecharge}
            </button>
          </div>

          {/* Gifter Level Progress Bar */}
          <div className="pt-2 border-t border-[var(--border-color)]/50 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-bold">
              <span style={{ color: gifterLevel.badgeHex }}>
                Lv.{gifterLevel.level} · {gifterLevel.title}
              </span>
              <span className="font-mono-num text-[var(--text-secondary)]">
                {gifterLevel.coinsRemaining > 0
                  ? `${gifterLevel.coinsRemaining.toLocaleString()} 🪙 to next badge`
                  : 'Max Gifter Prestige'}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-black/30 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${gifterLevel.progressPct}%`,
                  background: `linear-gradient(90deg, ${gifterLevel.badgeHex}, #FFD166)`,
                }}
              />
            </div>
          </div>
        </div>

        {/* Tier Tabs: Short Feed (<100) only vs LIVE (All Gifts + Short + Stage 100+ + Packages) */}
        <div
          className={`grid gap-1 p-1 rounded-2xl lg-primary ${
            giftSurface === 'short_feed' ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          {(giftSurface === 'short_feed'
            ? ([
                { id: 'short_feed', label: `${t.sendGiftTabShort} (<100)` },
                { id: 'packages', label: `${t.sendGiftTabPackages} (${surfacePackages.length})` },
              ] as const)
            : ([
                { id: 'all', label: t.sendGiftTabAll },
                { id: 'short_feed', label: `${t.sendGiftTabShort} (<100)` },
                { id: 'live_premium', label: `${t.sendGiftTabLive} (100+)` },
                { id: 'packages', label: `${t.sendGiftTabPackages} (${surfacePackages.length})` },
              ] as const)
          ).map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => {
                setTierTab(tabItem.id);
                if (tabItem.id !== 'packages') {
                  const first = GIFT_CATALOG.find(
                    (g) =>
                      isGiftEligibleForSurface(g.coinCost, giftSurface, recipientFollowersCount).allowed &&
                      (tabItem.id === 'all' ||
                        (tabItem.id === 'short_feed' ? g.coinCost < 100 : g.coinCost >= 100)) &&
                      (categoryFilter === 'All' || g.category === categoryFilter)
                  );
                  if (first) setSelectedGift(first);
                }
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-bold transition-colors cursor-pointer truncate ${
                tierTab === tabItem.id
                  ? 'bg-gradient-to-r from-[#F23868] to-[#B388FF] text-white shadow'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </div>

        {isPackageMode ? (
          <div className="space-y-2.5">
            <div className="text-[11px] text-[var(--text-secondary)]">
              {t.sendGiftPkgSelectPrompt}
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {surfacePackages.map((pkg) => {
                const active = selectedPackage.id === pkg.id;
                const pkgItems = pkg.giftIds
                  .map((id) => GIFT_CATALOG.find((g) => g.id === id))
                  .filter((g): g is GiftItem => Boolean(g));
                const affordable = preferences.coinBalance >= pkg.totalCoins;
                return (
                  <div
                    key={pkg.id}
                    onClick={() => setSelectedPackage(pkg)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && setSelectedPackage(pkg)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer card-3d ${
                      active
                        ? 'border-[#F23868] lg-crystal shadow-[0_0_20px_rgba(242,56,104,0.28)]'
                        : 'lg-primary hover:border-[#B388FF]/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider"
                            style={{
                              backgroundColor: `${pkg.accentColor}22`,
                              color: pkg.accentColor,
                            }}
                          >
                            {pkg.badge}
                          </span>
                          <span className="text-[10px] font-semibold text-[var(--text-secondary)]">
                            {pkg.expenseBand}
                          </span>
                        </div>
                        <div className="font-display text-sm font-extrabold text-[var(--text-primary)] mt-1">
                          {pkg.name}
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                          {pkg.tagline}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono-num text-sm font-extrabold text-[#FFD166]">
                          {pkg.totalCoins.toLocaleString()} 🪙
                        </div>
                        <div className="font-mono-num text-[10px] text-[var(--text-secondary)]">
                          ≈ NPR {pkg.priceNprEst.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)]/60">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-[var(--text-secondary)]">
                          {t.sendGiftIncludes}
                        </span>
                        {pkgItems.map((it) => (
                          <span
                            key={it.id}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg lg-floating text-xs"
                          >
                            <span>{it.emoji}</span>
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!affordable) {
                            onClose();
                            onNavigateWallet();
                            return;
                          }
                          handleSendPackage(pkg);
                        }}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold cursor-pointer whitespace-nowrap ${
                          affordable
                            ? 'bg-gradient-to-r from-[#F23868] to-[#FF3B7F] text-white btn-3d'
                            : 'bg-[#FFD166] text-[#090612]'
                        }`}
                      >
                        {affordable ? t.sendGiftSendPack : t.recharge}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            {/* TikTok Panel Category Tabs (Classic, Interactive AR, Team, Nepal & Festival) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  { id: 'all', label: 'All Panel' },
                  { id: 'classic', label: 'Classic' },
                  { id: 'interactive', label: 'Interactive AR' },
                  { id: 'team', label: 'Team / Fan' },
                  { id: 'festival', label: 'Nepal & Festival' },
                ] as const
              ).map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => setPanelTab(pt.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    panelTab === pt.id
                      ? 'bg-[#25F4EE] text-[#090612] shadow'
                      : 'lg-floating text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {pt.label}
                </button>
              ))}
            </div>

            {/* 4-Tier Animation Filter Chips (Short Feed locks strictly to T1 & T2 <100) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(giftSurface === 'short_feed'
                ? ([
                    { id: 'all', label: 'All <100' },
                    { id: 1, label: 'T1 Combo (1–20)' },
                    { id: 2, label: 'T2 AR/FX (21–99)' },
                  ] as const)
                : ([
                    { id: 'all', label: 'All Tiers' },
                    { id: 1, label: 'T1 Combo (1–20)' },
                    { id: 2, label: 'T2 AR (21–199)' },
                    { id: 3, label: 'T3 Stage (200–999)' },
                    { id: 4, label: 'T4 VIP (1K–45K)' },
                  ] as const)
              ).map((chip) => (
                <button
                  key={String(chip.id)}
                  type="button"
                  onClick={() => setAnimTierFilter(chip.id)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                    animTierFilter === chip.id
                      ? 'border-[#FFD166] bg-[#FFD166]/20 text-[#FFD166]'
                      : 'border-[var(--border-color)] bg-[var(--bg-primary)]/40 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Secondary Theme Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(['All', ...GIFT_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(cat);
                    const first = GIFT_CATALOG.find(
                      (g) =>
                        isGiftEligibleForSurface(g.coinCost, giftSurface, recipientFollowersCount).allowed &&
                        (tierTab === 'all' ||
                          (tierTab === 'short_feed' ? g.coinCost < 100 : g.coinCost >= 100)) &&
                        (cat === 'All' || g.category === cat)
                    );
                    if (first) setSelectedGift(first);
                  }}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    categoryFilter === cat
                      ? 'bg-[#F23868]/25 text-[#FF8FB1] border border-[#F23868]/50'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {translateCategory(cat, t)}
                </button>
              ))}
            </div>

            {visibleGifts.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--text-secondary)]">
                {t.sendGiftEmptyCat}
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {visibleGifts.map((gift) => {
                  const selected = selectedGift.id === gift.id;
                  const gTier = gift.animationTier ?? getGiftAnimationTier(gift.coinCost);
                  const priceSpec = getGiftPriceDesignSpec(gift.coinCost);
                  const badge = gift.badgeLabel ?? priceSpec.shortTag;
                  const nprVal = gift.nprApprox ?? estimateGiftNpr(gift.coinCost);

                  return (
                    <button
                      key={gift.id}
                      type="button"
                      onClick={() => setSelectedGift(gift)}
                      style={{
                        background: selected ? priceSpec.selectedBgCss : priceSpec.cardBgCss,
                        borderColor: selected ? priceSpec.accentHex : priceSpec.borderHex,
                        boxShadow: selected
                          ? `0 0 22px ${priceSpec.glowRgba}, inset 0 0 0 1px ${priceSpec.accentHex}`
                          : priceSpec.band >= 4
                            ? `0 6px 18px ${priceSpec.glowRgba}`
                            : undefined,
                      }}
                      className={`gift-card-prestige ${
                        priceSpec.hasFoilSheen ? 'gift-card-foil' : ''
                      } relative p-2.5 pt-6 rounded-2xl border text-center cursor-pointer flex flex-col items-center min-h-[112px] ${
                        selected ? 'scale-[1.03]' : ''
                      }`}
                    >
                      <span
                        className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase tracking-tight"
                        style={{
                          backgroundColor: `${priceSpec.accentHex}28`,
                          color: priceSpec.accentHex,
                        }}
                      >
                        {badge}
                      </span>
                      <span
                        className="absolute top-1.5 right-1.5 text-[8px] font-mono-num tabular-nums font-bold"
                        style={{ color: priceSpec.secondaryHex }}
                      >
                        T{gTier}
                      </span>

                      <div className="w-11 h-11 flex items-center justify-center relative z-[1]">
                        <GiftVectorEmblem
                          giftId={gift.id}
                          emoji={gift.emoji}
                          size={38}
                          coinCost={gift.coinCost}
                          showPrestigeHalo={selected || priceSpec.hasHaloFrame}
                        />
                      </div>
                      <div className="mt-1 font-semibold text-[11px] text-white truncate w-full relative z-[1]">
                        {gift.name}
                      </div>
                      <div className="mt-0.5 font-mono-num tabular-nums text-[11px] font-extrabold text-[#FFD166] inline-flex items-center gap-0.5 relative z-[1]">
                        <span>🪙</span>
                        <span>{gift.coinCost.toLocaleString()}</span>
                      </div>
                      <div className="font-mono-num tabular-nums text-[9px] text-white/70 relative z-[1]">
                        ≈ NPR {nprVal.toLocaleString()}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </SheetOverlay>
  );
};

export const GiftCelebrationOverlay: React.FC<{
  celebration: GiftCelebrationEvent | null;
  onDismiss: () => void;
}> = ({ celebration, onDismiss }) => {
  const { preferences, sendGift } = useAVYRA();
  const { t } = useAVYRAI18n();

  if (!celebration || typeof document === 'undefined') return null;
  const comboCount = celebration.comboCount ?? 1;
  const spec = resolveGiftAnimationSpec(celebration);
  const animMeta = getGiftAnimationMeta(celebration.giftId);
  const matchedCatalogGift =
    !celebration.isPreview && !celebration.isPackage && celebration.giftId
      ? GIFT_CATALOG.find((g) => g.id === celebration.giftId)
      : undefined;
  const canSendCombo =
    Boolean(matchedCatalogGift) &&
    preferences.coinBalance >= (matchedCatalogGift?.coinCost ?? Infinity);

  const isLiveTakeover = !celebration.isPreview && !celebration.isPackage && (celebration.animationTier ?? 4) >= 3;
  const priceSpec = getGiftPriceDesignSpec(celebration.totalCoins || 1);

  return createPortal(
    <div
      onClick={isLiveTakeover ? undefined : onDismiss}
      className={`fixed inset-0 z-[var(--z-modal-top)] flex items-center justify-center p-3 sm:p-6 ${
        isLiveTakeover
          ? 'pointer-events-none bg-transparent'
          : 'bg-black/35 backdrop-blur-[2px] cursor-pointer'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pointer-events-auto relative w-full max-w-xs sm:max-w-md lg:max-w-lg max-h-[94dvh] overflow-y-auto no-scrollbar p-2 sm:p-4 text-center text-white gift-pop-3d space-y-2.5 bg-transparent"
      >
        {/* Transparent Bespoke Three.js 3D + Motion Choreography Stage */}
        <GiftAnimationStage celebration={celebration} />

        {/* Screen Choreography Type Tag */}
        <div
          className="relative z-[var(--z-stage)] inline-flex items-center gap-1.5 rounded-full bg-black/60 border px-3 py-1 text-[10px] font-bold mx-auto"
          style={{
            borderColor: priceSpec.borderHex,
            color: priceSpec.accentHex,
          }}
        >
          <Sparkles size={11} className="shrink-0" />
          <span>{spec.stageEffectLabel || animMeta.choreographyTitle}</span>
        </div>

        {/* Sleek TikTok-style Floating Gift Banner */}
        <div
          className="relative z-[var(--z-stage)] inline-flex items-center justify-center gap-2 rounded-full bg-black/75 border px-4 py-1.5 mx-auto"
          style={{
            borderColor: priceSpec.borderHex,
            boxShadow: `0 8px 26px ${priceSpec.glowRgba}`,
          }}
        >
          <GiftVectorEmblem
            giftId={celebration.giftId}
            emoji={celebration.giftEmoji}
            size={26}
            coinCost={celebration.totalCoins}
            showPrestigeHalo={priceSpec.band >= 4}
          />
          <span className="font-display font-bold text-xs sm:text-sm text-white">
            {celebration.isPreview
              ? `${celebration.giftName} · ${animMeta.choreographyTitle}`
              : `${formatT(t.giftSentLine, {
                  sender: celebration.senderUsername,
                  gift: `${celebration.giftName}${
                    celebration.quantity > 1 ? ` ×${celebration.quantity}` : ''
                  }`,
                })} → ${celebration.recipientName}`}
          </span>
          {comboCount >= 2 && (
            <span className="font-mono-num tabular-nums text-xs font-extrabold text-[#FFD166]">
              ×{comboCount}
            </span>
          )}
        </div>

        <div className="relative z-[var(--z-stage)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {matchedCatalogGift && canSendCombo && (
            <button
              type="button"
              onClick={() => {
                void sendGift({
                  gift: matchedCatalogGift,
                  recipientName: celebration.recipientName,
                  recipientUsername: celebration.recipientUsername ?? celebration.recipientName,
                  quantity: 1,
                });
              }}
              className="flex-1 min-h-[44px] py-2.5 px-4 rounded-full bg-black/75 border border-[#FFD166]/70 text-[#FFD166] font-display font-extrabold text-xs hover:bg-black/90 shadow-[0_6px_22px_rgba(0,0,0,0.55)] cursor-pointer whitespace-nowrap"
            >
              🔥 {formatT(t.giftComboAgain, { cost: matchedCatalogGift.coinCost.toLocaleString() })}
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            style={{
              background: priceSpec.ctaGradientCss,
              color: priceSpec.ctaTextHex,
              boxShadow: `0 6px 22px ${priceSpec.glowRgba}`,
            }}
            className="flex-1 min-h-[44px] py-2.5 px-4 rounded-full font-display font-extrabold text-xs btn-3d cursor-pointer whitespace-nowrap"
          >
            {t.giftAwesome}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export const CreateMenuBottomSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ open, onClose, onNavigate }) => {
  const { t } = useAVYRAI18n();
  return (
    <SheetOverlay
      open={open}
      onClose={onClose}
      title={t.createMenuTitle}
      subtitle={t.createMenuSubtitle}
    >
      <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 scene-3d">
        <button
          type="button"
          onClick={() => {
            onClose();
            onNavigate({ name: 'Create', initialMode: 'short' });
          }}
          className="flex items-center gap-3.5 p-4 rounded-2xl lg-primary hover:border-[var(--accent)] text-left card-3d cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#F23868] to-[#FF7B54] text-white flex items-center justify-center shrink-0 tilt-badge-3d">
            <Video size={22} />
          </div>
          <div>
            <div className="font-display font-bold text-sm text-[var(--text-primary)]">
              {t.createShortTitle}
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-0.5">
              {t.createShortDesc}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onNavigate({ name: 'GoLivePreview' });
          }}
          className="flex items-center gap-3.5 p-4 rounded-2xl lg-primary hover:border-[#25F4EE] text-left card-3d cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#9B5DE5] to-[#25F4EE] text-white flex items-center justify-center shrink-0 tilt-badge-3d">
            <Radio size={22} />
          </div>
          <div>
            <div className="font-display font-bold text-sm text-[var(--text-primary)]">
              {t.createLiveTitle}
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-0.5">
              {t.createLiveDesc}
            </div>
          </div>
        </button>
      </div>
    </SheetOverlay>
  );
};

export const MoreMenuBottomSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ open, onClose, onNavigate }) => {
  const { preferences } = useAVYRA();
  const { t } = useAVYRAI18n();

  const shortcuts: { label: string; route: AppRoute; icon: React.ReactNode }[] = [
    { label: t.quickCoinWallet, route: { name: 'Wallet' }, icon: <Wallet size={18} className="text-[#FFD166]" /> },
    { label: t.quickCreatorStudio, route: { name: 'Studio' }, icon: <Clapperboard size={18} className="text-[#25F4EE]" /> },
    { label: t.quickEarnings, route: { name: 'Earnings' }, icon: <TrendingUp size={18} className="text-[#22C55E]" /> },
    { label: 'Gift Catalog', route: { name: 'GiftCatalog' }, icon: <Gift size={18} className="text-[#F23868]" /> },
    { label: 'Watch History', route: { name: 'WatchHistory' }, icon: <History size={18} className="text-[#25F4EE]" /> },
    { label: 'Terms & Privacy', route: { name: 'LegalDocuments', initialTab: 'terms' }, icon: <Shield size={18} className="text-[#22C55E]" /> },
    { label: 'Help & Support', route: { name: 'HelpSupport' }, icon: <HelpCircle size={18} className="text-[#FFD166]" /> },
    { label: t.settings, route: { name: 'Settings' }, icon: <Settings size={18} /> },
  ];

  return (
    <SheetOverlay
      open={open}
      onClose={onClose}
      title={t.quickMenuTitle}
      subtitle={`@${preferences.myUsername} • ${preferences.isGuest ? t.guestPreview : t.signedIn}`}
    >
      <div className="p-5 space-y-5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FFD166]/15 border border-[#FFD166]/35 text-xs font-bold text-[#FFD166]">
            <Coins size={14} />
            <span className="font-mono-num">
              {preferences.hideBalance ? '••••••' : `${preferences.coinBalance.toLocaleString()} ${t.coins}`}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {t.themeAppearance}
          </div>
          <ThemeSelectorRow />
        </div>

        <div className="grid grid-cols-3 gap-2.5 scene-3d">
          {shortcuts.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                onClose();
                onNavigate(item.route);
              }}
              className="relative flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl lg-primary hover:border-[var(--accent)] card-3d cursor-pointer"
            >
              <div className="text-[var(--text-primary)]">{item.icon}</div>
              <span className="text-xs font-medium text-[var(--text-primary)] truncate w-full text-center">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </SheetOverlay>
  );
};

export const SupportersBottomSheet: React.FC<{
  open: boolean;
  sessionId: string;
  onClose: () => void;
}> = ({ open, sessionId, onClose }) => {
  const { getSupporters } = useAVYRA();
  const { t } = useAVYRAI18n();
  const supporters = getSupporters(sessionId);

  return (
    <SheetOverlay
      open={open}
      onClose={onClose}
      title={t.supportersTitle}
      subtitle={t.supportersSubtitle}
    >
      <div className="p-5 space-y-3">
        {supporters.length === 0 ? (
          <div className="text-center py-8 text-sm text-[var(--text-secondary)]">
            {t.supportersEmpty}
          </div>
        ) : (
          supporters.map((s, idx) => (
            <div
              key={s.username}
              className="flex items-center justify-between p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-7 h-7 rounded-full bg-[var(--bg-tertiary)] font-mono-num text-xs font-bold flex items-center justify-center text-[var(--text-primary)] shrink-0">
                  #{idx + 1}
                </div>
                <CreatorAvatar displayName={s.displayName} size={36} />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {s.displayName}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">@{s.username}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-lg">{s.topGiftEmoji}</span>
                <span className="font-mono-num text-xs font-bold text-[#FFD166]">
                  {s.coinsContributed.toLocaleString()} {t.coins}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </SheetOverlay>
  );
};

export const ReportBottomSheet: React.FC<{
  open: boolean;
  targetLabel: string;
  postId?: string;
  onClose: () => void;
}> = ({ open, targetLabel, postId, onClose }) => {
  const { reportContent } = useAVYRA();
  const { t } = useAVYRAI18n();
  const reasons = [
    t.reportReason1,
    t.reportReason2,
    t.reportReason3,
    t.reportReason4,
    t.reportReason5,
  ];
  const [selected, setSelected] = useState(0);

  return (
    <SheetOverlay
      open={open}
      onClose={onClose}
      title={t.reportTitle}
      subtitle={formatT(t.reportTarget, { label: targetLabel })}
      zIndexClass="z-[var(--z-modal-elevated)]"
    >
      <div className="p-5 space-y-4">
        <div className="space-y-2">
          {reasons.map((reason, idx) => (
            <button
              key={reason}
              type="button"
              onClick={() => setSelected(idx)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left text-sm cursor-pointer ${
                selected === idx
                  ? 'border-[#EF4444] bg-[#EF4444]/10 text-[var(--text-primary)] font-semibold'
                  : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)]'
              }`}
            >
              <span>{reason}</span>
              <Flag size={14} className={selected === idx ? 'text-[#EF4444]' : 'opacity-40'} />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            reportContent(targetLabel, reasons[selected] ?? reasons[0], postId);
            onClose();
          }}
          className="w-full py-3 rounded-full bg-[#EF4444] text-white text-sm font-bold hover:opacity-90 cursor-pointer"
        >
          {t.reportSubmit}
        </button>
      </div>
    </SheetOverlay>
  );
};

export const ConnectionsBottomSheet: React.FC<{
  open: boolean;
  initialTab?: 'followers' | 'following';
  onClose: () => void;
  onOpenCreator: (creator: CreatorProfile) => void;
}> = ({ open, initialTab = 'following', onClose, onOpenCreator }) => {
  const { state, toggleFollow, openOrCreateConversation } = useAVYRA();
  const { t } = useAVYRAI18n();
  const [tab, setTab] = useState<'followers' | 'following'>(initialTab);
  const [serverLists, setServerLists] = useState<{ followers: CreatorProfile[]; following: CreatorProfile[] } | null>(null);

  useEffect(() => {
    if (!open || !hasCoreToken()) {
      setServerLists(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      const [f, g] = await Promise.all([
        coreApi.followers().catch(() => null),
        coreApi.following().catch(() => null),
      ]);
      if (cancelled) return;
      const toCreator = (u: CoreUser): CreatorProfile => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        bio: u.bio || '',
        location: '',
        verified: u.isVerified,
        followersCount: u.followersCount,
        followingCount: u.followingCount,
        likesCount: 0,
        isFollowing: false,
        isBlocked: false,
        genreKey: 'lifestyle',
        gender: 'male',
        isLiveNow: false,
        avatarUrl: u.avatarUrl ?? null,
      });
      setServerLists({
        followers: (f?.users ?? []).map(toCreator),
        following: (g?.users ?? []).map(toCreator),
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const list = useMemo(() => {
    const enrich = (c: CreatorProfile): CreatorProfile => {
      const local = state.creators.find((x) => x.id === c.id);
      return local ? { ...c, isBlocked: local.isBlocked, isFollowing: local.isFollowing } : c;
    };
    if (serverLists) {
      return serverLists[tab].map(enrich).filter((c) => !c.isBlocked);
    }
    if (tab === 'following') return state.creators.filter((c) => c.isFollowing && !c.isBlocked);
    return state.creators.filter((c) => !c.isBlocked);
  }, [state.creators, tab, serverLists]);

  return (
    <SheetOverlay open={open} onClose={onClose} title={t.connectionsTitle}>
      <div className="p-5 space-y-4">
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
          {(
            [
              { id: 'following', label: t.following },
              { id: 'followers', label: t.followers },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
                tab === item.id
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          {list.length === 0 ? (
            <div className="text-center py-8 text-sm text-[var(--text-secondary)]">
              {t.connectionsEmpty}
            </div>
          ) : (
            list.map((c) => (
              <CreatorCard
                key={c.id}
                creator={c}
                variant="compact"
                onOpenProfile={() => {
                  onClose();
                  onOpenCreator(c);
                }}
                onToggleFollow={toggleFollow}
                onMessage={() => {
                  onClose();
                  const conv = openOrCreateConversation(c);
                  window.dispatchEvent(
                    new CustomEvent('AVYRA:navigate', {
                      detail: { name: 'ChatThread', conversationId: conv.id },
                    })
                  );
                }}
              />
            ))
          )}
        </div>
      </div>
    </SheetOverlay>
  );
};

export const HelpGuidelinesDialog: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { t } = useAVYRAI18n();
  return (
    <SheetOverlay
      open={open}
      onClose={onClose}
      title={t.helpTitle}
      subtitle={t.helpSubtitle}
    >
      <div className="p-5 space-y-4 text-sm text-[var(--text-secondary)]">
        <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
          <ShieldCheck size={20} className="text-[#22C55E] shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-[var(--text-primary)]">{t.helpCard1Title}</div>
            <p className="text-xs mt-1">{t.helpCard1Desc}</p>
          </div>
        </div>
        <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
          <Award size={20} className="text-[#FFD166] shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-[var(--text-primary)]">{t.helpCard2Title}</div>
            <p className="text-xs mt-1">{t.helpCard2Desc}</p>
          </div>
        </div>
        <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
          <Users size={20} className="text-[#25F4EE] shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-[var(--text-primary)]">{t.helpCard3Title}</div>
            <p className="text-xs mt-1">{t.helpCard3Desc}</p>
          </div>
        </div>
        <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
          <UserPlus size={20} className="text-[var(--accent)] shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-[var(--text-primary)]">{t.helpCard4Title}</div>
            <p className="text-xs mt-1">{t.helpCard4Desc}</p>
          </div>
        </div>
      </div>
    </SheetOverlay>
  );
};

