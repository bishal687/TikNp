import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Columns,
  Film,
  Flame,
  Languages,
  Lightbulb,
  Loader2,
  Music,
  Palette,
  Radio,
  RefreshCw,
  Scissors,
  Sparkles,
  Subtitles,
  Upload,
  Video,
  Wand2,
} from 'lucide-react';
import { AppRoute, CreatorProfile, LiveSession, VideoPost } from '../types/AVYRA';
import {
  AiDesignSuggestion,
  AiLiveToShortCandidate,
  AiShortEditorDraft,
  AiVideoAnalysisResult,
  LiveHighlightBookmark,
} from '../types/aiStudio';
import { AiCaptionSegment, AiStyleDesignCard } from '../types/frontendGaps';
import {
  AI_TEN_STYLE_DESIGNS,
  DEFAULT_CAPTION_SEGMENTS,
} from '../data/previewFixtures';
import { DEMO_VIDEO_URL, formatCompactCount, getGenreCoverUrl, MUSIC_TRACKS } from '../data/seedData';
import { useAVYRA } from '../context/AVYRAContext';
import {
  analyzeVideoWithAi,
  captureVideoFrames,
  generateAiDesigns,
  generateLiveToShortWithAi,
  getLiveHighlightBookmarks,
} from '../services/aiStudioClient';
import { CreatorAvatar, getFilterCssClass, LivePulseBadge } from '../components/CommonComponents';
import { AVYRAButton, AVYRAPageHeader, AVYRATabs } from '../components/DesignSystem';
import { triggerHaptic } from '../services/AVYRAEffects';
import {
  formatT,
  translateFilterPreset,
  translateGenre,
  useAVYRAI18n,
} from '../i18n/translations';

const DESIGN_STYLE_FOCUS_OPTIONS = [
  'Auto Match',
  'Cinematic Neon',
  'Travel Film',
  'Music Beat',
  'Creator Vlog',
  'Gaming Highlights',
  'Fashion & Beauty',
  'Nepali Cultural',
] as const;

const AI_CONCEPT_IDEAS = [
  {
    id: 'idea-1',
    genre: 'travel',
    hook: 'â€œI woke up at 4:45 AM in Sarangkot so you donâ€™t have to â€” wait for 0:08â€¦â€',
    format: '9:16 Travel Reel',
    hashtags: ['#PokharaSunrise', '#NepalTravel', '#AVYRA'],
  },
  {
    id: 'idea-2',
    genre: 'food',
    hook: 'â€œRating 3 hidden Patan jhol momo spots under NPR 250â€¦â€',
    format: 'Fast Cut Review',
    hashtags: ['#JholMomoRating', '#PatanEats', '#MomoHunt'],
  },
  {
    id: 'idea-3',
    genre: 'music',
    hook: 'â€œPutting a Lo-Fi beat behind a classic Nepali Sarangi melody ðŸŽ»â€',
    format: 'Duet / Audio Hook',
    hashtags: ['#SarangiLoFiRemix', '#NepaliMusic', '#ThamelNights'],
  },
  {
    id: 'idea-4',
    genre: 'comedy',
    hook: 'â€œPOV: Asking your Kathmandu friend if 10 minutes means 1 hour ðŸ˜…â€',
    format: 'Reaction Skit',
    hashtags: ['#KathmanduLife', '#NepalComedy', '#Relatable'],
  },
] as const;

export type AiStudioTabKey = 'auto-edit' | 'designs' | 'captions' | 'assistant' | 'live-to-short';

