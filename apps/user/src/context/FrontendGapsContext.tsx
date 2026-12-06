import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CarouselMeta,
  ChatAttachmentMeta,
  CreatorCareSettings,
  CreatorPlaylist,
  DuetMeta,
  FeedPersonalizationState,
  LocalScheduledLiveEvent,
  MessageRequestItem,
  ModerationAppealRecord,
  MultiGuestGridMode,
  StoryAudience,
  StoryItem,
  WellbeingSettings,
} from '../types/frontendGaps';
import {
  PREVIEW_APPEALS,
  PREVIEW_MESSAGE_REQUESTS,
  PREVIEW_PLAYLISTS,
  PREVIEW_SCHEDULED_EVENTS,
  PREVIEW_STORIES,
} from '../data/previewFixtures';
import { coreApi, hasCoreToken, type CoreStory } from '../services/coreApi';

const STORAGE_KEY = 'AVYRA_frontend_gaps_v1';

const mapCoreStoryToStoryItem = (s: CoreStory): StoryItem => {
  const createdAtEpoch = Date.parse(s.createdAt) || Date.now();
  const expiresAtEpoch = Date.parse(s.expiresAt) || createdAtEpoch + 24 * 3600_000;
  const ageH = Math.max(0, Math.floor((Date.now() - createdAtEpoch) / 3600_000));
  const leftH = Math.max(0, Math.round((expiresAtEpoch - Date.now()) / 3600_000));
  const isVideo = !!s.mediaUrl && /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(s.mediaUrl);
  return {
    id: s.id,
    creatorId: s.authorId,
    creatorUsername: s.author?.username ?? '',
    creatorDisplayName: s.author?.displayName || s.author?.username || 'AVYRA User',
    creatorVerified: !!s.author?.isVerified,
    mediaType: isVideo ? 'video' : s.mediaUrl ? 'photo' : 'gradient',
    mediaUrl: s.mediaUrl ?? null,
    gradientClass: 'from-[#FF7B54] via-[#F23868] to-[#9B5DE5]',
    audience: 'Public',
    createdAtLabel: ageH > 0 ? `${ageH}h ago` : 'Just now',
    createdAtEpoch,
    expiresInLabel: `${leftH}h left`,
    reactionsCount: s.replies?.length ?? 0,
    viewersPreview: (s.views ?? []).slice(-3).map((v) => ({
      username: v.username,
      displayName: v.displayName || v.username,
      viewedAt: 'recently',
    })),
    isPreviewOnly: false,
  };
};

interface PersistedGapsState {
  stories: StoryItem[];
  seenStoryIds: string[];
  playlists: CreatorPlaylist[];
  repostedPostIds: string[];
  feedPersonalization: FeedPersonalizationState;
  creatorCare: CreatorCareSettings;
  wellbeing: WellbeingSettings;
  appeals: ModerationAppealRecord[];
  messageRequests: MessageRequestItem[];
  chatAttachments: Record<string, ChatAttachmentMeta[]>;
  appliedCampaignIds: string[];
  previewMembershipIds: string[];
  scheduledEvents: LocalScheduledLiveEvent[];
  duetMetaByPostId: Record<string, DuetMeta>;
  carouselMetaByPostId: Record<string, CarouselMeta>;
  preferredMultiGuestGrid: MultiGuestGridMode;
  hasCompletedOnboarding: boolean;
  showContentWarnings: boolean;
}

const DEFAULT_PERSISTED_STATE: PersistedGapsState = {
  stories: PREVIEW_STORIES,
  seenStoryIds: [],
  playlists: PREVIEW_PLAYLISTS,
  repostedPostIds: [],
  feedPersonalization: {
    selectedTopics: ['travel', 'food', 'music', 'comedy'],
    preferredLanguages: ['Nepali', 'English'],
    notInterestedPostIds: [],
    mutedKeywords: [],
    recommendationReasons: {},
  },
  creatorCare: {
    commentFilterMode: 'hold_keywords',
    blockedKeywords: ['spam', 'scam', 'promo_bot'],
    mutedUsernames: [],
    moderators: [
      { username: 'sita_pokhara', displayName: 'Sita Gurung', role: 'Lead Mod' },
    ],
    liveSlowModeSec: 0,
    hideFlaggedChatAuto: true,
  },
  wellbeing: {
    dailyGoalMin: 60,
    todayUsageMin: 34,
    breakIntervalMin: 30,
    feedTimeLimitEnabled: true,
    quietHoursEnabled: false,
    quietStart: '22:30',
    quietEnd: '06:30',
  },
  appeals: PREVIEW_APPEALS,
  messageRequests: PREVIEW_MESSAGE_REQUESTS,
  chatAttachments: {},
  appliedCampaignIds: [],
  previewMembershipIds: [],
  scheduledEvents: PREVIEW_SCHEDULED_EVENTS,
  duetMetaByPostId: {},
  carouselMetaByPostId: {},
  preferredMultiGuestGrid: 4,
  hasCompletedOnboarding: true,
  showContentWarnings: true,
};

