export type StoryAudience = 'Public' | 'Friends' | 'Close Friends';

export interface StoryItem {
  id: string;
  creatorId: string;
  creatorUsername: string;
  creatorDisplayName: string;
  creatorVerified: boolean;
  mediaType: 'gradient' | 'photo' | 'video';
  mediaUrl?: string | null;
  gradientClass: string;
  textSticker?: string;
  musicTag?: string;
  locationTag?: string;
  audience: StoryAudience;
  createdAtLabel: string;
  createdAtEpoch: number;
  expiresInLabel: string;
  isArchived?: boolean;
  isHighlighted?: boolean;
  highlightTitle?: string;
  reactionsCount: number;
  myReaction?: string | null;
  viewersPreview: { username: string; displayName: string; reaction?: string; viewedAt: string }[];
  isPreviewOnly?: boolean;
}

export interface CreatorPlaylist {
  id: string;
  title: string;
  description: string;
  creatorUsername: string;
  visibility: 'Public' | 'Followers' | 'Private';
  coverGenre: string;
  postIds: string[];
  updatedAtLabel: string;
  totalViewsEst: number;
  isPreviewOnly?: boolean;
}

export interface ChallengeLeaderboardEntry {
  rank: number;
  username: string;
  displayName: string;
  scoreLabel: string;
  postId?: string;
}

export interface ChallengeCampaign {
  id: string;
  hashtag: string;
  title: string;
  subtitle: string;
  sponsorLabel: string;
  prizePoolLabel: string;
  participantsCount: number;
  entriesCount: number;
  endsInLabel: string;
  provinceFocus: string;
  genreKey: string;
  rules: string[];
  eligibility: string;
  leaderboard: ChallengeLeaderboardEntry[];
  isPreviewOnly?: boolean;
}

export type DuetLayoutMode = 'split-h' | 'split-v' | 'pip' | 'greenscreen';

export interface PhotoCarouselSlide {
  id: string;
  imageUrl: string;
  caption: string;
  durationSec: 2 | 3 | 4 | 5;
}

export type CarouselTransitionStyle = 'slide' | 'fade' | 'zoom';

export interface AiCaptionSegment {
  id: string;
  startSec: number;
  endSec: number;
  textEn: string;
  textNe: string;
  textRoman: string;
}

export interface AiCalendarSlot {
  id: string;
  dayLabel: string;
  bestTimeNpt: string;
  format: 'Short Video' | 'Photo Carousel' | 'Duet' | 'LIVE Stream';
  topic: string;
  hook: string;
  hashtags: string[];
  estimatedReachBand: string;
}

export interface AiStyleDesignCard {
  id: string;
  name: string;
  tagline: string;
  palette: [string, string, string];
  filterPreset: string;
  transitionStyle: string;
  typographyStyle: string;
  speed: 0.5 | 1 | 1.5 | 2;
  soundId: string;
  sampleOverlay: string;
  genreKey: string;
}

export type MultiGuestGridMode = 2 | 4 | 6 | 9 | 16;

export type GuestConnectionQuality = 'good' | 'fair' | 'reconnecting' | 'waiting';

export type NepalProvince =
  | 'All Nepal'
  | 'Koshi'
  | 'Madhesh'
  | 'Bagmati'
  | 'Gandaki'
  | 'Lumbini'
  | 'Karnali'
  | 'Sudurpashchim';

export type RegionalLanguageTag =
  | 'All Languages'
  | 'Nepali'
  | 'Nepal Bhasa'
  | 'Maithili'
  | 'Bhojpuri'
  | 'Tamang'
  | 'Gurung'
  | 'Tharu';

export type TrendingTimeWindow = '24h' | '7d' | '30d';

export interface ProvinceTrendingItem {
  id: string;
  rank: number;
  title: string;
  hashtag: string;
  province: Exclude<NepalProvince, 'All Nepal'>;
  district: string;
  language: Exclude<RegionalLanguageTag, 'All Languages'>;
  category: string;
  festivalTag?: string;
  growthPct: number;
  viewsCount: number;
  window: TrendingTimeWindow;
  isPreviewOnly: boolean;
}

export interface FeedPersonalizationState {
  selectedTopics: string[];
  preferredLanguages: string[];
  notInterestedPostIds: string[];
  mutedKeywords: string[];
  recommendationReasons: Record<string, string>;
}

export interface CreatorCareSettings {
  commentFilterMode: 'all' | 'hold_keywords' | 'followers_only';
  blockedKeywords: string[];
  mutedUsernames: string[];
  moderators: { username: string; displayName: string; role: 'Lead Mod' | 'Chat Mod' }[];
  liveSlowModeSec: 0 | 5 | 15 | 30;
  hideFlaggedChatAuto: boolean;
}

export interface WellbeingSettings {
  dailyGoalMin: number;
  todayUsageMin: number;
  breakIntervalMin: 0 | 15 | 30 | 60;
  feedTimeLimitEnabled: boolean;
  quietHoursEnabled: boolean;
  quietStart: string;
  quietEnd: string;
}

export interface ModerationAppealRecord {
  id: string;
  targetType: 'Short Video' | 'LIVE Stream' | 'Comment';
  targetTitle: string;
  policyArea: string;
  statement: string;
  status: 'Submitted (Preview)' | 'Under Review (Preview)' | 'Resolved (Preview)';
  createdAtLabel: string;
  isPreviewOnly: true;
}

export interface MarketplaceCampaign {
  id: string;
  brandName: string;
  title: string;
  category: string;
  province: string;
  budgetBandNpr: string;
  deadlineLabel: string;
  deliverables: string[];
  requirements: string[];
  minFollowers: number;
  isApplied?: boolean;
  isPreviewOnly: true;
}

export interface MembershipTier {
  id: string;
  name: string;
  badgeEmoji: string;
  priceCoinsPerMonth: number;
  accentColor: string;
  perks: string[];
  subscriberCountPreview: number;
  isPreviewOnly: true;
}

export interface MessageRequestItem {
  id: string;
  username: string;
  displayName: string;
  previewText: string;
  receivedAtLabel: string;
  mutualFollowersCount: number;
  isPreviewOnly: true;
}

export interface ChatAttachmentMeta {
  kind: 'voice' | 'video_share' | 'photo';
  label: string;
  durationSec?: number;
  postId?: string;
}

export interface LocalScheduledLiveEvent {
  id: string;
  title: string;
  category: string;
  scheduledDateLabel: string;
  scheduledTimeNpt: string;
  audience: 'Public' | 'Followers';
  coHostUsername?: string;
  reminderSet: boolean;
  isPreviewOnly: boolean;
}

export interface DuetMeta {
  layout: DuetLayoutMode;
  sourceCreatorUsername: string;
  sourceCaption: string;
}

export interface CarouselMeta {
  slides: PhotoCarouselSlide[];
  transition: CarouselTransitionStyle;
}