export const AiStudioScreen: React.FC<{
  initialTab?: AiStudioTabKey;
  prefillSessionId?: string;
  prefillPostId?: string;
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ initialTab = 'auto-edit', prefillSessionId, prefillPostId, onBack, onNavigate }) => {
  const { state, preferences, getLiveChat, showMessage } = useAVYRA();
  const { t } = useAVYRAI18n();

  const [activeTab, setActiveTab] = useState<AiStudioTabKey>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Video source state (for Auto Edit & Design Generator)
  const selectablePosts = useMemo(() => state.posts.slice(0, 12), [state.posts]);
  const initialPost: VideoPost | undefined = useMemo(
    () =>
      (prefillPostId ? selectablePosts.find((p) => p.id === prefillPostId) : undefined) ??
      selectablePosts[0],
    [prefillPostId, selectablePosts]
  );

  const [selectedSourceId, setSelectedSourceId] = useState<string>(initialPost?.id ?? 'sample');
  const [videoUrl, setVideoUrl] = useState<string>(initialPost?.videoUri || DEMO_VIDEO_URL);
  const [sourceLabel, setSourceLabel] = useState<string>(
    initialPost?.caption || t.aiStudioSampleLabel
  );
  const [sourceGenre, setSourceGenre] = useState<string>(initialPost?.genreKey || 'travel');
  const [sourceDuration, setSourceDuration] = useState<number>(initialPost?.durationSec || 15);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Auto Edit state
  const [analyzingVideo, setAnalyzingVideo] = useState(false);
  const [autoEditError, setAutoEditError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AiVideoAnalysisResult | null>(null);
  const [keptScenesMap, setKeptScenesMap] = useState<Record<string, boolean>>({});

  // Design Generator state
  const [styleFocus, setStyleFocus] = useState<string>('Auto Match');
  const [generatingDesigns, setGeneratingDesigns] = useState(false);
  const [designError, setDesignError] = useState<string | null>(null);
  const [generatedDesigns, setGeneratedDesigns] = useState<AiDesignSuggestion[]>([]);

  // Aspect Ratio, Smart Reframe & Before/After Compare state
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '1:1' | '16:9'>('9:16');
  const [smartReframeOn, setSmartReframeOn] = useState(true);
  const [compareBeforeMode, setCompareBeforeMode] = useState(false);
  const [selectedTenStyleId, setSelectedTenStyleId] = useState<string>(AI_TEN_STYLE_DESIGNS[0].id);

  // Captions & Translate tab state
  const [captionSegments, setCaptionSegments] = useState<AiCaptionSegment[]>(DEFAULT_CAPTION_SEGMENTS);
  const [showRemixSheet, setShowRemixSheet] = useState(false);
  const [remixPartner, setRemixPartner] = useState<CreatorProfile | null>(null);
  const [captionLang, setCaptionLang] = useState<'en' | 'ne' | 'roman'>('en');
  const [captionPos, setCaptionPos] = useState<'top' | 'middle' | 'bottom'>('bottom');
  const [captionStyle, setCaptionStyle] = useState<'pill' | 'outline' | 'clean'>('pill');
  const [activeCaptionIdx, setActiveCaptionIdx] = useState(0);

  // Creator Assistant tab state
  const [assistantGenre, setAssistantGenre] = useState<string>('all');
  const [ideaShuffleOffset, setIdeaShuffleOffset] = useState(0);

  // LIVE-to-Short state
  const liveCandidates = useMemo(
    () => state.liveSessions.filter((s) => !s.isScheduled || s.id === prefillSessionId),
    [state.liveSessions, prefillSessionId]
  );
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    prefillSessionId || liveCandidates[0]?.id || state.liveSessions[0]?.id || ''
  );

  useEffect(() => {
    if (prefillSessionId) {
      setSelectedSessionId(prefillSessionId);
    }
  }, [prefillSessionId]);

  const selectedLiveSession: LiveSession | undefined = useMemo(
    () =>
      state.liveSessions.find((s) => s.id === selectedSessionId) ??
      liveCandidates[0] ??
      state.liveSessions[0],
    [state.liveSessions, selectedSessionId, liveCandidates]
  );

  const sessionHighlights: LiveHighlightBookmark[] = useMemo(
    () => (selectedLiveSession ? getLiveHighlightBookmarks(selectedLiveSession.id) : []),
    [selectedLiveSession]
  );

  const recordedClipUrl = useMemo(
    () => sessionHighlights.find((h) => Boolean(h.recordedClipUrl))?.recordedClipUrl ?? null,
    [sessionHighlights]
  );

  const [generatingLiveShorts, setGeneratingLiveShorts] = useState(false);
  const [liveShortError, setLiveShortError] = useState<string | null>(null);
  const [liveShortSummary, setLiveShortSummary] = useState<string>('');
  const [liveShortResults, setLiveShortResults] = useState<AiLiveToShortCandidate[]>([]);

  const handleSelectPostSource = (post: VideoPost) => {
    triggerHaptic('tap', preferences.hapticsEnabled);
    setSelectedSourceId(post.id);
    setVideoUrl(post.videoUri || DEMO_VIDEO_URL);
    setSourceLabel(post.caption || `@${post.creatorUsername}`);
    setSourceGenre(post.genreKey || 'lifestyle');
    setSourceDuration(post.durationSec || 15);
    setAnalysisResult(null);
    setAutoEditError(null);
  };

  const handleSelectSampleSource = () => {
    triggerHaptic('tap', preferences.hapticsEnabled);
    setSelectedSourceId('sample');
    setVideoUrl(DEMO_VIDEO_URL);
    setSourceLabel(t.aiStudioSampleLabel);
    setSourceGenre('travel');
    setSourceDuration(15);
    setAnalysisResult(null);
    setAutoEditError(null);
  };

  const handleLocalUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    setSelectedSourceId('local');
    setVideoUrl(objUrl);
    setSourceLabel(file.name);
    setSourceGenre('lifestyle');
    setSourceDuration(20);
    setAnalysisResult(null);
    setAutoEditError(null);
    showMessage(formatT(t.createFileLoaded, { name: file.name }));
    e.target.value = '';
  };

  const runVideoAutoEdit = async () => {
    if (analyzingVideo) return;
    triggerHaptic('button3d', preferences.hapticsEnabled);
    setAnalyzingVideo(true);
    setAutoEditError(null);
    try {
      const { frames, durationSec } = await captureVideoFrames(videoUrl || DEMO_VIDEO_URL, 5);
      const res = await analyzeVideoWithAi({
        frames,
        durationSec: Math.max(sourceDuration, durationSec),
        sourceLabel,
        existingCaption: selectedSourceId === 'sample' || selectedSourceId === 'local' ? '' : sourceLabel,
        existingGenre: sourceGenre,
      });
      if (!mountedRef.current) return;

      setAnalysisResult(res);
      const initialKept: Record<string, boolean> = {};
      for (const sc of res.scenes) {
        initialKept[sc.id] = sc.keep;
      }
      setKeptScenesMap(initialKept);
      if (res.designs.length > 0) {
        setGeneratedDesigns(res.designs);
      }
      showMessage(t.aiAutoEditReadyToast);
    } catch (err) {
      if (!mountedRef.current) return;
      setAutoEditError(err instanceof Error ? err.message : t.aiStudioGenericError);
    } finally {
      if (mountedRef.current) setAnalyzingVideo(false);
    }
  };

  const runDesignGenerator = async () => {
    if (generatingDesigns) return;
    triggerHaptic('button3d', preferences.hapticsEnabled);
    setGeneratingDesigns(true);
    setDesignError(null);
    try {
      const { frames } = await captureVideoFrames(videoUrl || DEMO_VIDEO_URL, 4);
      const res = await generateAiDesigns({
        frames,
        goalStyleHint: styleFocus === 'Auto Match' ? undefined : styleFocus,
        currentCaption: sourceLabel,
        genreKey: sourceGenre,
      });
      if (!mountedRef.current) return;
      setGeneratedDesigns(res.designs);
    } catch (err) {
      if (!mountedRef.current) return;
      setDesignError(err instanceof Error ? err.message : t.aiStudioGenericError);
    } finally {
      if (mountedRef.current) setGeneratingDesigns(false);
    }
  };

  const runLiveToShort = async () => {
    if (!selectedLiveSession || generatingLiveShorts) return;
    triggerHaptic('button3d', preferences.hapticsEnabled);
    setGeneratingLiveShorts(true);
    setLiveShortError(null);

    try {
      const clipToSample = recordedClipUrl || DEMO_VIDEO_URL;
      const { frames, durationSec } = await captureVideoFrames(clipToSample, 4);
      const chatItems = getLiveChat(selectedLiveSession.id).slice(-10);

      const res = await generateLiveToShortWithAi({
        sessionTitle: selectedLiveSession.title,
        category: selectedLiveSession.category,
        hostName: selectedLiveSession.hostName,
        hostUsername: selectedLiveSession.hostUsername,
        durationSec: Math.max(20, durationSec),
        viewers: selectedLiveSession.viewerCount,
        giftCoins: selectedLiveSession.giftGoalCurrent,
        pinnedNotice: selectedLiveSession.pinnedNotice,
        highlights: sessionHighlights.map((h) => ({
          timestampSec: h.timestampSec,
          label: h.label,
          source: h.source,
        })),
        chatHighlights: chatItems.map((c) => ({
          senderName: c.senderName,
          message: c.message,
          isGift: c.isGift,
        })),
        frames,
      });

      if (!mountedRef.current) return;
      setLiveShortSummary(res.summary);
      setLiveShortResults(res.shorts);
    } catch (err) {
      if (!mountedRef.current) return;
      setLiveShortError(err instanceof Error ? err.message : t.aiStudioGenericError);
    } finally {
      if (mountedRef.current) setGeneratingLiveShorts(false);
    }
  };

  const openDraftInEditor = (draft: AiShortEditorDraft) => {
    triggerHaptic('button3d', preferences.hapticsEnabled);
    onNavigate({ name: 'Create', aiDraft: draft });
  };

  const handleOpenAutoEditTimeline = () => {
    if (!analysisResult) return;
    const activeScenes = analysisResult.scenes.filter((s) => keptScenesMap[s.id] ?? s.keep);
    const computedStart =
      activeScenes.length > 0
        ? Math.min(...activeScenes.map((s) => s.startSec))
        : analysisResult.recommendedTrimStart;
    const computedEnd =
      activeScenes.length > 0
        ? Math.max(...activeScenes.map((s) => s.endSec))
        : analysisResult.recommendedTrimEnd;

    openDraftInEditor({
      videoUrl: videoUrl || DEMO_VIDEO_URL,
      filterPreset: analysisResult.recommendedFilter,
      speed: analysisResult.recommendedSpeed,
      textOverlay: analysisResult.recommendedTextOverlay,
      soundId: analysisResult.recommendedSoundId,
      trimStart: computedStart,
      trimEnd: Math.max(computedStart + 4, computedEnd),
      caption: analysisResult.caption,
      hashtagsText: analysisResult.hashtags.join(' '),
      genreKey: analysisResult.genreKey,
      appliedDesignName: t.aiStudioTabAutoEdit,
      sourceLabel,
    });
  };

  const handleOpenDesignDraft = (design: AiDesignSuggestion) => {
    openDraftInEditor({
      videoUrl: videoUrl || DEMO_VIDEO_URL,
      filterPreset: design.filterPreset,
      speed: design.speed,
      textOverlay: design.textOverlay,
      soundId: design.soundId,
      trimStart: analysisResult?.recommendedTrimStart ?? 0,
      trimEnd: analysisResult?.recommendedTrimEnd ?? Math.min(30, Math.max(12, sourceDuration)),
      caption: analysisResult?.caption || `${design.styleName} â€” ${sourceLabel}`,
      hashtagsText: analysisResult?.hashtags.join(' ') || `#AVYRA #${design.genreKey}`,
      genreKey: design.genreKey,
      appliedDesignName: design.styleName,
      sourceLabel,
    });
  };

  const handleOpenLiveShortDraft = (short: AiLiveToShortCandidate) => {
    openDraftInEditor({
      videoUrl: recordedClipUrl || DEMO_VIDEO_URL,
      filterPreset: short.filterPreset,
      speed: short.speed,
      textOverlay: short.hookOverlay,
      soundId: short.soundId,
      trimStart: short.startSec,
      trimEnd: Math.max(short.startSec + 4, short.endSec),
      caption: short.caption,
      hashtagsText: short.hashtags.join(' '),
      genreKey: short.genreKey,
      appliedDesignName: short.title,
      sourceLabel: selectedLiveSession?.title,
    });
  };

  const getTrackTitle = (soundId: string) =>
    MUSIC_TRACKS.find((tr) => tr.id === soundId)?.title ?? MUSIC_TRACKS[0].title;

  const activeTenStyle: AiStyleDesignCard =
    AI_TEN_STYLE_DESIGNS.find((d) => d.id === selectedTenStyleId) ?? AI_TEN_STYLE_DESIGNS[0];

  const handleOpenTenStyleDraft = (card: AiStyleDesignCard) => {
    const matchedSoundId = MUSIC_TRACKS.find((tr) => tr.id === card.soundId)?.id ?? MUSIC_TRACKS[0].id;
    openDraftInEditor({
      videoUrl: videoUrl || DEMO_VIDEO_URL,
      filterPreset: card.filterPreset,
      speed: card.speed,
      textOverlay: card.sampleOverlay,
      soundId: matchedSoundId,
      trimStart: analysisResult?.recommendedTrimStart ?? 0,
      trimEnd: analysisResult?.recommendedTrimEnd ?? Math.min(30, Math.max(12, sourceDuration)),
      caption: `${card.name} â€” ${sourceLabel}`,
      hashtagsText: `#AVYRA #${card.genreKey} #${card.name.replace(/\s+/g, '')}`,
      genreKey: card.genreKey,
      appliedDesignName: card.name,
      sourceLabel,
    });
  };

  const handleUpdateCaptionSegment = (
    id: string,
    field: 'textEn' | 'textNe' | 'textRoman' | 'startSec' | 'endSec',
    value: string | number
  ) => {
    setCaptionSegments((prev) =>
      prev.map((seg) => (seg.id === id ? { ...seg, [field]: value } : seg))
    );
  };

  const activeCaptionText = useMemo(() => {
    const seg = captionSegments[activeCaptionIdx] ?? captionSegments[0];
    if (!seg) return '';
    if (captionLang === 'ne') return seg.textNe;
    if (captionLang === 'roman') return seg.textRoman;
    return seg.textEn;
  }, [captionSegments, activeCaptionIdx, captionLang]);

  const filteredIdeas = useMemo(() => {
    const list =
      assistantGenre === 'all'
        ? [...AI_CONCEPT_IDEAS]
        : AI_CONCEPT_IDEAS.filter((item) => item.genre === assistantGenre);
    if (list.length <= 1 || ideaShuffleOffset === 0) return list;
    const shift = ideaShuffleOffset % list.length;
    return [...list.slice(shift), ...list.slice(0, shift)];
  }, [assistantGenre, ideaShuffleOffset]);

  return (
    <div className="AVYRA-page-container space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        onChange={handleLocalUpload}
        className="hidden"
      />

      {/* Studio Header */}
      <AVYRAPageHeader
        onBack={onBack}
        title={t.aiStudioTitle}
        subtitle={t.aiStudioSubtitle}
        actions={
          <AVYRAButton
            size="sm"
            variant="secondary"
            onClick={() => onNavigate({ name: 'Create' })}
          >
            <Video size={14} className="text-[#F23868]" />
            <span>{t.aiStudioOpenCreatorBtn}</span>
          </AVYRAButton>
        }
      />

      {/* Primary Feature Tabs (5-tab scrollable row) */}
      <AVYRATabs
        activeId={activeTab}
        onChange={(nextId) => {
          triggerHaptic('tap', preferences.hapticsEnabled);
          setActiveTab(nextId);
        }}
        tabs={[
          { id: 'auto-edit', label: t.aiStudioTabAutoEdit, icon: <Wand2 size={14} /> },
          { id: 'designs', label: t.aiStudioTabDesigns, icon: <Palette size={14} /> },
          { id: 'captions', label: t.aiTabCaptions, icon: <Subtitles size={14} /> },
          { id: 'assistant', label: t.aiTabAssistant, icon: <Lightbulb size={14} /> },
          { id: 'live-to-short', label: t.aiStudioTabLiveToShort, icon: <Radio size={14} /> },
        ]}
      />

      {/* Transparent Gemini Live API vs Preview Pending Capability Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div className="p-3 rounded-2xl lg-crystal border border-[#22C55E]/35 space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-bold text-[var(--text-primary)] truncate">Video &amp; LIVE AI</span>
            <span className="text-[10px] font-extrabold text-[#22C55E] shrink-0">Live Gemini API</span>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Scene analysis, AI designs, &amp; LIVE-to-Short use real `/api/ai/*` endpoints.
          </p>
        </div>

        <div className="p-3 rounded-2xl lg-frosted space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-bold text-[var(--text-primary)] truncate">Audio Cleanup</span>
            <span className="text-[10px] font-extrabold text-[#F59E0B] shrink-0">Preview Â· Pending</span>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Noise removal &amp; loudness normalization await server DSP pipeline.
          </p>
        </div>

        <div className="p-3 rounded-2xl lg-frosted space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-bold text-[var(--text-primary)] truncate">Thumbnail Export</span>
            <span className="text-[10px] font-extrabold text-[#F59E0B] shrink-0">Preview Â· Pending</span>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Frame comparison is live; cloud PNG cover rendering is endpoint-pending.
          </p>
        </div>

        <div className="p-3 rounded-2xl lg-frosted space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-bold text-[var(--text-primary)] truncate">Cloud Projects</span>
            <span className="text-[10px] font-extrabold text-[#F59E0B] shrink-0">Local Draft Only</span>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Drafts hand off directly to Create Editor; remote project sync is pending.
          </p>
        </div>
      </div>

      {/* Shared Video Source Picker for Auto Edit, Design Generator & Captions */}
      {(activeTab === 'auto-edit' || activeTab === 'designs' || activeTab === 'captions') && (
        <div className="rounded-3xl lg-primary p-4 sm:p-5 space-y-4 card-3d">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                <Film size={15} className="text-[#25F4EE]" />
                {t.aiStudioPickSourceTitle}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {t.aiStudioPickSourceSub}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectSampleSource}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                  selectedSourceId === 'sample'
                    ? 'border-[#25F4EE] bg-[#25F4EE]/15 text-[#25F4EE]'
                    : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)]'
                }`}
              >
                {t.createSampleBtn}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)] hover:border-[#F23868] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload size={13} />
                <span>{t.aiStudioUploadVideoBtn}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4 items-center">
            <div className="space-y-2">
              <div
                className={`relative w-full mx-auto rounded-2xl overflow-hidden bg-black border border-[var(--border-color)] transition-all ${
                  aspectRatio === '9:16'
                    ? 'aspect-[9/16] max-h-[260px] max-w-[160px]'
                    : aspectRatio === '1:1'
                      ? 'aspect-square max-h-[210px] max-w-[210px]'
                      : 'aspect-video max-h-[160px] max-w-[220px]'
                }`}
              >
                <video
                  key={videoUrl}
                  src={videoUrl}
                  poster={getGenreCoverUrl(sourceGenre)}
                  muted
                  playsInline
                  controls
                  className={`w-full h-full object-cover ${
                    compareBeforeMode
                      ? ''
                      : activeTab === 'designs'
                        ? getFilterCssClass(activeTenStyle.filterPreset)
                        : analysisResult
                          ? getFilterCssClass(analysisResult.recommendedFilter)
                          : ''
                  }`}
                />
                {smartReframeOn && !compareBeforeMode && (
                  <div className="pointer-events-none absolute inset-3 border border-dashed border-[#25F4EE]/65 rounded-xl flex items-start justify-end p-1">
                    <span className="px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-bold text-[#25F4EE]">
                      {t.aiReframePreview}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setCompareBeforeMode((v) => !v)}
                  className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/75 border border-white/20 text-[10px] font-bold text-white cursor-pointer flex items-center gap-1"
                >
                  <Columns size={10} className="text-[#FFD166]" />
                  <span>{compareBeforeMode ? 'Original' : 'AI Edit'}</span>
                </button>
                {activeTab === 'captions' && activeCaptionText && (
                  <div
                    className={`pointer-events-none absolute inset-x-2 flex justify-center ${
                      captionPos === 'top'
                        ? 'top-9'
                        : captionPos === 'middle'
                          ? 'top-1/2 -translate-y-1/2'
                          : 'bottom-10'
                    }`}
                  >
                    <span
                      className={`px-2.5 py-1 text-[10px] font-bold text-center leading-snug ${
                        captionStyle === 'pill'
                          ? 'rounded-full bg-[#F23868] text-white shadow'
                          : captionStyle === 'outline'
                            ? 'rounded-lg bg-black/75 border border-[#25F4EE] text-[#25F4EE]'
                            : 'rounded-md bg-black/60 text-white'
                      }`}
                    >
                      {activeCaptionText}
                    </span>
                  </div>
                )}
              </div>

              {/* Aspect Ratio & Smart Reframe Controls */}
              <div className="flex items-center justify-center gap-1 flex-wrap">
                {(['9:16', '1:1', '16:9'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAspectRatio(ratio)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-mono-num font-bold cursor-pointer border ${
                      aspectRatio === ratio
                        ? 'border-[#25F4EE] bg-[#25F4EE]/15 text-[#25F4EE]'
                        : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSmartReframeOn((v) => !v)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer border ${
                    smartReframeOn
                      ? 'border-[#F23868] bg-[#F23868]/15 text-[#F23868]'
                      : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)]'
                  }`}
                >
                  {t.aiReframePreview}
                </button>
              </div>
            </div>

            <div className="space-y-3 min-w-0">
              <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#25F4EE]">
                    {translateGenre(sourceGenre, t)} Â· {sourceDuration}s
                  </div>
                  <div className="text-sm font-bold text-[var(--text-primary)] truncate mt-0.5">
                    {sourceLabel}
                  </div>
                </div>
                {activeTab === 'auto-edit' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowRemixSheet(true)}
                      className="min-h-[42px] px-4 py-2 rounded-full bg-white/10 border border-[#F23868]/50 text-[#FF7AA8] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw size={14} />
                      <span>Remix</span>
                    </button>
                    <button
                      type="button"
                      disabled={analyzingVideo}
                      onClick={runVideoAutoEdit}
                      className="min-h-[42px] px-4 py-2 rounded-full bg-gradient-to-r from-[#25F4EE] to-[#9B5DE5] text-[#090612] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 btn-3d cursor-pointer disabled:opacity-60"
                    >
                      {analyzingVideo ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Wand2 size={14} />
                      )}
                      <span>
                        {analyzingVideo ? t.aiAnalyzingVideoBtn : t.aiStudioRunAutoEditBtn}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {selectablePosts.map((post) => {
                  const selected = selectedSourceId === post.id;
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => handleSelectPostSource(post)}
                      className={`shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#F23868] bg-[#F23868]/15 text-[var(--text-primary)]'
                          : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <img
                        src={getGenreCoverUrl(post.genreKey)}
                        alt={post.caption}
                        referrerPolicy="no-referrer"
                        className="w-8 h-10 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 max-w-[130px]">
                        <div className="text-xs font-bold truncate">{post.caption}</div>
                        <div className="text-[10px] opacity-75 font-mono-num">
                          @{post.creatorUsername} Â· {post.durationSec}s
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: AI AUTO EDIT */}
      {activeTab === 'auto-edit' && (
        <div className="space-y-4">
          {autoEditError && (
            <div className="p-4 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#FF9AA2] flex items-center justify-between gap-3">
              <span>{autoEditError}</span>
              <button
                type="button"
                onClick={runVideoAutoEdit}
                className="min-h-[36px] px-4 py-1.5 rounded-full bg-white/15 text-white font-bold cursor-pointer shrink-0"
              >
                {t.aiRetryBtn}
              </button>
            </div>
          )}

          {analysisResult ? (
            <div className="rounded-3xl lg-crystal border border-[#25F4EE]/35 p-5 space-y-5 card-3d">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#25F4EE]/15 text-[#25F4EE] text-[10px] font-extrabold uppercase tracking-wider">
                    <Sparkles size={11} /> {analysisResult.recommendedFormat}
                  </span>
                  <h3 className="font-display text-base font-extrabold text-[var(--text-primary)] mt-1.5">
                    {t.aiDetectedContentLabel}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleOpenAutoEditTimeline}
                  className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-xs font-extrabold btn-3d cursor-pointer"
                >
                  {t.aiStudioOpenTimelineBtn} â†’
                </button>
              </div>

              <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                {analysisResult.summary}
              </p>

              {analysisResult.detectedSubjects.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {analysisResult.detectedSubjects.map((subj) => (
                    <span
                      key={subj}
                      className="px-2.5 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)] text-[11px] font-semibold text-[var(--text-secondary)]"
                    >
                      {subj}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-1">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#FFD166]">
                    {t.aiTranscriptLabel}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {analysisResult.transcriptSummary}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-1">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#25F4EE]">
                    {t.aiCutNoteLabel}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {analysisResult.pausesOrRepeatsNote}
                  </p>
                </div>
              </div>

              {/* Editable Scene Timeline */}
              {analysisResult.scenes.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
                      <Scissors size={14} className="text-[#F23868]" />
                      {t.aiEditableScenesLabel}
                    </span>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {t.aiTapSceneHint}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {analysisResult.scenes.map((sc) => {
                      const kept = keptScenesMap[sc.id] ?? sc.keep;
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() =>
                            setKeptScenesMap((prev) => ({ ...prev, [sc.id]: !kept }))
                          }
                          className={`p-3 rounded-2xl border text-left space-y-1 transition-all cursor-pointer ${
                            kept
                              ? 'border-[#25F4EE]/55 bg-[#25F4EE]/10'
                              : 'border-[var(--border-color)] bg-[var(--bg-primary)] opacity-55'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-num text-[11px] font-extrabold text-[#FFD166]">
                              {sc.startSec}s â€“ {sc.endSec}s
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                kept
                                  ? 'bg-[#22C55E]/20 text-[#22C55E]'
                                  : 'bg-white/10 text-[var(--text-secondary)]'
                              }`}
                            >
                              {kept ? t.aiStudioKeepCut : t.aiStudioSkipCut}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                            {sc.label}
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                            {sc.actionSummary}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Recommended Timeline Decision Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
                  <div className="text-[10px] text-[var(--text-secondary)]">{t.createTrimLabel}</div>
                  <div className="font-mono-num text-xs font-extrabold text-[var(--text-primary)] mt-0.5">
                    {analysisResult.recommendedTrimStart}s â†’ {analysisResult.recommendedTrimEnd}s
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
                  <div className="text-[10px] text-[var(--text-secondary)]">{t.createFilterLabel}</div>
                  <div className="text-xs font-extrabold text-[#25F4EE] mt-0.5 truncate">
                    {translateFilterPreset(analysisResult.recommendedFilter, t)}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
                  <div className="text-[10px] text-[var(--text-secondary)]">{t.createSpeedLabel}</div>
                  <div className="font-mono-num text-xs font-extrabold text-[var(--text-primary)] mt-0.5">
                    {analysisResult.recommendedSpeed}x
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
                  <div className="text-[10px] text-[var(--text-secondary)]">{t.createSoundLabel}</div>
                  <div className="text-xs font-extrabold text-[#FFD166] mt-0.5 truncate">
                    {getTrackTitle(analysisResult.recommendedSoundId)}
                  </div>
                </div>
              </div>
              {/* Inline Subtitle Block Preview Strip */}
              <div className="p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#B388FF]">
                    {t.aiCaptionsTitle}
                  </div>
                  <p className="text-xs text-[var(--text-primary)] mt-0.5 truncate">
                    â€œ{analysisResult.recommendedTextOverlay || captionSegments[0]?.textEn}â€
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('captions')}
                  className="min-h-[34px] px-3 py-1 rounded-full bg-[#B388FF]/15 border border-[#B388FF]/40 text-[11px] font-bold text-[#B388FF] cursor-pointer"
                >
                  {t.aiTabCaptions} â†’
                </button>
              </div>
            </div>
          ) : (
            !analyzingVideo && (
              <div className="rounded-3xl lg-frosted p-8 text-center space-y-3">
                <Wand2 size={28} className="mx-auto text-[#25F4EE]" />
                <h3 className="font-display text-base font-extrabold text-[var(--text-primary)]">
                  {t.aiStudioAutoEmptyTitle}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
                  {t.aiStudioAutoEmptySub}
                </p>
              </div>
            )
          )}
        </div>
      )}

      {/* TAB 2: AI DESIGN GENERATOR */}
      {activeTab === 'designs' && (
        <div className="space-y-4">
          <div className="rounded-3xl lg-primary p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-extrabold text-[var(--text-primary)]">
                  {t.aiDesignSuggestionsLabel}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {t.aiStudioDesignSub}
                </p>
              </div>
              <button
                type="button"
                disabled={generatingDesigns}
                onClick={runDesignGenerator}
                className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-xs font-extrabold inline-flex items-center gap-1.5 btn-3d cursor-pointer disabled:opacity-60"
              >
                {generatingDesigns ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Palette size={14} />
                )}
                <span>
                  {generatingDesigns ? t.aiAnalyzingVideoBtn : t.aiStudioGenDesignsBtn}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {DESIGN_STYLE_FOCUS_OPTIONS.map((focus) => (
                <button
                  key={focus}
                  type="button"
                  onClick={() => setStyleFocus(focus)}
                  className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    styleFocus === focus
                      ? 'bg-[#25F4EE] text-[#090612]'
                      : 'bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {focus}
                </button>
              ))}
            </div>

            {designError && (
              <div className="p-3.5 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#FF9AA2] flex items-center justify-between gap-2">
                <span>{designError}</span>
                <button
                  type="button"
                  onClick={runDesignGenerator}
                  className="px-3 py-1 rounded-full bg-white/15 text-white font-bold cursor-pointer shrink-0"
                >
                  {t.aiRetryBtn}
                </button>
              </div>
            )}

            {generatedDesigns.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {generatedDesigns.map((design) => (
                  <div
                    key={design.id}
                    className="rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] p-4 flex flex-col justify-between gap-3 card-3d"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-extrabold text-[var(--text-primary)] truncate">
                          {design.styleName}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {design.palette.map((hex, i) => (
                            <span
                              key={i}
                              className="w-3.5 h-3.5 rounded-full border border-white/25"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-xs font-semibold text-[#25F4EE]">{design.tagline}</p>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {design.reason}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-bold">
                        <span className="px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-primary)]">
                          âœ¨ {translateFilterPreset(design.filterPreset, t)}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[#FFD166] font-mono-num">
                          {design.speed}x
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-secondary)]">
                          {design.typographyStyle}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-secondary)]">
                          {design.transitionStyle}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Music size={12} className="text-[#25F4EE] shrink-0" />
                        <span className="truncate">{getTrackTitle(design.soundId)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenDesignDraft(design)}
                      className="w-full min-h-[40px] py-2 rounded-full bg-gradient-to-r from-[#25F4EE] to-[#9B5DE5] text-[#090612] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Check size={14} />
                      <span>{t.aiStudioApplyDesignEditBtn}</span>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              !generatingDesigns && (
                <div className="py-4 text-center text-xs text-[var(--text-secondary)]">
                  {t.aiStudioDesignEmptyHint}
                </div>
              )
            )}
          </div>

          {/* 10-Style AI Design Comparison Gallery */}
          <div className="rounded-3xl lg-primary p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                  <Sparkles size={15} className="text-[#FFD166]" />
                  {t.aiTenStylesTitle}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {activeTenStyle.name}: {activeTenStyle.tagline}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompareBeforeMode((v) => !v)}
                className="min-h-[36px] px-3 py-1.5 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Columns size={13} className="text-[#25F4EE]" />
                <span>{compareBeforeMode ? 'Showing Original' : 'Showing AI Style'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {AI_TEN_STYLE_DESIGNS.map((card) => {
                const selected = selectedTenStyleId === card.id;
                return (
                  <div
                    key={card.id}
                    onClick={() => {
                      setSelectedTenStyleId(card.id);
                      setCompareBeforeMode(false);
                    }}
                    className={`rounded-2xl border p-3 flex flex-col justify-between gap-2.5 cursor-pointer transition-all ${
                      selected
                        ? 'border-[#F23868] bg-[#F23868]/10 shadow-md'
                        : 'border-[var(--border-color)] bg-[var(--bg-primary)] hover:border-[#25F4EE]/50'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="relative h-24 rounded-xl overflow-hidden bg-black">
                        <img
                          src={getGenreCoverUrl(card.genreKey)}
                          alt={card.name}
                          referrerPolicy="no-referrer"
                          className={`w-full h-full object-cover ${
                            compareBeforeMode ? '' : getFilterCssClass(card.filterPreset)
                          }`}
                        />
                        <div className="absolute inset-x-1.5 bottom-1.5 px-2 py-0.5 rounded bg-black/75 text-[9px] font-extrabold text-white truncate">
                          {card.sampleOverlay}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-xs font-extrabold text-[var(--text-primary)] truncate">
                          {card.name}
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {card.palette.map((hex, i) => (
                            <span
                              key={i}
                              className="w-2.5 h-2.5 rounded-full border border-white/25"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                        {card.tagline}
                      </p>
                      <div className="text-[10px] font-semibold text-[#25F4EE] truncate">
                        {card.transitionStyle} Â· {card.speed}x
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenTenStyleDraft(card);
                      }}
                      className="w-full min-h-[34px] rounded-xl bg-[var(--bg-secondary)] hover:bg-[#F23868] hover:text-white border border-[var(--border-color)] text-[11px] font-bold text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      {t.aiStudioApplyDesignEditBtn}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CAPTIONS & TRANSLATE */}
      {activeTab === 'captions' && (
        <div className="space-y-4">
          <div className="rounded-3xl lg-primary p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                  <Languages size={15} className="text-[#25F4EE]" />
                  {t.aiCaptionsTitle}
                </h3>
                <p className="text-[11px] text-[#F59E0B] font-semibold mt-0.5">
                  Interactive Bilingual Caption Editor Â· Batch Auto-Translation Endpoint Pending
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'en', label: t.aiCaptionsLangEn },
                    { id: 'ne', label: t.aiCaptionsLangNe },
                    { id: 'roman', label: t.aiCaptionsLangRoman },
                  ] as const
                ).map((langOpt) => (
                  <button
                    key={langOpt.id}
                    type="button"
                    onClick={() => setCaptionLang(langOpt.id)}
                    className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-bold cursor-pointer border ${
                      captionLang === langOpt.id
                        ? 'border-[#25F4EE] bg-[#25F4EE]/15 text-[#25F4EE]'
                        : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {langOpt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-2">
                <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                  {t.aiCaptionsPosLabel}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['top', 'middle', 'bottom'] as const).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setCaptionPos(pos)}
                      className={`min-h-[34px] rounded-xl text-xs font-bold capitalize cursor-pointer border ${
                        captionPos === pos
                          ? 'border-[#F23868] bg-[#F23868]/15 text-[#F23868]'
                          : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-2">
                <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                  {t.aiCaptionsStyleLabel}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'pill', label: 'Neon Pill' },
                      { id: 'outline', label: 'Cyan Box' },
                      { id: 'clean', label: 'Clean' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setCaptionStyle(st.id)}
                      className={`min-h-[34px] rounded-xl text-xs font-bold cursor-pointer border ${
                        captionStyle === st.id
                          ? 'border-[#25F4EE] bg-[#25F4EE]/15 text-[#25F4EE]'
                          : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Editable Timeline Rows */}
            <div className="space-y-2.5">
              {captionSegments.map((seg, idx) => {
                const isSelected = activeCaptionIdx === idx;
                const field =
                  captionLang === 'ne'
                    ? 'textNe'
                    : captionLang === 'roman'
                      ? 'textRoman'
                      : 'textEn';
                const val =
                  captionLang === 'ne'
                    ? seg.textNe
                    : captionLang === 'roman'
                      ? seg.textRoman
                      : seg.textEn;
                return (
                  <div
                    key={seg.id}
                    onClick={() => setActiveCaptionIdx(idx)}
                    className={`p-3 rounded-2xl border space-y-2 transition-colors ${
                      isSelected
                        ? 'border-[#25F4EE] bg-[#25F4EE]/5'
                        : 'border-[var(--border-color)] bg-[var(--bg-primary)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 font-mono-num font-bold text-[#FFD166]">
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={seg.startSec}
                          onChange={(e) =>
                            handleUpdateCaptionSegment(seg.id, 'startSec', Number(e.target.value))
                          }
                          className="w-12 px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)] text-center text-[var(--text-primary)]"
                        />
                        <span>s â†’</span>
                        <input
                          type="number"
                          min={1}
                          max={60}
                          value={seg.endSec}
                          onChange={(e) =>
                            handleUpdateCaptionSegment(seg.id, 'endSec', Number(e.target.value))
                          }
                          className="w-12 px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)] text-center text-[var(--text-primary)]"
                        />
                        <span>s</span>
                      </div>
                      <span className="text-[10px] text-[var(--text-secondary)]">
                        #{idx + 1}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={val}
                      onChange={(e) => handleUpdateCaptionSegment(seg.id, field, e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#25F4EE]"
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  openDraftInEditor({
                    videoUrl: videoUrl || DEMO_VIDEO_URL,
                    filterPreset: analysisResult?.recommendedFilter ?? 'Original',
                    speed: 1,
                    textOverlay: activeCaptionText,
                    soundId: MUSIC_TRACKS[0].id,
                    trimStart: 0,
                    trimEnd: Math.min(30, Math.max(15, sourceDuration)),
                    caption: sourceLabel,
                    hashtagsText: '#AVYRA #BilingualCaptions #Nepal',
                    genreKey: sourceGenre,
                    appliedDesignName: t.aiTabCaptions,
                    sourceLabel,
                  })
                }
                className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#25F4EE] to-[#9B5DE5] text-[#090612] text-xs font-extrabold cursor-pointer"
              >
                {t.aiStudioOpenTimelineBtn} â†’
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CREATOR ASSISTANT */}
      {activeTab === 'assistant' && (
        <div className="space-y-4">
          {/* Hook & Concept Generator */}
          <div className="rounded-3xl lg-primary p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                  <Lightbulb size={15} className="text-[#FFD166]" />
                  {t.aiAssistantIdeasTitle}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {t.aiAssistantInsightsTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIdeaShuffleOffset((n) => n + 1)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw size={13} />
                <span>{t.aiGenerateIdeasBtn}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {(['all', 'travel', 'food', 'music', 'comedy'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setAssistantGenre(g)}
                  className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-bold capitalize cursor-pointer border shrink-0 ${
                    assistantGenre === g
                      ? 'border-[#25F4EE] bg-[#25F4EE]/15 text-[#25F4EE]'
                      : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)]'
                  }`}
                >
                  {g === 'all' ? t.genreAll : translateGenre(g, t)}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredIdeas.map((idea) => (
                <div
                  key={idea.id}
                  className="p-3.5 rounded-2xl lg-crystal flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#25F4EE]">
                      <span>{translateGenre(idea.genre, t)}</span>
                      <span className="text-[#FFD166]">{idea.format}</span>
                    </div>
                    <p className="text-xs font-bold text-[var(--text-primary)] leading-snug">
                      {idea.hook}
                    </p>
                    <div className="flex flex-wrap gap-1 text-[10px] text-[var(--text-secondary)]">
                      {idea.hashtags.map((h) => (
                        <span key={h}>{h}</span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openDraftInEditor({
                        videoUrl: DEMO_VIDEO_URL,
                        filterPreset: 'Original',
                        speed: 1,
                        textOverlay: idea.hook.replace(/[â€œâ€]/g, '').slice(0, 46),
                        soundId: MUSIC_TRACKS[0].id,
                        trimStart: 0,
                        trimEnd: 15,
                        caption: idea.hook,
                        hashtagsText: idea.hashtags.join(' '),
                        genreKey: idea.genre,
                        appliedDesignName: idea.format,
                      })
                    }
                    className="min-h-[34px] px-3 rounded-xl lg-floating hover:border-[#F23868] text-[11px] font-bold text-[var(--text-primary)] cursor-pointer text-center"
                  >
                    {t.aiStudioEditPublishShortBtn} â†’
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AI LIVE-TO-SHORT */}
      {activeTab === 'live-to-short' && (
        <div className="space-y-4">
          <div className="rounded-3xl lg-primary p-4 sm:p-5 space-y-4 card-3d">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                  <Radio size={15} className="text-[#F23868]" />
                  {t.aiStudioLiveSelectTitle}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {t.aiStudioLiveSelectSub}
                </p>
              </div>
              <button
                type="button"
                disabled={!selectedLiveSession || generatingLiveShorts}
                onClick={runLiveToShort}
                className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#F23868] to-[#FF7B54] text-white text-xs font-extrabold inline-flex items-center gap-1.5 btn-3d cursor-pointer disabled:opacity-60"
              >
                {generatingLiveShorts ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <RefreshCw size={14} />
                )}
                <span>
                  {generatingLiveShorts ? t.aiAnalyzingLiveBtn : t.aiStudioGenLiveShortsBtn}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {state.liveSessions.map((sess) => {
                const selected = selectedLiveSession?.id === sess.id;
                return (
                  <button
                    key={sess.id}
                    type="button"
                    onClick={() => {
                      setSelectedSessionId(sess.id);
                      setLiveShortResults([]);
                      setLiveShortSummary('');
                    }}
                    className={`shrink-0 flex items-center gap-2.5 p-2.5 rounded-2xl border text-left cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#F23868] bg-[#F23868]/15'
                        : 'border-[var(--border-color)] bg-[var(--bg-primary)] hover:border-[#25F4EE]/50'
                    }`}
                  >
                    <CreatorAvatar displayName={sess.hostName} size={36} isLive={!sess.isScheduled} />
                    <div className="min-w-0 max-w-[180px]">
                      <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {sess.title}
                      </div>
                      <div className="text-[10px] text-[var(--text-secondary)] truncate font-mono-num">
                        @{sess.hostUsername} Â· {formatCompactCount(sess.viewerCount)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedLiveSession && (
              <div className="p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <LivePulseBadge label={translateGenre(selectedLiveSession.category, t)} />
                    <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                      {selectedLiveSession.title}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono-num font-bold text-[#FFD166]">
                    {selectedLiveSession.giftGoalCurrent.toLocaleString()} {t.coins}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1 text-[#25F4EE] font-semibold">
                    <Bookmark size={12} />
                    {formatT(t.aiHighlightsMarkedCount, { count: sessionHighlights.length })}
                  </span>
                  <span>â€¢</span>
                  <span>
                    {recordedClipUrl
                      ? t.aiStudioRecordedClipReady
                      : t.aiStudioTelemetryClipNote}
                  </span>
                </div>

                {sessionHighlights.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {sessionHighlights.map((hl) => (
                      <span
                        key={hl.id}
                        className="px-2.5 py-1 rounded-full bg-[#FFD166]/15 border border-[#FFD166]/35 text-[11px] font-semibold text-[#FFD166]"
                      >
                        {hl.timestampSec}s Â· {hl.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {liveShortError && (
              <div className="p-3.5 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#FF9AA2] flex items-center justify-between gap-2">
                <span>{liveShortError}</span>
                <button
                  type="button"
                  onClick={runLiveToShort}
                  className="px-3 py-1 rounded-full bg-white/15 text-white font-bold cursor-pointer shrink-0"
                >
                  {t.aiRetryBtn}
                </button>
              </div>
            )}

            {liveShortResults.length > 0 && (
              <div className="space-y-3 pt-1">
                {liveShortSummary && (
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {liveShortSummary}
                  </p>
                )}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {liveShortResults.map((short) => (
                    <div
                      key={short.id}
                      className="rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] p-4 flex flex-col justify-between gap-3 card-3d"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F23868]/15 text-[#F23868] text-[10px] font-extrabold font-mono-num">
                            <Flame size={11} /> {short.viralScore}/100
                          </span>
                          <span className="font-mono-num text-[11px] font-bold text-[#25F4EE]">
                            {short.startSec}sâ€“{short.endSec}s
                          </span>
                        </div>
                        <h4 className="font-display text-sm font-extrabold text-[var(--text-primary)]">
                          {short.title}
                        </h4>
                        <div className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[11px] font-bold text-[#FFD166]">
                          &ldquo;{short.hookOverlay}&rdquo;
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          {short.rationale}
                        </p>
                        <div className="text-[11px] text-[var(--text-primary)] line-clamp-2">
                          {short.caption}
                        </div>
                        <div className="flex flex-wrap gap-1 text-[10px] text-[#25F4EE]">
                          {short.hashtags.map((tag) => (
                            <span key={tag}>{tag}</span>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenLiveShortDraft(short)}
                        className="w-full min-h-[40px] py-2 rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-xs font-extrabold cursor-pointer"
                      >
                        {t.aiStudioEditPublishShortBtn} â†’
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* REMIX STUDIO â€” pick a second creator, then run AI Auto Edit together */}
      {showRemixSheet && (
        <div className="fixed inset-0 z-[var(--z-modal)] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-5 space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-display font-extrabold text-base text-[var(--text-primary)]">
                  Remix Studio
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Pick a creator to remix this edit with
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRemixSheet(false)}
                className="w-8 h-8 rounded-full bg-white/10 text-white/80 text-sm cursor-pointer"
              >
                âœ•
              </button>
            </div>

            {remixPartner && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F23868]/15 border border-[#F23868]/40">
                <CreatorAvatar displayName={remixPartner.displayName} size={28} isLive={remixPartner.isLiveNow} />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{remixPartner.displayName}</div>
                  <div className="text-[10px] text-white/60 truncate">@{remixPartner.username}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setRemixPartner(null)}
                  className="ml-auto text-[10px] font-bold text-[#FF9AA2] cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              {state.creators.slice(0, 8).map((c) => {
                const selected = remixPartner?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setRemixPartner(selected ? null : c)}
                    className={`flex items-center gap-2 p-2.5 rounded-2xl border text-left cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#F23868] bg-[#F23868]/15'
                        : 'border-[var(--border-color)] bg-[var(--bg-primary)] hover:border-[#F23868]/50'
                    }`}
                  >
                    <CreatorAvatar displayName={c.displayName} size={32} isLive={c.isLiveNow} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{c.displayName}</div>
                      <div className="text-[10px] text-[var(--text-secondary)] truncate">@{c.username}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!remixPartner || analyzingVideo}
              onClick={() => {
                setShowRemixSheet(false);
                void runVideoAutoEdit();
              }}
              className="w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {analyzingVideo ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />}
              {remixPartner
                ? `AI Auto Edit Remix w/ @${remixPartner.username}`
                : 'Pick a remix partner first'}
            </button>
          </div>
        </div>
      )}

      {/* Remix partner badge on the result card */}
      {remixPartner && analysisResult && activeTab === 'auto-edit' && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F23868]/10 border border-[#F23868]/35 text-xs text-[#FF9AA2]">
          <RefreshCw size={12} />
          <span className="font-bold">Remix credit: @{remixPartner.username}</span>
          <button
            type="button"
            onClick={() => setRemixPartner(null)}
            className="ml-auto text-[10px] font-bold cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
};