function loadState(): PersistedGapsState {
  if (typeof window === 'undefined') return DEFAULT_PERSISTED_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedGapsState>;
    return {
      ...DEFAULT_PERSISTED_STATE,
      ...parsed,
      feedPersonalization: {
        ...DEFAULT_PERSISTED_STATE.feedPersonalization,
        ...(parsed.feedPersonalization ?? {}),
      },
      creatorCare: {
        ...DEFAULT_PERSISTED_STATE.creatorCare,
        ...(parsed.creatorCare ?? {}),
      },
      wellbeing: {
        ...DEFAULT_PERSISTED_STATE.wellbeing,
        ...(parsed.wellbeing ?? {}),
      },
    };
  } catch {
    return DEFAULT_PERSISTED_STATE;
  }
}

interface FrontendGapsContextValue {
  stories: StoryItem[];
  seenStoryIds: string[];
  playlists: CreatorPlaylist[];
  repostedPostIds: string[];
  feedPersonalization: FeedPersonalizationState;
  creatorCare: CreatorCareSettings;
  wellbeing: WellbeingSettings;
  appeals: ModerationAppealRecord[];
  messageRequests: MessageRequestItem[];
  chatAttachments: Record<string, ChatAttachmentMeta[]>;
  appliedCampaignIds: string[];
  previewMembershipIds: string[];
  scheduledEvents: LocalScheduledLiveEvent[];
  duetMetaByPostId: Record<string, DuetMeta>;
  carouselMetaByPostId: Record<string, CarouselMeta>;
  preferredMultiGuestGrid: MultiGuestGridMode;
  hasCompletedOnboarding: boolean;
  showContentWarnings: boolean;
  activeStoryViewerId: string | null;
  showStoryCreatorModal: boolean;
  openStoryViewer: (storyId: string) => void;
  closeStoryViewer: () => void;
  openStoryCreator: () => void;
  closeStoryCreator: () => void;
  markStorySeen: (storyId: string) => void;
  reactToStory: (storyId: string, emoji: string) => void;
  toggleStoryHighlight: (storyId: string, highlightTitle?: string) => void;
  toggleStoryArchive: (storyId: string) => void;
  deleteStory: (storyId: string) => void;
  createStory: (input: {
    creatorUsername: string;
    creatorDisplayName: string;
    textSticker: string;
    musicTag?: string;
    locationTag?: string;
    audience: StoryAudience;
    mediaUrl?: string | null;
    gradientClass: string;
  }) => StoryItem;
  createPlaylist: (input: {
    title: string;
    description: string;
    creatorUsername: string;
    visibility: 'Public' | 'Followers' | 'Private';
    coverGenre: string;
    initialPostId?: string;
  }) => CreatorPlaylist;
  updatePlaylist: (
    playlistId: string,
    patch: Partial<Pick<CreatorPlaylist, 'title' | 'description' | 'visibility' | 'postIds'>>
  ) => void;
  togglePostInPlaylist: (playlistId: string, postId: string) => boolean;
  reorderPlaylistPost: (playlistId: string, postId: string, direction: 'up' | 'down') => void;
  toggleRepost: (postId: string) => boolean;
  markNotInterested: (postId: string, reason?: string) => void;
  restoreHiddenPosts: () => void;
  toggleTopicInterest: (topic: string) => void;
  togglePreferredLanguage: (lang: string) => void;
  addMutedFeedKeyword: (kw: string) => void;
  removeMutedFeedKeyword: (kw: string) => void;
  updateCreatorCare: (patch: Partial<CreatorCareSettings>) => void;
  addBlockedCommentKeyword: (kw: string) => void;
  removeBlockedCommentKeyword: (kw: string) => void;
  toggleMuteUsername: (username: string) => void;
  addModerator: (username: string, displayName: string, role: 'Lead Mod' | 'Chat Mod') => void;
  removeModerator: (username: string) => void;
  updateWellbeing: (patch: Partial<WellbeingSettings>) => void;
  submitAppealPreview: (input: {
    targetType: ModerationAppealRecord['targetType'];
    targetTitle: string;
    policyArea: string;
    statement: string;
  }) => void;
  setShowContentWarnings: (show: boolean) => void;
  acceptMessageRequest: (requestId: string) => MessageRequestItem | null;
  declineMessageRequest: (requestId: string) => void;
  addChatAttachment: (conversationId: string, attachment: ChatAttachmentMeta) => void;
  applyToCampaignPreview: (campaignId: string) => void;
  toggleMembershipPreview: (tierId: string) => boolean;
  addScheduledEvent: (event: Omit<LocalScheduledLiveEvent, 'id' | 'isPreviewOnly'>) => void;
  toggleScheduledEventReminder: (eventId: string) => void;
  registerDuetMeta: (postId: string, meta: DuetMeta) => void;
  registerCarouselMeta: (postId: string, meta: CarouselMeta) => void;
  setPreferredMultiGuestGrid: (mode: MultiGuestGridMode) => void;
  setHasCompletedOnboarding: (done: boolean) => void;
}

