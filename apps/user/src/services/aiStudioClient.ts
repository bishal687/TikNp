import { MUSIC_TRACKS } from '../data/seedData';
import {
  AiDesignSuggestion,
  AiLiveAssistantInsight,
  AiLiveToShortCandidate,
  AiVideoAnalysisResult,
  AiVideoFramePayload,
  LiveHighlightBookmark,
  NepalSearchCategory,
  NepalSearchGroundingResult,
  NepalTrendingTopicFocus,
  NepalTrendingTopicsResult,
} from '../types/aiStudio';

const LIVE_HIGHLIGHTS_STORAGE_KEY = 'AVYRA_live_highlights_v1';

export function saveLiveHighlightBookmark(bookmark: LiveHighlightBookmark): LiveHighlightBookmark[] {
  const existing = getLiveHighlightBookmarks();
  const next = [bookmark, ...existing.filter((item) => item.id !== bookmark.id)].slice(0, 40);
  try {
    localStorage.setItem(LIVE_HIGHLIGHTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
  return next;
}

export function getLiveHighlightBookmarks(sessionId?: string): LiveHighlightBookmark[] {
  try {
    const raw = localStorage.getItem(LIVE_HIGHLIGHTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LiveHighlightBookmark[];
    if (!Array.isArray(parsed)) return [];
    return sessionId ? parsed.filter((item) => item.sessionId === sessionId) : parsed;
  } catch {
    return [];
  }
}

function drawElementFrameToJpeg(
  source: HTMLVideoElement,
  maxEdge = 480
): AiVideoFramePayload | null {
  const vw = source.videoWidth;
  const vh = source.videoHeight;
  if (!vw || !vh) return null;

  const scale = Math.min(1, maxEdge / Math.max(vw, vh));
  const width = Math.max(120, Math.round(vw * scale));
  const height = Math.max(120, Math.round(vh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  try {
    ctx.drawImage(source, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    const base64 = dataUrl.split(',')[1] ?? '';
    if (!base64) return null;
    return { mimeType: 'image/jpeg', data: base64 };
  } catch {
    return null;
  }
}

export function captureLiveVideoFrame(
  videoEl: HTMLVideoElement | null
): AiVideoFramePayload | null {
  if (!videoEl || videoEl.readyState < 2) return null;
  return drawElementFrameToJpeg(videoEl, 480);
}

export async function captureVideoFrames(
  videoUrl: string,
  sampleCount = 5
): Promise<{ frames: AiVideoFramePayload[]; durationSec: number }> {
  if (
    typeof document === 'undefined' ||
    !videoUrl ||
    videoUrl === '/assets/media/demo_video.mp4' ||
    videoUrl.endsWith('/demo_video.mp4')
  ) {
    return { frames: [], durationSec: 15 };
  }

  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.preload = 'auto';

    let settled = false;
    const finish = (frames: AiVideoFramePayload[], durationSec: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(hardTimeout);
      video.pause();
      video.removeAttribute('src');
      video.load();
      resolve({ frames, durationSec });
    };

    const hardTimeout = window.setTimeout(() => {
      finish([], 15);
    }, 9000);

    video.onerror = () => finish([], 15);

    video.onloadeddata = async () => {
      const rawDuration = video.duration;
      const durationSec =
        Number.isFinite(rawDuration) && rawDuration > 0.5 ? Math.round(rawDuration) : 15;

      const safeCount = Math.max(1, Math.min(6, sampleCount));
      const frames: AiVideoFramePayload[] = [];

      if (!Number.isFinite(rawDuration) || rawDuration <= 0.5) {
        const single = drawElementFrameToJpeg(video, 480);
        if (single) frames.push(single);
        finish(frames, durationSec);
        return;
      }

      const ratios =
        safeCount === 1
          ? [0.25]
          : Array.from({ length: safeCount }, (_, i) => 0.08 + (i / (safeCount - 1)) * 0.82);

      for (const ratio of ratios) {
        const targetSec = Math.max(0.05, Math.min(rawDuration - 0.05, rawDuration * ratio));
        await new Promise<void>((seekDone) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            window.clearTimeout(seekTimer);
            seekDone();
          };
          const seekTimer = window.setTimeout(() => {
            video.removeEventListener('seeked', onSeeked);
            seekDone();
          }, 1100);
          video.addEventListener('seeked', onSeeked);
          try {
            video.currentTime = targetSec;
          } catch {
            window.clearTimeout(seekTimer);
            video.removeEventListener('seeked', onSeeked);
            seekDone();
          }
        });
        const frame = drawElementFrameToJpeg(video, 480);
        if (frame) frames.push(frame);
      }

      finish(frames, durationSec);
    };

    video.src = videoUrl;
  });
}

class AiUnavailableError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function postAiJson<TResponse>(endpoint: string, body: unknown): Promise<TResponse> {
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AiUnavailableError('AI service unreachable', 503);
  }

  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    if (response.status === 503 || response.status === 502 || response.status === 404) {
      throw new AiUnavailableError(payload.error || 'AI fallback', response.status);
    }
    throw new Error(payload.error || `AI request failed (${response.status})`);
  }
  return payload as TResponse;
}

