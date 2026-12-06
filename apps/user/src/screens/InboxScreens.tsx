import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Bell,
  BellOff,
  CheckCheck,
  Film,
  Gift,
  MessageSquarePlus,
  Mic,
  Paperclip,
  Radio,
  Send,
  Settings,
  ShieldAlert,
  ShieldBan,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { AppRoute, NotificationCategory } from '../types/AVYRA';
import { useAVYRA } from '../context/AVYRAContext';
import { coreApi } from '../services/coreApi';
import { useFrontendGaps } from '../context/FrontendGapsContext';
import {
  formatT,
  translateNotificationCategory,
  useAVYRAI18n,
} from '../i18n/translations';
import { CreatorAvatar, AVYRAEmptyState, VerifiedBadge } from '../components/CommonComponents';
import {
  AVYRAButton,
  AVYRAIconButton,
  AVYRAPageHeader,
  AVYRATabs,
} from '../components/DesignSystem';
import { ReportBottomSheet } from '../components/ModalsAndSheets';
import { CURATED_PHOTO_PRESETS } from '../data/previewFixtures';

export const InboxScreen: React.FC<{ onNavigate: (route: AppRoute) => void }> = ({
  onNavigate,
}) => {
  const {
    state,
    preferences,
    unreadNotificationsCount,
    openOrCreateConversation,
    toggleMuteConversation,
    deleteConversation,
    showMessage,
    syncInbox,
  } = useAVYRA();
  const { t } = useAVYRAI18n();

  const [sectionTab, setSectionTab] = useState<'messages' | 'requests'>('messages');
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [showNewChat, setShowNewChat] = useState(false);

  // Real message requests: pending conversations where someone else initiated.
  const messageRequests = useMemo(
    () =>
      state.conversations.filter(
        (c) => c.status === 'pending' && c.requestedBy && c.requestedBy !== preferences.serverUserId
      ),
    [state.conversations, preferences.serverUserId]
  );

  const visibleConversations = useMemo(() => {
    if (filter === 'unread') return state.conversations.filter((c) => c.unreadCount > 0);
    return state.conversations;
  }, [state.conversations, filter]);

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        title={t.inbox}
        subtitle={t.inboxTitle}
        actions={
          <>
            <AVYRAButton
              size="sm"
              variant="secondary"
              onClick={() => onNavigate({ name: 'Notifications' })}
            >
              <Bell size={14} className="text-[#F23868]" />
              <span>{t.alerts}</span>
              {unreadNotificationsCount > 0 && (
                <span className="font-mono-num text-[#F23868] font-extrabold">
                  ({unreadNotificationsCount})
                </span>
              )}
            </AVYRAButton>
            <AVYRAButton size="sm" onClick={() => setShowNewChat(true)}>
              <MessageSquarePlus size={14} /> {t.inboxNewChat}
            </AVYRAButton>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <AVYRATabs
          activeId={sectionTab}
          onChange={setSectionTab}
          tabs={[
            { id: 'messages', label: t.inboxTabMessages, count: state.conversations.length },
            { id: 'requests', label: t.inboxTabRequests, count: messageRequests.length },
          ]}
        />

        {sectionTab === 'messages' && (
          <div className="flex gap-2">
            {(['all', 'unread'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-bold capitalize transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab
                    ? 'bg-gradient-to-r from-[#F23868] to-[#FF3B7F] text-white shadow-[0_0_12px_rgba(242,56,104,0.45)]'
                    : 'lg-floating text-[var(--text-secondary)]'
                }`}
              >
                {tab === 'all' ? t.all : t.inboxUnreadOnly}
              </button>
            ))}
          </div>
        )}
      </div>

      {sectionTab === 'requests' ? (
        messageRequests.length === 0 ? (
          <AVYRAEmptyState
            title={t.inboxTabRequests}
            subtitle={t.inboxEmptySubtitle}
          />
        ) : (
          <div className="rounded-3xl lg-primary divide-y divide-[var(--border-color)]/60 overflow-hidden">
            {messageRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <CreatorAvatar displayName={req.peerName} avatarUrl={undefined} size={44} />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-bold text-sm text-[var(--text-primary)]">
                        {req.peerName}
                      </span>
                      <span className="text-xs text-[var(--text-secondary)]">@{req.peerUsername}</span>
                      <span className="text-[11px] text-[#25F4EE]">{req.lastTimestampLabel}</span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">{req.lastMessage || 'Sent you a message request'}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void coreApi.declineConversation(req.id.replace(/^srv_conv_/, '')).then(() => syncInbox());
                      showMessage(`${t.inboxDeclineRequest}: @${req.peerUsername}`);
                    }}
                    className="min-h-[44px] px-4 py-1.5 rounded-full lg-floating text-xs font-bold text-[var(--text-secondary)] cursor-pointer"
                  >
                    {t.inboxDeclineRequest}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void coreApi.acceptConversation(req.id.replace(/^srv_conv_/, '')).then(() => syncInbox());
                      showMessage(`Message request accepted — chat with @${req.peerUsername}`);
                    }}
                    className="min-h-[44px] px-4 py-1.5 rounded-full bg-[#22C55E] text-[#0B0C10] text-xs font-extrabold cursor-pointer"
                  >
                    {t.inboxAcceptRequest}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : visibleConversations.length === 0 ? (
        <AVYRAEmptyState
          title={filter === 'unread' ? t.notificationsEmpty : t.inboxEmpty}
          subtitle={t.inboxEmptySubtitle}
          actionLabel={t.inboxStartNewChat}
          onAction={() => setShowNewChat(true)}
        />
      ) : (
        <div className="rounded-3xl lg-primary divide-y divide-[var(--border-color)]/60 overflow-hidden">
          {visibleConversations.map((conv) => (
            <div
              key={conv.id}
              className="px-3.5 py-3 hover:bg-white/5 flex items-center justify-between gap-3 transition-colors"
            >
              <button
                type="button"
                onClick={() => onNavigate({ name: 'ChatThread', conversationId: conv.id })}
                className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
              >
                <div className="relative shrink-0">
                  <CreatorAvatar displayName={conv.peerName} size={46} />
                  {conv.isOnline && (
                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#22C55E] border-2 border-[var(--bg-secondary)]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm text-[var(--text-primary)] truncate">
                      {conv.peerName}
                    </span>
                    <span className="text-[11px] text-[var(--text-secondary)] shrink-0">
                      {conv.lastTimestampLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p className="text-xs text-[var(--text-secondary)] truncate">
                      {conv.lastMessage}
                    </p>
                    {conv.unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#F23868] text-white font-mono-num text-[10px] font-bold shrink-0">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                <AVYRAIconButton
                  size="sm"
                  variant="surface"
                  onClick={() => toggleMuteConversation(conv.id)}
                  title={conv.isMuted ? t.inboxUnmute : t.inboxMute}
                  aria-label={conv.isMuted ? t.inboxUnmute : t.inboxMute}
                >
                  {conv.isMuted ? <BellOff size={15} /> : <Volume2 size={15} />}
                </AVYRAIconButton>
                <AVYRAIconButton
                  size="sm"
                  variant="surface"
                  onClick={() => deleteConversation(conv.id)}
                  title={t.inboxDeleteConv}
                  aria-label={t.inboxDeleteConv}
                  className="hover:!text-[#EF4444]"
                >
                  <Trash2 size={15} />
                </AVYRAIconButton>
              </div>
            </div>
          ))}
        </div>
      )}

      {showNewChat &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[var(--z-modal-base)] flex items-center justify-center bg-black/65 p-4"
            onClick={() => setShowNewChat(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[80vh] flex flex-col rounded-3xl lg-frosted overflow-hidden shadow-2xl"
            >
              <div className="px-5 py-4 border-b border-[var(--border-color)]/60 flex items-center justify-between">
                <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                  {t.inboxMsgCreator}
                </h3>
                <AVYRAIconButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowNewChat(false)}
                  aria-label={t.modalCloseAria}
                >
                  <X size={15} />
                </AVYRAIconButton>
              </div>
              <div className="p-4 space-y-2 overflow-y-auto">
                {state.creators
                  .filter((c) => !c.isBlocked)
                  .map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        const conv = openOrCreateConversation(c);
                        setShowNewChat(false);
                        onNavigate({ name: 'ChatThread', conversationId: conv.id });
                      }}
                      className="w-full p-3 rounded-2xl lg-primary hover:border-[var(--accent)] flex items-center gap-3 text-left cursor-pointer"
                    >
                      <CreatorAvatar displayName={c.displayName} size={38} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 text-sm font-bold text-[var(--text-primary)]">
                          <span className="truncate">{c.displayName}</span>
                          {c.verified && <VerifiedBadge size={13} />}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] truncate">
                          @{c.username}
                        </div>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export const ChatThreadScreen: React.FC<{
  conversationId: string;
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ conversationId, onBack, onNavigate }) => {
  const { state, markConversationRead, sendChatMessage, blockCreator, showMessage } = useAVYRA();
  const { chatAttachments, addChatAttachment } = useFrontendGaps();
  const { t } = useAVYRAI18n();
  const [text, setText] = useState('');
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [showReport, setShowReport] = useState(false);

  const conv = state.conversations.find((c) => c.id === conversationId);
  const messages = useMemo(
    () =>
      state.chatMessages
        .filter((m) => m.conversationId === conversationId)
        .sort((a, b) => a.createdAt - b.createdAt),
    [state.chatMessages, conversationId]
  );

  const attachments = useMemo(
    () => chatAttachments[conversationId] ?? [],
    [chatAttachments, conversationId]
  );

  React.useEffect(() => {
    if (conv && conv.unreadCount > 0) {
      markConversationRead(conv.id);
    }
  }, [conv, markConversationRead]);

  if (!conv) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <AVYRAEmptyState
          title={t.inboxConvNotFound}
          subtitle={t.inboxConvDeletedDesc}
          actionLabel={t.back}
          onAction={onBack}
        />
      </div>
    );
  }

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    sendChatMessage(conv.id, text);
    setText('');
  };

  const handleToggleVoiceNote = () => {
    if (!isRecordingVoice) {
      setIsRecordingVoice(true);
    } else {
      setIsRecordingVoice(false);
      addChatAttachment(conv.id, {
        kind: 'voice',
        label: 'Voice note · 0:08',
        durationSec: 8,
      });
      showMessage(t.inboxVoiceNoteBtn);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-2 sm:px-6 py-2 sm:py-4 pb-[calc(16px+env(safe-area-inset-bottom))] md:pb-6 flex flex-col h-[calc(100dvh-16px)]">
      <div className="p-3.5 rounded-t-3xl lg-frosted flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <AVYRAIconButton size="sm" variant="surface" onClick={onBack} aria-label={t.back}>
            <ArrowLeft size={16} />
          </AVYRAIconButton>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'UserProfile', creatorId: conv.peerId })}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          >
            <CreatorAvatar displayName={conv.peerName} size={38} />
            <div className="min-w-0">
              <div className="font-display font-bold text-sm text-[var(--text-primary)] truncate">
                {conv.peerName}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                @{conv.peerUsername} {conv.isOnline ? `· ${t.online}` : ''}
              </div>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <AVYRAIconButton
            size="sm"
            variant="surface"
            onClick={() => setShowReport(true)}
            title={t.profileReport}
            aria-label={t.profileReport}
            className="hover:!text-[#F59E0B]"
          >
            <ShieldAlert size={15} />
          </AVYRAIconButton>
          <AVYRAIconButton
            size="sm"
            variant="surface"
            onClick={() => {
              blockCreator(conv.peerId);
              showMessage(`${t.profileBlock}: @${conv.peerUsername}`);
            }}
            title={t.profileBlock}
            aria-label={t.profileBlock}
            className="!text-[#EF4444]"
          >
            <ShieldBan size={15} />
          </AVYRAIconButton>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 lg-primary !rounded-none border-y-0">
        {messages.map((msg, idx) => {
          const showGroup = idx === 0 || messages[idx - 1].dayGroup !== msg.dayGroup;
          return (
            <React.Fragment key={msg.id}>
              {showGroup && (
                <div className="text-center">
                  <span className="px-3 py-1 rounded-full lg-floating text-[10px] font-semibold text-[var(--text-secondary)]">
                    {msg.dayGroup}
                  </span>
                </div>
              )}
              <div className={`flex ${msg.senderIsMe ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] sm:max-w-[75%] px-4 py-2.5 rounded-2xl text-sm ${
                    msg.senderIsMe
                      ? 'bg-gradient-to-r from-[#F23868] to-[#FF3B7F] text-white rounded-br-sm shadow-[0_4px_16px_rgba(242,56,104,0.28)]'
                      : 'lg-frosted text-[var(--text-primary)] rounded-bl-sm'
                  }`}
                >
                  <p className="break-words">{msg.text}</p>
                  <div
                    className={`text-[10px] mt-1 ${
                      msg.senderIsMe ? 'text-white/75 text-right' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {msg.timestampLabel}
                  </div>
                </div>
              </div>
            </React.Fragment>
          );
        })}

        {attachments.length > 0 && (
          <div className="space-y-2 pt-2">
            {attachments.map((att, index) => (
              <div key={`${att.label}-${index}`} className="flex justify-end">
                <div className="max-w-[85%] sm:max-w-[75%] px-3.5 py-2.5 rounded-2xl rounded-br-sm bg-[#25F4EE]/15 border border-[#25F4EE]/40 text-xs text-[var(--text-primary)] space-y-1">
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span className="flex items-center gap-1.5">
                      {att.kind === 'voice' ? <Mic size={13} className="text-[#25F4EE]" /> : <Film size={13} className="text-[#F23868]" />}
                      {att.label}
                    </span>
                  </div>
                  {att.kind === 'voice' && (
                    <div className="flex items-center gap-1 pt-0.5">
                      {[4, 8, 12, 6, 14, 9, 5, 11, 7].map((h, i) => (
                        <span
                          key={i}
                          className="w-1 rounded-full bg-[#25F4EE]"
                          style={{ height: `${h}px` }}
                        />
                      ))}
                    </div>
                  )}
                  {att.postId && (
                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'VideoDetail', postId: att.postId! })}
                      className="text-[11px] font-bold text-[#25F4EE] hover:underline cursor-pointer"
                    >
                      Open shared short →
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showMediaPicker && (
        <div className="px-3 py-2.5 lg-frosted !rounded-none space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
            <span>{t.inboxAttachMediaBtn}</span>
            <button
              type="button"
              onClick={() => setShowMediaPicker(false)}
              className="text-[var(--text-secondary)] cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {state.posts.slice(0, 4).map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => {
                  addChatAttachment(conv.id, {
                    kind: 'video_share',
                    label: `Short: ${post.caption.slice(0, 32)}...`,
                    postId: post.id,
                  });
                  setShowMediaPicker(false);
                }}
                className="px-3 py-1.5 rounded-xl lg-floating hover:border-[#25F4EE] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                🎬 {post.caption.slice(0, 24)}...
              </button>
            ))}
            {CURATED_PHOTO_PRESETS.slice(0, 2).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  addChatAttachment(conv.id, {
                    kind: 'photo',
                    label: `Photo: ${p.title}`,
                  });
                  setShowMediaPicker(false);
                }}
                className="px-3 py-1.5 rounded-xl lg-floating hover:border-[#F23868] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                🖼️ {p.title}
              </button>
            ))}
          </div>
        </div>
      )}

      <form
        onSubmit={handleSend}
        className="p-3 rounded-b-3xl lg-frosted flex items-center gap-2"
      >
        <button
          type="button"
          onClick={() => setShowMediaPicker((s) => !s)}
          title={t.inboxAttachMediaBtn}
          aria-label={t.inboxAttachMediaBtn}
          className="w-11 h-11 rounded-full lg-floating text-[var(--text-secondary)] hover:text-[#25F4EE] flex items-center justify-center cursor-pointer shrink-0"
        >
          <Paperclip size={16} />
        </button>
        <button
          type="button"
          onClick={handleToggleVoiceNote}
          title={t.inboxVoiceNoteBtn}
          aria-label={t.inboxVoiceNoteBtn}
          className={`w-11 h-11 rounded-full flex items-center justify-center cursor-pointer shrink-0 ${
            isRecordingVoice
              ? 'bg-[#EF4444] border border-[#EF4444] text-white ring-4 ring-[#EF4444]/30'
              : 'lg-floating text-[var(--text-secondary)] hover:text-[#F23868]'
          }`}
        >
          {isRecordingVoice ? <Square size={14} /> : <Mic size={16} />}
        </button>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={formatT(t.chatMessageTo, { username: conv.peerUsername })}
          className="flex-1 min-w-0 min-h-[44px] px-4 py-2.5 rounded-full lg-primary text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          aria-label="Send message"
          className="w-11 h-11 rounded-full bg-[var(--accent)] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
        >
          <Send size={16} />
        </button>
      </form>

      <ReportBottomSheet
        open={showReport}
        targetLabel={`@${conv.peerUsername}`}
        onClose={() => setShowReport(false)}
      />
    </div>
  );
};

