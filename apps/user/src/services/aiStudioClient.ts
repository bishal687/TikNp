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
  if (typeof document === 'undefined' || !videoUrl) {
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

async function postAiJson<TResponse>(endpoint: string, body: unknown): Promise<TResponse> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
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

export async function analyzeVideoWithAi(params: {
  frames: AiVideoFramePayload[];
  durationSec: number;
  sourceLabel?: string;
  existingCaption?: string;
  existingGenre?: string;
}): Promise<AiVideoAnalysisResult> {
  return postAiJson<AiVideoAnalysisResult>('/api/ai/analyze-video', {
    ...params,
    availableTracks: getTrackDescriptors(),
    availableFilters: AVAILABLE_FILTERS,
  });
}

export async function generateAiDesigns(params: {
  frames: AiVideoFramePayload[];
  goalStyleHint?: string;
  currentCaption?: string;
  genreKey?: string;
}): Promise<{ designs: AiDesignSuggestion[] }> {
  return postAiJson<{ designs: AiDesignSuggestion[] }>('/api/ai/design-suggestions', {
    ...params,
    availableTracks: getTrackDescriptors(),
    availableFilters: AVAILABLE_FILTERS,
  });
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
  return postAiJson<{ shorts: AiLiveToShortCandidate[]; summary: string }>(
    '/api/ai/live-to-short',
    {
      ...params,
      availableTracks: getTrackDescriptors(),
      availableFilters: AVAILABLE_FILTERS,
    }
  );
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
  return postAiJson<AiLiveAssistantInsight>('/api/ai/live-assistant', {
    ...params,
    availableFilters: AVAILABLE_FILTERS,
  });
}

export async function searchNepalWithGrounding(params: {
  query: string;
  category?: NepalSearchCategory;
  languageHint?: string;
}): Promise<NepalSearchGroundingResult> {
  return postAiJson<NepalSearchGroundingResult>('/api/ai/nepal-search', params);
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
  return postAiJson<NepalTrendingTopicsResult>('/api/ai/nepal-trending-topics', params ?? {});
}