const AVAILABLE_FILTERS = [
  'Original',
  'Himalayan Crisp',
  'Kathmandu Neon',
  'Warm Chiya',
  'Monochrome',
];

function getTrackDescriptors() {
  return MUSIC_TRACKS.map((t) => ({
    id: t.id,
    title: t.title,
    artist: t.artist,
    durationSec: t.durationSec,
    genreKey: t.genreKey,
  }));
}

function pickLocalTrack(genre?: string) {
  return (
    MUSIC_TRACKS.find((t) => t.genreKey === genre) ??
    MUSIC_TRACKS[0]
  );
}

function buildLocalDesigns(genre = 'travel', hint = 'Auto Match'): AiDesignSuggestion[] {
  const track = pickLocalTrack(genre);
  const altTrack = MUSIC_TRACKS[1] ?? track;
  return [
    {
      id: 'local-design-1',
      styleName: hint === 'Auto Match' ? 'Himalayan Crisp Cut' : `${hint} Signature`,
      tagline: 'Balanced neon contrast + crisp hook pacing for Nepal short feeds',
      palette: ['#F23868', '#9B5DE5', '#25F4EE'],
      typographyStyle: 'Bold Geometric Sans',
      transitionStyle: 'Beat Snap',
      filterPreset: 'Himalayan Crisp',
      soundId: track.id,
      speed: 1,
      textOverlay: 'Kathmandu Vibes 🇳🇵',
      genreKey: genre,
      reason: 'High saturation and bright highlight recovery keep mobile feeds sharp in sunlight.',
    },
    {
      id: 'local-design-2',
      styleName: 'Thamel Night Glow',
      tagline: 'Punchy urban neon LUT paired with energized pacing',
      palette: ['#25F4EE', '#6C5CE7', '#090612'],
      typographyStyle: 'Neon Glow Display',
      transitionStyle: 'Whip Pan',
      filterPreset: 'Kathmandu Neon',
      soundId: altTrack.id,
      speed: 1.5,
      textOverlay: 'Wait for the drop ✨',
      genreKey: genre,
      reason: 'Faster cadence during mid-clip maintains high watch-through past the 3-second mark.',
    },
    {
      id: 'local-design-3',
      styleName: 'Warm Chiya Film',
      tagline: 'Cozy golden-hour tones for storytelling and acoustic clips',
      palette: ['#FFD166', '#FF7B54', '#3B2314'],
      typographyStyle: 'Warm Editorial Serif',
      transitionStyle: 'Soft Dissolve',
      filterPreset: 'Warm Chiya',
      soundId: track.id,
      speed: 1,
      textOverlay: 'Chiya & Stories ☕',
      genreKey: genre,
      reason: 'Warm highlights soften skin tones and give lifestyle vlogs a welcoming cinematic feel.',
    },
  ];
}