export const NotificationsScreen: React.FC<{
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ onBack, onNavigate }) => {
  const { state, markAllNotificationsRead, markNotificationRead, toggleFollow } = useAVYRA();
  const { t } = useAVYRAI18n();
  const [filterMode, setFilterMode] = useState<NotificationCategory | 'gifts' | 'live_invites'>(
    NotificationCategory.ALL
  );

  const categories = Object.values(NotificationCategory);
  const filtered = useMemo(() => {
    if (filterMode === NotificationCategory.ALL) return state.notifications;
    if (filterMode === 'gifts') {
      return state.notifications.filter((n) =>
        `${n.message} ${n.previewText ?? ''}`.toLowerCase().match(/gift|coin|momo|chiya|rose|🪙/)
      );
    }
    if (filterMode === 'live_invites') {
      return state.notifications.filter(
        (n) =>
          n.category === NotificationCategory.LIVE ||
          `${n.message} ${n.previewText ?? ''}`.toLowerCase().match(/live|pk|invite|host/)
      );
    }
    return state.notifications.filter((n) => n.category === filterMode);
  }, [state.notifications, filterMode]);

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title={t.notificationsTitle}
        actions={
          <>
            <AVYRAButton
              size="sm"
              variant="secondary"
              onClick={markAllNotificationsRead}
            >
              <CheckCheck size={14} className="text-[#22C55E]" /> {t.notificationsMarkAllRead}
            </AVYRAButton>
            <AVYRAIconButton
              size="sm"
              variant="surface"
              onClick={() => onNavigate({ name: 'Settings' })}
              aria-label={t.settings}
              title={t.settings}
            >
              <Settings size={15} />
            </AVYRAIconButton>
          </>
        }
      />

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterMode(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              filterMode === cat
                ? 'bg-gradient-to-r from-[#F23868] to-[#FF3B7F] text-white shadow-[0_0_12px_rgba(242,56,104,0.45)]'
                : 'lg-floating text-[var(--text-secondary)]'
            }`}
          >
            {translateNotificationCategory(cat, t)}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setFilterMode('gifts')}
          className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
            filterMode === 'gifts'
              ? 'bg-[#FFD166] text-[#0B0C10]'
              : 'lg-floating text-[var(--text-secondary)]'
          }`}
        >
          <Gift size={12} /> {t.notifTabGifts}
        </button>
        <button
          type="button"
          onClick={() => setFilterMode('live_invites')}
          className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
            filterMode === 'live_invites'
              ? 'bg-[#25F4EE] text-[#0B0C10]'
              : 'lg-floating text-[var(--text-secondary)]'
          }`}
        >
          <Radio size={12} /> {t.notifTabLiveInvites}
        </button>
      </div>

      {filtered.length === 0 ? (
        <AVYRAEmptyState
          title={t.notificationsEmpty}
          subtitle={t.notifEmptySubtitle}
        />
      ) : (
        <div className="rounded-3xl lg-primary divide-y divide-[var(--border-color)]/60 overflow-hidden">
          {filtered.map((item) => {
            const creator = state.creators.find((c) => c.id === item.actorId);
            return (
              <div
                key={item.id}
                onClick={() => markNotificationRead(item.id)}
                className={`px-3.5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 transition-colors cursor-pointer ${
                  item.isRead ? 'hover:bg-white/5' : 'bg-[var(--accent)]/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <CreatorAvatar displayName={item.actorName} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-[var(--text-primary)]">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigate({ name: 'UserProfile', creatorId: item.actorId });
                        }}
                        className="font-bold hover:underline cursor-pointer"
                      >
                        {item.actorName}
                      </button>{' '}
                      <span className="text-[var(--text-secondary)]">{item.message}</span>
                    </div>
                    {item.previewText && (
                      <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                        {item.previewText}
                      </p>
                    )}
                    <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {item.timeLabel} · {translateNotificationCategory(item.category, t)}
                    </div>
                  </div>
                </div>

                {item.category === NotificationCategory.FOLLOWERS && creator && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFollow(creator.id);
                    }}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 cursor-pointer ${
                      creator.isFollowing
                        ? 'bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-primary)]'
                        : 'bg-[var(--accent)] text-white'
                    }`}
                  >
                    {creator.isFollowing ? t.inboxFriends : t.inboxFollowBack}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

