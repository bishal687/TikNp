export interface AiVideoFramePayload {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  data: string;
}

export interface AiSceneSegment {
  id: string;
  startSec: number;
  endSec: number;
  label: string;
  actionSummary: string;
  energyLevel: 'high' | 'medium' | 'calm';
  keep: boolean;
}

export interface AiHighlightMoment {
  id: string;
  startSec: number;
  endSec: number;
  title: string;
  hookScore: number;
  reason: string;
}

export interface AiDesignSuggestion {
  id: string;
  styleName: string;
  tagline: string;
  palette: [string, string, string];
  typographyStyle: string;
  transitionStyle: string;
  filterPreset: string;
  soundId: string;
  speed: 0.5 | 1 | 1.5 | 2;
  textOverlay: string;
  genreKey: string;
  reason: string;
}

export interface AiVideoAnalysisResult {
  summary: string;
  detectedSubjects: string[];
  scenes: AiSceneSegment[];
  highlights: AiHighlightMoment[];
  pausesOrRepeatsNote: string;
  transcriptSummary: string;
  recommendedDurationSec: number;
  recommendedFormat: string;
  recommendedTrimStart: number;
  recommendedTrimEnd: number;
  recommendedSpeed: 0.5 | 1 | 1.5 | 2;
  recommendedFilter: string;
  recommendedSoundId: string;
  recommendedTextOverlay: string;
  caption: string;
  hashtags: string[];
  genreKey: string;
  designs: AiDesignSuggestion[];
}

export interface AiLiveToShortCandidate {
  id: string;
  title: string;
  hookOverlay: string;
  startSec: number;
  endSec: number;
  filterPreset: string;
  soundId: string;
  speed: 0.5 | 1 | 1.5 | 2;
  genreKey: string;
  caption: string;
  hashtags: string[];
  viralScore: number;
  rationale: string;
}

export interface AiLiveModerationAlert {
  senderName: string;
  message: string;
  severity: 'low' | 'medium' | 'high';
  reason: string;
}

export interface AiLiveAssistantInsight {
  sceneSummary: string;
  suggestedTitles: string[];
  suggestedPinnedNotice: string;
  suggestedOverlay: string;
  audiencePrompts: string[];
  framingLightingTip: string;
  liveCaptionCue: string;
  recommendedFilter: string;
  highlightDetected: {
    detected: boolean;
    label: string;
    reason: string;
  };
  moderationAlerts: AiLiveModerationAlert[];
}

export interface AiShortEditorDraft {
  videoUrl: string;
  filterPreset: string;
  speed: 0.5 | 1 | 1.5 | 2;
  textOverlay: string;
  soundId: string;
  trimStart: number;
  trimEnd: number;
  caption: string;
  hashtagsText: string;
  genreKey: string;
  appliedDesignName?: string;
  sourceLabel?: string;
}

export interface LiveHighlightBookmark {
  id: string;
  sessionId: string;
  timestampSec: number;
  label: string;
  source: 'manual' | 'ai' | 'gift_surge';
  recordedClipUrl?: string | null;
  createdAt: number;
}

export type NepalSearchCategory = 'all' | 'news' | 'trending' | 'events';

export interface NepalSearchSource {
  title: string;
  uri: string;
}

export interface NepalSearchGroundingResult {
  query: string;
  category: NepalSearchCategory;
  answer: string;
  sources: NepalSearchSource[];
  searchQueries: string[];
  generatedAt: string;
}

export type NepalTrendingTopicFocus =
  | 'all'
  | 'news'
  | 'entertainment'
  | 'sports'
  | 'culture';

export interface NepalTrendingTopicItem {
  id: string;
  hashtag: string;
  title: string;
  category: string;
  context: string;
}

export interface NepalTrendingTopicsResult {
  focus: NepalTrendingTopicFocus;
  topics: NepalTrendingTopicItem[];
  summary: string;
  sources: NepalSearchSource[];
  searchQueries: string[];
  generatedAt: string;
}