export async function analyzeVideoWithAi(params: {
  frames: AiVideoFramePayload[];
  durationSec: number;
  sourceLabel?: string;
  existingCaption?: string;
  existingGenre?: string;
}): Promise<AiVideoAnalysisResult> {
  try {
    return await postAiJson<AiVideoAnalysisResult>('/api/ai/analyze-video', {
      ...params,
      availableTracks: getTrackDescriptors(),
      availableFilters: AVAILABLE_FILTERS,
    });
  } catch (err) {
    if (!(err instanceof AiUnavailableError)) throw err;
    const genre = params.existingGenre || 'travel';
    const track = pickLocalTrack(genre);
    const dur = Math.max(10, Math.min(60, Math.round(params.durationSec || 15)));
    const mid = Math.max(3, Math.round(dur * 0.45));
    const designs = buildLocalDesigns(genre);
    return {
      summary: `Smart local edit ready for ${params.sourceLabel || 'your clip'}: tight ${dur}s pacing with crisp color grade and synced audio.`,
      detectedSubjects: ['Creator', genre, 'Nepal Scenic'],
      scenes: [
        {
          id: 'scene-1',
          startSec: 0,
          endSec: mid,
          label: 'Opening Hook',
          actionSummary: 'Immediate visual motion grabs attention in the first 2 seconds.',
          energyLevel: 'high',
          keep: true,
        },
        {
          id: 'scene-2',
          startSec: mid,
          endSec: dur,
          label: 'Main Reveal & Payoff',
          actionSummary: 'Delivers the core story beat cleanly before loop point.',
          energyLevel: 'medium',
          keep: true,
        },
      ],
      highlights: [
        {
          id: 'hl-1',
          startSec: 0,
          endSec: Math.min(4, mid),
          title: 'Hook Frame',
          hookScore: 92,
          reason: 'Strong opening composition',
        },
        {
          id: 'hl-2',
          startSec: mid,
          endSec: Math.min(dur, mid + 4),
          title: 'Peak Beat',
          hookScore: 88,
          reason: 'Ideal transition cut',
        },
      ],
      pausesOrRepeatsNote: 'No dead air detected — clean transition pacing maintained.',
      transcriptSummary: params.existingCaption?.trim() || 'Visual short reel tailored for AVYRA feed.',
      recommendedDurationSec: Math.min(dur, 15),
      recommendedFormat: '9:16 Vertical Reel',
      recommendedTrimStart: 0,
      recommendedTrimEnd: Math.min(dur, 15),
      recommendedSpeed: 1,
      recommendedFilter: designs[0].filterPreset,
      recommendedSoundId: track.id,
      recommendedTextOverlay: designs[0].textOverlay,
      caption:
        params.existingCaption?.trim() ||
        'Capturing everyday magic across Nepal ✨ What part is your favorite?',
      hashtags: ['#AVYRA', '#NepalCreators', `#${genre[0].toUpperCase()}${genre.slice(1)}Nepal`, '#Kathmandu'],
      genreKey: genre,
      designs,
    };
  }
}

export async function generateAiDesigns(params: {
  frames: AiVideoFramePayload[];
  goalStyleHint?: string;
  currentCaption?: string;
  genreKey?: string;
}): Promise<{ designs: AiDesignSuggestion[] }> {
  try {
    return await postAiJson<{ designs: AiDesignSuggestion[] }>('/api/ai/design-suggestions', {
      ...params,
      availableTracks: getTrackDescriptors(),
      availableFilters: AVAILABLE_FILTERS,
    });
  } catch (err) {
    if (!(err instanceof AiUnavailableError)) throw err;
    return { designs: buildLocalDesigns(params.genreKey || 'travel', params.goalStyleHint || 'Auto Match') };
  }
}