const FrontendGapsContext = createContext<FrontendGapsContextValue | null>(null);

export const FrontendGapsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedGapsState>(() => loadState());
  const [activeStoryViewerId, setActiveStoryViewerId] = useState<string | null>(null);
  const [showStoryCreatorModal, setShowStoryCreatorModal] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota failures gracefully
    }
  }, [state]);

  // Sync real stories from the backend (public endpoint â€” guests included).
  // Falls back to local/preview stories when the API is unreachable.
  useEffect(() => {
    let cancelled = false;
    coreApi
      .stories()
      .then((res) => {
        if (cancelled) return;
        const items = (res.stories ?? []).map(mapCoreStoryToStoryItem);
        setState((prev) => ({ ...prev, stories: items }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const markStorySeen = useCallback((storyId: string) => {
    setState((prev) =>
      prev.seenStoryIds.includes(storyId)
        ? prev
        : { ...prev, seenStoryIds: [...prev.seenStoryIds, storyId] }
    );
    if (hasCoreToken()) void coreApi.viewStory(storyId).catch(() => {});
  }, []);

  const openStoryViewer = useCallback(
    (storyId: string) => {
      setActiveStoryViewerId(storyId);
      markStorySeen(storyId);
    },
    [markStorySeen]
  );

  const closeStoryViewer = useCallback(() => setActiveStoryViewerId(null), []);
  const openStoryCreator = useCallback(() => setShowStoryCreatorModal(true), []);
  const closeStoryCreator = useCallback(() => setShowStoryCreatorModal(false), []);

  const reactToStory = useCallback((storyId: string, emoji: string) => {
    setState((prev) => ({
      ...prev,
      stories: prev.stories.map((st) =>
        st.id === storyId
          ? {
              ...st,
              reactionsCount: st.myReaction ? st.reactionsCount : st.reactionsCount + 1,
              myReaction: emoji,
            }
          : st
      ),
    }));
  }, []);

  const toggleStoryHighlight = useCallback((storyId: string, highlightTitle = 'Highlights') => {
    setState((prev) => ({
      ...prev,
      stories: prev.stories.map((st) =>
        st.id === storyId
          ? { ...st, isHighlighted: !st.isHighlighted, highlightTitle }
          : st
      ),
    }));
  }, []);

  const toggleStoryArchive = useCallback((storyId: string) => {
    setState((prev) => ({
      ...prev,
      stories: prev.stories.map((st) =>
        st.id === storyId ? { ...st, isArchived: !st.isArchived } : st
      ),
    }));
  }, []);

  const deleteStory = useCallback((storyId: string) => {
    setState((prev) => ({
      ...prev,
      stories: prev.stories.filter((s) => s.id !== storyId),
    }));
    if (hasCoreToken()) void coreApi.deleteStory(storyId).catch(() => {});
  }, []);

  const syncStories = useCallback(() => {
    coreApi
      .stories()
      .then((res) => {
        const items = (res.stories ?? []).map(mapCoreStoryToStoryItem);
        setState((prev) => ({ ...prev, stories: items }));
      })
      .catch(() => {});
  }, []);

  const createStory = useCallback(
    (input: {
      creatorUsername: string;
      creatorDisplayName: string;
      textSticker: string;
      musicTag?: string;
      locationTag?: string;
      audience: StoryAudience;
      mediaUrl?: string | null;
      gradientClass: string;
    }) => {
      const next: StoryItem = {
        id: `st-${Date.now()}`,
        creatorId: 'me',
        creatorUsername: input.creatorUsername,
        creatorDisplayName: input.creatorDisplayName,
        creatorVerified: false,
        mediaType: input.mediaUrl ? 'photo' : 'gradient',
        mediaUrl: input.mediaUrl ?? null,
        gradientClass: input.gradientClass,
        textSticker: input.textSticker,
        musicTag: input.musicTag,
        locationTag: input.locationTag,
        audience: input.audience,
        createdAtLabel: 'Just now',
        createdAtEpoch: Date.now(),
        expiresInLabel: '24h left',
        reactionsCount: 0,
        viewersPreview: [],
        isPreviewOnly: true,
      };
      setState((prev) => ({
        ...prev,
        stories: [next, ...prev.stories],
      }));
      // Persist to backend when authenticated with uploaded media; re-sync
      // replaces the optimistic local entry with the real server story.
      if (hasCoreToken() && input.mediaUrl) {
        void coreApi
          .createStory({ mediaUrl: input.mediaUrl, caption: input.textSticker || undefined })
          .then(() => syncStories())
          .catch(() => {});
      }
      return next;
    },
    [syncStories]
  );

  const createPlaylist = useCallback(
    (input: {
      title: string;
      description: string;
      creatorUsername: string;
      visibility: 'Public' | 'Followers' | 'Private';
      coverGenre: string;
      initialPostId?: string;
    }) => {
      const next: CreatorPlaylist = {
        id: `pl-${Date.now()}`,
        title: input.title.trim(),
        description: input.description.trim(),
        creatorUsername: input.creatorUsername,
        visibility: input.visibility,
        coverGenre: input.coverGenre,
        postIds: input.initialPostId ? [input.initialPostId] : [],
        updatedAtLabel: 'Updated just now',
        totalViewsEst: input.initialPostId ? 1200 : 0,
        isPreviewOnly: true,
      };
      setState((prev) => ({
        ...prev,
        playlists: [next, ...prev.playlists],
      }));
      return next;
    },
    []
  );

  const updatePlaylist = useCallback(
    (
      playlistId: string,
      patch: Partial<Pick<CreatorPlaylist, 'title' | 'description' | 'visibility' | 'postIds'>>
    ) => {
      setState((prev) => ({
        ...prev,
        playlists: prev.playlists.map((pl) =>
          pl.id === playlistId ? { ...pl, ...patch, updatedAtLabel: 'Updated just now' } : pl
        ),
      }));
    },
    []
  );

  const togglePostInPlaylist = useCallback((playlistId: string, postId: string) => {
    let added = false;
    setState((prev) => ({
      ...prev,
      playlists: prev.playlists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const exists = pl.postIds.includes(postId);
        added = !exists;
        return {
          ...pl,
          postIds: exists ? pl.postIds.filter((id) => id !== postId) : [...pl.postIds, postId],
          updatedAtLabel: 'Updated just now',
        };
      }),
    }));
    return added;
  }, []);

  const reorderPlaylistPost = useCallback(
    (playlistId: string, postId: string, direction: 'up' | 'down') => {
      setState((prev) => ({
        ...prev,
        playlists: prev.playlists.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const idx = pl.postIds.indexOf(postId);
          if (idx === -1) return pl;
          const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
          if (targetIdx < 0 || targetIdx >= pl.postIds.length) return pl;
          const copy = [...pl.postIds];
          const [item] = copy.splice(idx, 1);
          copy.splice(targetIdx, 0, item);
          return { ...pl, postIds: copy, updatedAtLabel: 'Updated just now' };
        }),
      }));
    },
    []
  );

  const toggleRepost = useCallback((postId: string) => {
    let isNowReposted = false;
    setState((prev) => {
      const exists = prev.repostedPostIds.includes(postId);
      isNowReposted = !exists;
      return {
        ...prev,
        repostedPostIds: exists
          ? prev.repostedPostIds.filter((id) => id !== postId)
          : [postId, ...prev.repostedPostIds],
      };
    });
    return isNowReposted;
  }, []);

  const markNotInterested = useCallback((postId: string, reason = 'Muted by you') => {
    setState((prev) => ({
      ...prev,
      feedPersonalization: {
        ...prev.feedPersonalization,
        notInterestedPostIds: prev.feedPersonalization.notInterestedPostIds.includes(postId)
          ? prev.feedPersonalization.notInterestedPostIds
          : [...prev.feedPersonalization.notInterestedPostIds, postId],
        recommendationReasons: {
          ...prev.feedPersonalization.recommendationReasons,
          [postId]: reason,
        },
      },
    }));
  }, []);

  const restoreHiddenPosts = useCallback(() => {
    setState((prev) => ({
      ...prev,
      feedPersonalization: {
        ...prev.feedPersonalization,
        notInterestedPostIds: [],
      },
    }));
  }, []);

  const toggleTopicInterest = useCallback((topic: string) => {
    setState((prev) => {
      const exists = prev.feedPersonalization.selectedTopics.includes(topic);
      return {
        ...prev,
        feedPersonalization: {
          ...prev.feedPersonalization,
          selectedTopics: exists
            ? prev.feedPersonalization.selectedTopics.filter((t) => t !== topic)
            : [...prev.feedPersonalization.selectedTopics, topic],
        },
      };
    });
  }, []);

  const togglePreferredLanguage = useCallback((lang: string) => {
    setState((prev) => {
      const exists = prev.feedPersonalization.preferredLanguages.includes(lang);
      return {
        ...prev,
        feedPersonalization: {
          ...prev.feedPersonalization,
          preferredLanguages: exists
            ? prev.feedPersonalization.preferredLanguages.filter((l) => l !== lang)
            : [...prev.feedPersonalization.preferredLanguages, lang],
        },
      };
    });
  }, []);

  const addMutedFeedKeyword = useCallback((kw: string) => {
    const clean = kw.trim().toLowerCase();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      feedPersonalization: {
        ...prev.feedPersonalization,
        mutedKeywords: prev.feedPersonalization.mutedKeywords.includes(clean)
          ? prev.feedPersonalization.mutedKeywords
          : [...prev.feedPersonalization.mutedKeywords, clean],
      },
    }));
  }, []);

  const removeMutedFeedKeyword = useCallback((kw: string) => {
    setState((prev) => ({
      ...prev,
      feedPersonalization: {
        ...prev.feedPersonalization,
        mutedKeywords: prev.feedPersonalization.mutedKeywords.filter((k) => k !== kw),
      },
    }));
  }, []);

  const updateCreatorCare = useCallback((patch: Partial<CreatorCareSettings>) => {
    setState((prev) => ({
      ...prev,
      creatorCare: { ...prev.creatorCare, ...patch },
    }));
  }, []);

  const addBlockedCommentKeyword = useCallback((kw: string) => {
    const clean = kw.trim().toLowerCase();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      creatorCare: {
        ...prev.creatorCare,
        blockedKeywords: prev.creatorCare.blockedKeywords.includes(clean)
          ? prev.creatorCare.blockedKeywords
          : [...prev.creatorCare.blockedKeywords, clean],
      },
    }));
  }, []);

  const removeBlockedCommentKeyword = useCallback((kw: string) => {
    setState((prev) => ({
      ...prev,
      creatorCare: {
        ...prev.creatorCare,
        blockedKeywords: prev.creatorCare.blockedKeywords.filter((k) => k !== kw),
      },
    }));
  }, []);

  const toggleMuteUsername = useCallback((username: string) => {
    const clean = username.trim().replace(/^@/, '');
    if (!clean) return;
    setState((prev) => {
      const exists = prev.creatorCare.mutedUsernames.includes(clean);
      return {
        ...prev,
        creatorCare: {
          ...prev.creatorCare,
          mutedUsernames: exists
            ? prev.creatorCare.mutedUsernames.filter((u) => u !== clean)
            : [...prev.creatorCare.mutedUsernames, clean],
        },
      };
    });
  }, []);

  const addModerator = useCallback(
    (username: string, displayName: string, role: 'Lead Mod' | 'Chat Mod') => {
      const clean = username.trim().replace(/^@/, '');
      if (!clean) return;
      setState((prev) => ({
        ...prev,
        creatorCare: {
          ...prev.creatorCare,
          moderators: prev.creatorCare.moderators.some((m) => m.username === clean)
            ? prev.creatorCare.moderators
            : [...prev.creatorCare.moderators, { username: clean, displayName: displayName || clean, role }],
        },
      }));
    },
    []
  );

  const removeModerator = useCallback((username: string) => {
    setState((prev) => ({
      ...prev,
      creatorCare: {
        ...prev.creatorCare,
        moderators: prev.creatorCare.moderators.filter((m) => m.username !== username),
      },
    }));
  }, []);

  const updateWellbeing = useCallback((patch: Partial<WellbeingSettings>) => {
    setState((prev) => ({
      ...prev,
      wellbeing: { ...prev.wellbeing, ...patch },
    }));
  }, []);

  const submitAppealPreview = useCallback(
    (input: {
      targetType: ModerationAppealRecord['targetType'];
      targetTitle: string;
      policyArea: string;
      statement: string;
    }) => {
      const next: ModerationAppealRecord = {
        id: `ap-${Date.now()}`,
        targetType: input.targetType,
        targetTitle: input.targetTitle,
        policyArea: input.policyArea,
        statement: input.statement,
        status: 'Submitted (Preview)',
        createdAtLabel: 'Just now',
        isPreviewOnly: true,
      };
      setState((prev) => ({
        ...prev,
        appeals: [next, ...prev.appeals],
      }));
    },
    []
  );

  const setShowContentWarnings = useCallback((show: boolean) => {
    setState((prev) => ({ ...prev, showContentWarnings: show }));
  }, []);

  const acceptMessageRequest = useCallback((requestId: string) => {
    let found: MessageRequestItem | null = null;
    setState((prev) => {
      found = prev.messageRequests.find((r) => r.id === requestId) ?? null;
      return {
        ...prev,
        messageRequests: prev.messageRequests.filter((r) => r.id !== requestId),
      };
    });
    return found;
  }, []);

  const declineMessageRequest = useCallback((requestId: string) => {
    setState((prev) => ({
      ...prev,
      messageRequests: prev.messageRequests.filter((r) => r.id !== requestId),
    }));
  }, []);

  const addChatAttachment = useCallback((conversationId: string, attachment: ChatAttachmentMeta) => {
    setState((prev) => ({
      ...prev,
      chatAttachments: {
        ...prev.chatAttachments,
        [conversationId]: [...(prev.chatAttachments[conversationId] ?? []), attachment],
      },
    }));
  }, []);

  const applyToCampaignPreview = useCallback((campaignId: string) => {
    setState((prev) => ({
      ...prev,
      appliedCampaignIds: prev.appliedCampaignIds.includes(campaignId)
        ? prev.appliedCampaignIds
        : [...prev.appliedCampaignIds, campaignId],
    }));
  }, []);

  const toggleMembershipPreview = useCallback((tierId: string) => {
    let active = false;
    setState((prev) => {
      const exists = prev.previewMembershipIds.includes(tierId);
      active = !exists;
      return {
        ...prev,
        previewMembershipIds: exists
          ? prev.previewMembershipIds.filter((id) => id !== tierId)
          : [...prev.previewMembershipIds, tierId],
      };
    });
    return active;
  }, []);

  const addScheduledEvent = useCallback(
    (event: Omit<LocalScheduledLiveEvent, 'id' | 'isPreviewOnly'>) => {
      const next: LocalScheduledLiveEvent = {
        ...event,
        id: `sch-${Date.now()}`,
        isPreviewOnly: true,
      };
      setState((prev) => ({
        ...prev,
        scheduledEvents: [next, ...prev.scheduledEvents],
      }));
    },
    []
  );

  const toggleScheduledEventReminder = useCallback((eventId: string) => {
    setState((prev) => ({
      ...prev,
      scheduledEvents: prev.scheduledEvents.map((ev) =>
        ev.id === eventId ? { ...ev, reminderSet: !ev.reminderSet } : ev
      ),
    }));
  }, []);

  const registerDuetMeta = useCallback((postId: string, meta: DuetMeta) => {
    setState((prev) => ({
      ...prev,
      duetMetaByPostId: { ...prev.duetMetaByPostId, [postId]: meta },
    }));
  }, []);

  const registerCarouselMeta = useCallback((postId: string, meta: CarouselMeta) => {
    setState((prev) => ({
      ...prev,
      carouselMetaByPostId: { ...prev.carouselMetaByPostId, [postId]: meta },
    }));
  }, []);

  const setPreferredMultiGuestGrid = useCallback((mode: MultiGuestGridMode) => {
    setState((prev) => ({ ...prev, preferredMultiGuestGrid: mode }));
  }, []);

  const setHasCompletedOnboarding = useCallback((done: boolean) => {
    setState((prev) => ({ ...prev, hasCompletedOnboarding: done }));
  }, []);

  const value = useMemo<FrontendGapsContextValue>(
    () => ({
      ...state,
      activeStoryViewerId,
      showStoryCreatorModal,
      openStoryViewer,
      closeStoryViewer,
      openStoryCreator,
      closeStoryCreator,
      markStorySeen,
      reactToStory,
      toggleStoryHighlight,
      toggleStoryArchive,
      deleteStory,
      createStory,
      createPlaylist,
      updatePlaylist,
      togglePostInPlaylist,
      reorderPlaylistPost,
      toggleRepost,
      markNotInterested,
      restoreHiddenPosts,
      toggleTopicInterest,
      togglePreferredLanguage,
      addMutedFeedKeyword,
      removeMutedFeedKeyword,
      updateCreatorCare,
      addBlockedCommentKeyword,
      removeBlockedCommentKeyword,
      toggleMuteUsername,
      addModerator,
      removeModerator,
      updateWellbeing,
      submitAppealPreview,
      setShowContentWarnings,
      acceptMessageRequest,
      declineMessageRequest,
      addChatAttachment,
      applyToCampaignPreview,
      toggleMembershipPreview,
      addScheduledEvent,
      toggleScheduledEventReminder,
      registerDuetMeta,
      registerCarouselMeta,
      setPreferredMultiGuestGrid,
      setHasCompletedOnboarding,
    }),
    [
      state,
      activeStoryViewerId,
      showStoryCreatorModal,
      openStoryViewer,
      closeStoryViewer,
      openStoryCreator,
      closeStoryCreator,
      markStorySeen,
      reactToStory,
      toggleStoryHighlight,
      toggleStoryArchive,
      deleteStory,
      createStory,
      createPlaylist,
      updatePlaylist,
      togglePostInPlaylist,
      reorderPlaylistPost,
      toggleRepost,
      markNotInterested,
      restoreHiddenPosts,
      toggleTopicInterest,
      togglePreferredLanguage,
      addMutedFeedKeyword,
      removeMutedFeedKeyword,
      updateCreatorCare,
      addBlockedCommentKeyword,
      removeBlockedCommentKeyword,
      toggleMuteUsername,
      addModerator,
      removeModerator,
      updateWellbeing,
      submitAppealPreview,
      setShowContentWarnings,
      acceptMessageRequest,
      declineMessageRequest,
      addChatAttachment,
      applyToCampaignPreview,
      toggleMembershipPreview,
      addScheduledEvent,
      toggleScheduledEventReminder,
      registerDuetMeta,
      registerCarouselMeta,
      setPreferredMultiGuestGrid,
      setHasCompletedOnboarding,
    ]
  );

  return <FrontendGapsContext.Provider value={value}>{children}</FrontendGapsContext.Provider>;
};

export function useFrontendGaps(): FrontendGapsContextValue {
  const ctx = useContext(FrontendGapsContext);
  if (!ctx) {
    throw new Error('useFrontendGaps must be used inside FrontendGapsProvider');
  }
  return ctx;
}