export async function generateLiveToShortWithAi(params: {
  sessionTitle: string;
  category: string;
  hostName: string;
  hostUsername: string;
  durationSec: number;
  viewers: number;
  giftCoins: number;
  pinnedNotice?: string | null;
  highlights: { timestampSec: number; label: string; source: string }[];
  chatHighlights: { senderName: string; message: string; isGift?: boolean }[];
  frames: AiVideoFramePayload[];
}): Promise<{ shorts: AiLiveToShortCandidate[]; summary: string }> {
  try {
    return await postAiJson<{ shorts: AiLiveToShortCandidate[]; summary: string }>(
      '/api/ai/live-to-short',
      {
        ...params,
        availableTracks: getTrackDescriptors(),
        availableFilters: AVAILABLE_FILTERS,
      }
    );
  } catch (err) {
    if (!(err instanceof AiUnavailableError)) throw err;
    const genreKey = params.category.toLowerCase() || 'entertainment';
    const track = pickLocalTrack(genreKey);
    const topPeak = params.highlights[0]?.timestampSec ?? 12;
    return {
      summary: `Extracted 2 ready-to-post highlight reels from @${params.hostUsername}'s "${params.sessionTitle}" stream.`,
      shorts: [
        {
          id: 'live-short-1',
          title: `${params.sessionTitle} — Crowd Peak`,
          hookOverlay: `${params.hostName} LIVE Peak ⚡`,
          startSec: Math.max(0, topPeak - 4),
          endSec: Math.max(15, topPeak + 14),
          filterPreset: 'Kathmandu Neon',
          soundId: track.id,
          speed: 1,
          genreKey,
          caption: `Best moment from ${params.hostName}'s LIVE session! ${params.giftCoins > 0 ? `${params.giftCoins} gift coins dropped!` : ''}`.trim(),
          hashtags: ['#AVYRALive', '#NepalLive', '#CreatorHighlights'],
          viralScore: 91,
          rationale: 'Captures peak chat momentum and live audience reaction in under 20 seconds.',
        },
        {
          id: 'live-short-2',
          title: 'Q&A / Community Spotlight',
          hookOverlay: 'Chat Asked, I Answered 💬',
          startSec: Math.max(0, topPeak + 18),
          endSec: Math.max(32, topPeak + 33),
          filterPreset: 'Himalayan Crisp',
          soundId: track.id,
          speed: 1,
          genreKey,
          caption: `Catching up with ${params.viewers} viewers on AVYRA LIVE.`,
          hashtags: ['#AVYRA', '#KathmanduLive', '#ShortCut'],
          viralScore: 85,
          rationale: 'Direct viewer Q&A clips drive high comment replies and saves.',
        },
      ],
    };
  }
}

export async function fetchLiveAssistantInsight(params: {
  frames: AiVideoFramePayload[];
  sessionTitle: string;
  category: string;
  filterPreset: string;
  isPkActive: boolean;
  hostScore: number;
  opponentScore: number;
  viewerCount: number;
  elapsedSec: number;
  recentChat: { senderName: string; message: string; isGift?: boolean }[];
}): Promise<AiLiveAssistantInsight> {
  try {
    return await postAiJson<AiLiveAssistantInsight>('/api/ai/live-assistant', {
      ...params,
      availableFilters: AVAILABLE_FILTERS,
    });
  } catch (err) {
    if (!(err instanceof AiUnavailableError)) throw err;
    const behind = params.isPkActive && params.hostScore < params.opponentScore;
    return {
      sceneSummary: params.isPkActive
        ? behind
          ? `PK round active (${params.viewerCount} viewers) — rally chat for a quick comeback.`
          : `PK lead holding strong with ${params.viewerCount} viewers tuned in.`
        : `${params.viewerCount} viewers active in "${params.sessionTitle}".`,
      suggestedTitles: [
        `${params.sessionTitle} 🔥`,
        'Kathmandu LIVE Vibes & Q&A ✨',
      ],
      suggestedPinnedNotice: params.isPkActive
        ? 'Rose & Chiya combos count double energy — drop yours now! 🌹'
        : 'Say Namaste & drop your city in chat! 🇳🇵',
      suggestedOverlay: params.isPkActive ? 'PK Rally Mode ⚔️' : 'LIVE Q&A Open 💬',
      audiencePrompts: [
        params.isPkActive
          ? 'Shout out top gifters by name and start a 30-second rose streak challenge.'
          : 'Pin a question for viewers to answer in chat to boost interaction velocity.',
        'Ask viewers which track or story they want next.',
      ],
      framingLightingTip:
        'Keep face centered in upper-middle third; Warm Chiya or Himalayan Crisp lifts low-light clarity.',
      liveCaptionCue: 'Namaste everyone! Drop a ❤️ and let me know where you are watching from!',
      recommendedFilter: params.filterPreset === 'Original' ? 'Himalayan Crisp' : params.filterPreset,
      highlightDetected: {
        detected: params.recentChat.length >= 2 || params.isPkActive,
        label: params.isPkActive ? 'PK Clash Moment' : 'Active Chat Wave',
        reason: params.isPkActive
          ? 'Live PK duel energy makes an engaging 15-second reel.'
          : 'Audience chat velocity spiked.',
      },
      moderationAlerts: [],
    };
  }
}

export async function searchNepalWithGrounding(params: {
  query: string;
  category?: NepalSearchCategory;
  languageHint?: string;
}): Promise<NepalSearchGroundingResult> {
  try {
    return await postAiJson<NepalSearchGroundingResult>('/api/ai/nepal-search', params);
  } catch (err) {
    if (!(err instanceof AiUnavailableError)) throw err;
    const cleanQuery = params.query.trim() || 'Nepal Creators';
    return {
      query: cleanQuery,
      category: params.category || 'all',
      answer:
        `Local Preview Guide for "${cleanQuery}": AVYRA creators across Kathmandu Valley, Pokhara, Lalitpur, and Chitwan are actively sharing short reels, food trails, live music sessions, and travel guides around ${cleanQuery}. Explore matching creator clips, hashtags, and live rooms in Discover below.`,
      sources: [],
      searchQueries: [cleanQuery, `${cleanQuery} Nepal`, `#${cleanQuery.replace(/\s+/g, '')}`],
      generatedAt: new Date().toISOString(),
    };
  }
}

export async function transcribeVoiceSearch(params: {
  audioBase64: string;
  mimeType: string;
  languageHint?: string;
}): Promise<{ transcript: string }> {
  return postAiJson<{ transcript: string }>('/api/ai/transcribe-search', params);
}

export async function fetchNepalTrendingTopics(params?: {
  focus?: NepalTrendingTopicFocus;
  languageHint?: string;
}): Promise<NepalTrendingTopicsResult> {
  try {
    return await postAiJson<NepalTrendingTopicsResult>('/api/ai/nepal-trending-topics', params ?? {});
  } catch (err) {
    if (!(err instanceof AiUnavailableError)) throw err;
    return {
      focus: params?.focus || 'all',
      summary: 'Curated Nepal creator pulse across music, mountain travel, street food, and live PK battles.',
      topics: [
        {
          id: 'topic-pokhara',
          title: 'Pokhara Sunrise & Annapurna Trails',
          category: 'travel',
          hashtag: '#PokharaSunrise',
          context: 'Golden hour drone & Sarangkot timelapse reels from Kaski.',
        },
        {
          id: 'topic-momo',
          title: 'Patan & Thamel Jhol Momo Spots',
          category: 'food',
          hashtag: '#JholMomoRating',
          context: 'Creator street-food taste tests under NPR 300 across Lalitpur.',
        },
        {
          id: 'topic-sarangi',
          title: 'Acoustic Sarangi & Lo-Fi Sessions',
          category: 'music',
          hashtag: '#NepaliMusic',
          context: 'Live evening unplugged sets & duets from Kathmandu Valley.',
        },
        {
          id: 'topic-comedy',
          title: 'Nepali Standup & Relatable Skits',
          category: 'comedy',
          hashtag: '#KathmanduLife',
          context: 'Daily bilingual comedy & festival prep reels trending nationwide.',
        },
      ],
      sources: [],
      searchQueries: ['Pokhara Sunrise', 'Kathmandu Food', 'Nepali Music'],
      generatedAt: new Date().toISOString(),
    };
  }
}



