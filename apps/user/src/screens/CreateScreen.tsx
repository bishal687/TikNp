import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  Clock,
  Columns,
  Film,
  FlipHorizontal2,
  Gauge,
  Globe,
  Grid,
  Image as ImageIcon,
  Layers,
  Loader2,
  Mic,
  MicOff,
  Music,
  Palette,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Scissors,
  Sliders,
  Sparkles,
  SwitchCamera,
  Timer,
  Trash2,
  Type,
  Upload,
  Users,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import { AppRoute, VideoPost } from '../types/AVYRA';
import type {
  AiDesignSuggestion,
  AiShortEditorDraft,
  AiVideoAnalysisResult,
} from '../types/aiStudio';
import type {
  CarouselTransitionStyle,
  DuetLayoutMode,
  PhotoCarouselSlide,
} from '../types/frontendGaps';
import { CURATED_PHOTO_PRESETS } from '../data/previewFixtures';
import { DEMO_VIDEO_URL, getGenreCoverUrl, MUSIC_TRACKS, MY_USER_ID } from '../data/seedData';
import { useAVYRA } from '../context/AVYRAContext';
import { useFrontendGaps } from '../context/FrontendGapsContext';
import { getFilterCssClass } from '../components/CommonComponents';
import { triggerHaptic } from '../services/AVYRAEffects';
import { hasCoreToken } from '../services/coreApi';
import {
  createMicLevelMonitor,
  MediaPermissionsStatus,
  pickSupportedVideoMimeType,
  queryMediaPermissions,
  requestDeviceStream,
  startSoundtrackPreview,
  stopMediaStream,
  stopSoundtrackPreview,
} from '../services/mediaPermissions';
import {
  analyzeVideoWithAi,
  captureVideoFrames,
  generateAiDesigns,
} from '../services/aiStudioClient';
import {
  formatT,
  translateFilterPreset,
  translateGenre,
  translateVisibility,
  useAVYRAI18n,
} from '../i18n/translations';

const FILTER_PRESETS = ['Original', 'Himalayan Crisp', 'Kathmandu Neon', 'Warm Chiya', 'Monochrome'];
const GENRE_OPTIONS = ['lifestyle', 'travel', 'food', 'music', 'comedy', 'gaming', 'sports', 'technology', 'fashion'];
const QUICK_TAGS = ['#Pokhara', '#Kathmandu', '#NepalTravel', '#MomoHunt', '#Sarangi', '#ChiyaTime'];

const CREATOR_TEMPLATES = [
  { id: 'tpl1', titleKey: 'createTpl1' as const, genre: 'travel', filter: 'Himalayan Crisp', soundId: 'm1', text: 'Pokhara Mornings' },
  { id: 'tpl2', titleKey: 'createTpl2' as const, genre: 'food', filter: 'Warm Chiya', soundId: 'm2', text: 'Best Jhol Momo' },
  { id: 'tpl3', titleKey: 'createTpl3' as const, genre: 'music', filter: 'Kathmandu Neon', soundId: 'm4', text: 'Thamel After Dark' },
  { id: 'tpl4', titleKey: 'createTpl4' as const, genre: 'travel', filter: 'Original', soundId: 'm3', text: 'Upper Mustang' },
];


export const CreateScreen: React.FC<{
  initialSoundId?: string;
  editPostId?: string;
  aiDraft?: AiShortEditorDraft;
  initialMode?: 'short' | 'duet' | 'carousel';
  duetSourcePostId?: string;
  initialChallengeTag?: string;
  onNavigate: (route: AppRoute) => void;
}> = ({
  initialSoundId,
  editPostId,
  aiDraft,
  initialMode = 'short',
  duetSourcePostId,
  initialChallengeTag,
  onNavigate,
}) => {
  const {
    state,
    myPublishedPosts,
    draftPosts,
    preferences,
    publishOrSavePost,
    showMessage,
  } = useAVYRA();
  const {
    openStoryCreator,
    registerDuetMeta,
    duetMetaByPostId,
    carouselMetaByPostId,
  } = useFrontendGaps();
  const { t } = useAVYRAI18n();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [creationMode, setCreationMode] = useState<'short' | 'duet' | 'carousel'>(initialMode);
  const [captureTab, setCaptureTab] = useState<'camera' | 'template'>('camera');
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [selectedVideoUrl, setSelectedVideoUrl] = useState<string>(DEMO_VIDEO_URL);
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrored, setMirrored] = useState(true);
  const [micMuted, setMicMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [hasAudioTrack, setHasAudioTrack] = useState(false);
  const [permStatus, setPermStatus] = useState<MediaPermissionsStatus>({
    camera: 'prompt',
    microphone: 'prompt',
  });
  const [permBannerDenied, setPermBannerDenied] = useState(false);
  const [isRequestingMedia, setIsRequestingMedia] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordElapsedSec, setRecordElapsedSec] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [timerSec, setTimerSec] = useState<0 | 3 | 10>(0);
  const [durationLimit, setDurationLimit] = useState<15 | 30 | 60>(15);
  const [showGrid, setShowGrid] = useState(false);
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'sound' | 'filters' | 'text' | 'myVideos'>('none');
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const [speed, setSpeed] = useState<0.5 | 1 | 1.5 | 2>(1);
  const [filterPreset, setFilterPreset] = useState<string>('Original');
  const [textOverlay, setTextOverlay] = useState('');
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(15);
  const [soundMix, setSoundMix] = useState(75);
  const [selectedSoundId, setSelectedSoundId] = useState<string>(initialSoundId ?? MUSIC_TRACKS[0].id);
  const [isSoundPreviewing, setIsSoundPreviewing] = useState(false);

  // Step 2 video preview playback & ratio/compare states
  const [previewPlaying, setPreviewPlaying] = useState(true);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [previewProgressPct, setPreviewProgressPct] = useState(0);
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '1:1' | '16:9'>('9:16');
  const [compareOriginal, setCompareOriginal] = useState(false);

  // Duet & Remix state
  const [duetLayout, setDuetLayout] = useState<DuetLayoutMode>('split-h');
  const duetCandidates = useMemo(() => state.posts.filter((p) => !p.isDraft).slice(0, 12), [state.posts]);
  const [selectedDuetPostId, setSelectedDuetPostId] = useState<string>(
    duetSourcePostId || duetCandidates[0]?.id || ''
  );

  // Photo Carousel state
  const [carouselSlides, setCarouselSlides] = useState<PhotoCarouselSlide[]>([
    {
      id: 'sl-1',
      imageUrl: CURATED_PHOTO_PRESETS[0].imageUrl,
      caption: 'Morning mist above Phewa Lake',
      durationSec: 3,
    },
    {
      id: 'sl-2',
      imageUrl: CURATED_PHOTO_PRESETS[1].imageUrl,
      caption: 'Hot jhol momo stop in Patan',
      durationSec: 3,
    },
  ]);
  const [carouselTransition, setCarouselTransition] = useState<CarouselTransitionStyle>('slide');
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);

  // AVYRA AI Studio inline Auto Edit & Design states (reversible & editable)
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiVideoAnalysisResult | null>(null);
  const [aiDesigns, setAiDesigns] = useState<AiDesignSuggestion[]>([]);
  const [activeAiDesignId, setActiveAiDesignId] = useState<string | null>(null);
  const [excludedSceneIds, setExcludedSceneIds] = useState<string[]>([]);
  const preAiSnapshotRef = useRef<{
    filterPreset: string;
    speed: 0.5 | 1 | 1.5 | 2;
    textOverlay: string;
    trimStart: number;
    trimEnd: number;
    selectedSoundId: string;
    caption: string;
    hashtagsText: string;
    genreKey: string;
  } | null>(null);

  const [caption, setCaption] = useState('');
  const [hashtagsText, setHashtagsText] = useState(
    initialChallengeTag ? `${initialChallengeTag} #AVYRA` : '#Kathmandu #AVYRA'
  );
  const [genreKey, setGenreKey] = useState('lifestyle');
  const [visibility, setVisibility] = useState<'Public' | 'Friends' | 'Private'>('Public');
  const [isTemporary, setIsTemporary] = useState(false);
  const [allowComments, setAllowComments] = useState(preferences.allowComments);
  const [allowDuets, setAllowDuets] = useState(preferences.allowDuets);

  const mountedRef = useRef(true);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const micMonitorStopRef = useRef<(() => void) | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const selectedTrack = MUSIC_TRACKS.find((tr) => tr.id === selectedSoundId) ?? MUSIC_TRACKS[0];

  const myEditableVideos = useMemo(
    () => [...draftPosts, ...myPublishedPosts],
    [draftPosts, myPublishedPosts]
  );

  const stopCamera = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    micMonitorStopRef.current?.();
    micMonitorStopRef.current = null;
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    setCameraActive(false);
    setHasAudioTrack(false);
    setMicLevel(0);
    setIsRecording(false);
    setRecordElapsedSec(0);
  }, []);

  const loadPostIntoEditor = useCallback(
    (post: VideoPost, announce = true) => {
      stopCamera();
      const matchedTrack =
        MUSIC_TRACKS.find(
          (tr) => tr.title.toLowerCase() === post.soundTitle.toLowerCase()
        ) ?? MUSIC_TRACKS[0];
      const clampedDuration = Math.min(60, Math.max(5, post.durationSec || 15));
      const nextLimit: 15 | 30 | 60 =
        clampedDuration <= 15 ? 15 : clampedDuration <= 30 ? 30 : 60;

      setEditingPostId(post.id);
      setCaption(post.caption || '');
      setHashtagsText(post.hashtags.join(' ') || '#AVYRA #Nepal');
      setGenreKey(post.genreKey || 'lifestyle');
      setVisibility(
        post.visibility === 'Friends' || post.visibility === 'Private'
          ? post.visibility
          : 'Public'
      );
      setFilterPreset(post.filterPreset || 'Original');
      setTextOverlay(post.textOverlay || '');
      setSpeed(post.speed === 0.5 || post.speed === 1.5 || post.speed === 2 ? post.speed : 1);
      setSelectedSoundId(matchedTrack.id);
      setSelectedVideoUrl(post.videoUri || DEMO_VIDEO_URL);
      setDurationLimit(nextLimit);
      setTrimStart(post.trimStartSec ?? 0);
      setTrimEnd(
        post.trimEndSec && post.trimEndSec > (post.trimStartSec ?? 0)
          ? post.trimEndSec
          : clampedDuration
      );
      setIsTemporary(Boolean(post.isTemporary));
      setPreviewPlaying(true);
      setPreviewMuted(false);
      setActiveDrawer('none');
      if (duetMetaByPostId[post.id]) {
        setCreationMode('duet');
        setDuetLayout(duetMetaByPostId[post.id].layout);
      } else if (carouselMetaByPostId[post.id]) {
        setCreationMode('carousel');
        setCarouselSlides(carouselMetaByPostId[post.id].slides);
        setCarouselTransition(carouselMetaByPostId[post.id].transition);
      }
      setStep(2);
      if (announce) {
        showMessage(
          formatT(t.createLoadedEditPost, {
            title: post.caption.slice(0, 26) || 'Short Video',
          })
        );
      }
    },
    [carouselMetaByPostId, duetMetaByPostId, showMessage, stopCamera, t.createLoadedEditPost]
  );

  // Sync mode/challenge/duet source props
  useEffect(() => {
    setCreationMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (duetSourcePostId) {
      setSelectedDuetPostId(duetSourcePostId);
    }
  }, [duetSourcePostId]);

  useEffect(() => {
    if (initialChallengeTag) {
      setHashtagsText((prev) =>
        prev.includes(initialChallengeTag) ? prev : `${initialChallengeTag} ${prev}`.trim()
      );
    }
  }, [initialChallengeTag]);

  // Hydrate when opened via an Edit button (Profile / Feed / VideoDetail)
  useEffect(() => {
    if (!editPostId) return;
    const found = state.posts.find((p) => p.id === editPostId);
    if (found) {
      loadPostIntoEditor(found, false);
    }
  }, [editPostId, state.posts, loadPostIntoEditor]);

  // Hydrate when handed an editable draft from AVYRA AI Studio (Auto Edit / Design / LIVE-to-Short)
  useEffect(() => {
    if (!aiDraft) return;
    stopCamera();
    if (!aiDraft.videoUrl) {
      showMessage('This draft has no video clip attached.');
      return;
    }
    setSelectedVideoUrl(aiDraft.videoUrl);
    setFilterPreset(aiDraft.filterPreset || 'Original');
    setSpeed(aiDraft.speed || 1);
    setTextOverlay(aiDraft.textOverlay || '');
    setSelectedSoundId(aiDraft.soundId || MUSIC_TRACKS[0].id);
    const maxLim: 15 | 30 | 60 =
      aiDraft.trimEnd <= 15 ? 15 : aiDraft.trimEnd <= 30 ? 30 : 60;
    setDurationLimit(maxLim);
    setTrimStart(Math.max(0, aiDraft.trimStart));
    setTrimEnd(Math.max(aiDraft.trimStart + 3, aiDraft.trimEnd));
    setCaption(aiDraft.caption || '');
    setHashtagsText(aiDraft.hashtagsText || '#AVYRA #AIStudio');
    setGenreKey(aiDraft.genreKey || 'lifestyle');
    setPreviewPlaying(true);
    setPreviewMuted(false);
    setStep(2);
    if (aiDraft.appliedDesignName) {
      showMessage(formatT(t.aiDesignAppliedToast, { name: aiDraft.appliedDesignName }));
    }
  }, [aiDraft, stopCamera, showMessage, t.aiDesignAppliedToast]);

  const applyAiDesignSuggestion = (design: AiDesignSuggestion) => {
    if (!preAiSnapshotRef.current) {
      preAiSnapshotRef.current = {
        filterPreset,
        speed,
        textOverlay,
        trimStart,
        trimEnd,
        selectedSoundId,
        caption,
        hashtagsText,
        genreKey,
      };
    }
    triggerHaptic('button3d', preferences.hapticsEnabled);
    setFilterPreset(design.filterPreset);
    setSpeed(design.speed);
    if (design.textOverlay) setTextOverlay(design.textOverlay);
    setSelectedSoundId(design.soundId);
    setGenreKey(design.genreKey);
    setActiveAiDesignId(design.id);
    showMessage(formatT(t.aiDesignAppliedToast, { name: design.styleName }));
  };

  const restorePreAiEdits = () => {
    const snap = preAiSnapshotRef.current;
    if (!snap) return;
    setFilterPreset(snap.filterPreset);
    setSpeed(snap.speed);
    setTextOverlay(snap.textOverlay);
    setTrimStart(snap.trimStart);
    setTrimEnd(snap.trimEnd);
    setSelectedSoundId(snap.selectedSoundId);
    setCaption(snap.caption);
    setHashtagsText(snap.hashtagsText);
    setGenreKey(snap.genreKey);
    setActiveAiDesignId(null);
    preAiSnapshotRef.current = null;
    showMessage(t.aiRestoredEditsToast);
  };

  const runInlineAiAutoEdit = async () => {
    if (aiAnalyzing) return;
    setAiAnalyzing(true);
    setAiError(null);
    preAiSnapshotRef.current = {
      filterPreset,
      speed,
      textOverlay,
      trimStart,
      trimEnd,
      selectedSoundId,
      caption,
      hashtagsText,
      genreKey,
    };

    try {
      const { frames, durationSec } = await captureVideoFrames(selectedVideoUrl || DEMO_VIDEO_URL, 5);
      const analysis = await analyzeVideoWithAi({
        frames,
        durationSec: Math.max(durationLimit, durationSec),
        sourceLabel: caption.trim() || 'Short Video Clip',
        existingCaption: caption,
        existingGenre: genreKey,
      });
      if (!mountedRef.current) return;

      setAiResult(analysis);
      setAiDesigns(analysis.designs);
      setExcludedSceneIds([]);

      const nextLimit: 15 | 30 | 60 =
        analysis.recommendedTrimEnd <= 15 ? 15 : analysis.recommendedTrimEnd <= 30 ? 30 : 60;
      setDurationLimit(nextLimit);
      setTrimStart(analysis.recommendedTrimStart);
      setTrimEnd(Math.min(nextLimit, Math.max(analysis.recommendedTrimStart + 4, analysis.recommendedTrimEnd)));
      setSpeed(analysis.recommendedSpeed);
      setFilterPreset(analysis.recommendedFilter);
      setSelectedSoundId(analysis.recommendedSoundId);
      if (analysis.recommendedTextOverlay) setTextOverlay(analysis.recommendedTextOverlay);
      if (analysis.caption) setCaption(analysis.caption);
      if (analysis.hashtags.length > 0) setHashtagsText(analysis.hashtags.join(' '));
      setGenreKey(analysis.genreKey);
      setActiveAiDesignId(analysis.designs[0]?.id ?? null);
      showMessage(t.aiAutoEditReadyToast);
    } catch (err) {
      if (!mountedRef.current) return;
      setAiError(err instanceof Error ? err.message : t.aiStudioGenericError);
    } finally {
      if (mountedRef.current) setAiAnalyzing(false);
    }
  };

  const runMoreAiDesigns = async () => {
    if (aiAnalyzing) return;
    setAiAnalyzing(true);
    setAiError(null);
    try {
      const { frames } = await captureVideoFrames(selectedVideoUrl || DEMO_VIDEO_URL, 4);
      const res = await generateAiDesigns({
        frames,
        currentCaption: caption,
        genreKey,
      });
      if (!mountedRef.current) return;
      if (res.designs.length > 0) {
        setAiDesigns(res.designs);
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setAiError(err instanceof Error ? err.message : t.aiStudioGenericError);
    } finally {
      if (mountedRef.current) setAiAnalyzing(false);
    }
  };

  const runInlineAiCaptionsAndHooks = async (mode: 'captions' | 'hooks') => {
    if (aiAnalyzing) return;
    setAiAnalyzing(true);
    setAiError(null);
    if (!preAiSnapshotRef.current) {
      preAiSnapshotRef.current = {
        filterPreset,
        speed,
        textOverlay,
        trimStart,
        trimEnd,
        selectedSoundId,
        caption,
        hashtagsText,
        genreKey,
      };
    }
    try {
      const { frames, durationSec } = await captureVideoFrames(selectedVideoUrl || DEMO_VIDEO_URL, 4);
      const analysis = await analyzeVideoWithAi({
        frames,
        durationSec: Math.max(durationLimit, durationSec),
        sourceLabel:
          mode === 'hooks'
            ? 'Opening viral hook & on-screen text overlay'
            : caption.trim() || 'Short Video Captions & Nepal Hashtags',
        existingCaption: caption,
        existingGenre: genreKey,
      });
      if (!mountedRef.current) return;
      setAiResult(analysis);
      setAiDesigns(analysis.designs);
      if (mode === 'captions') {
        if (analysis.caption) setCaption(analysis.caption);
        if (analysis.hashtags.length > 0) setHashtagsText(analysis.hashtags.join(' '));
        showMessage(t.createAiCaptionApplied);
      } else {
        if (analysis.recommendedTextOverlay) setTextOverlay(analysis.recommendedTextOverlay);
        if (analysis.designs[0]?.textOverlay && !analysis.recommendedTextOverlay) {
          setTextOverlay(analysis.designs[0].textOverlay);
        }
        showMessage(t.aiAutoEditReadyToast);
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setAiError(err instanceof Error ? err.message : t.aiStudioGenericError);
    } finally {
      if (mountedRef.current) setAiAnalyzing(false);
    }
  };

  // Query initial permission status on mount & clean up hardware + audio on unmount
  useEffect(() => {
    mountedRef.current = true;
    queryMediaPermissions().then((res) => {
      if (!mountedRef.current) return;
      setPermStatus(res);
      if (res.camera === 'denied' || res.microphone === 'denied') {
        setPermBannerDenied(true);
      }
    });
    return () => {
      mountedRef.current = false;
      if (countdownIntervalRef.current !== null) {
        window.clearInterval(countdownIntervalRef.current);
      }
      stopSoundtrackPreview();
      micMonitorStopRef.current?.();
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  // Keep Step 2 video preview synced with selectedVideoUrl, playback speed, and play/mute state
  useEffect(() => {
    if (step !== 2) return;
    const video = previewVideoRef.current;
    if (!video) return;
    video.playbackRate = speed;
    video.muted = previewMuted;
    if (previewPlaying) {
      video.play().catch(() => {
        // Mobile browsers may require muted autoplay first
        video.muted = true;
        setPreviewMuted(true);
        video.play().catch(() => {});
      });
    } else {
      video.pause();
    }
  }, [step, speed, previewMuted, previewPlaying, selectedVideoUrl]);

  // Stop soundtrack preview when leaving Step 1/2 or unmounting
  useEffect(() => {
    if (!isSoundPreviewing) {
      stopSoundtrackPreview();
      return;
    }
    startSoundtrackPreview(selectedSoundId, soundMix);
    return () => stopSoundtrackPreview();
  }, [isSoundPreviewing, selectedSoundId, soundMix]);

  // Recording elapsed timer + auto-stop at durationLimit
  useEffect(() => {
    if (!isRecording) return;
    const interval = window.setInterval(() => {
      setRecordElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= durationLimit) {
          recorderRef.current?.stop();
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRecording, durationLimit]);

  const startCamera = async (overrideFacing?: 'user' | 'environment') => {
    const targetFacing = overrideFacing ?? facingMode;
    setIsRequestingMedia(true);
    micMonitorStopRef.current?.();
    micMonitorStopRef.current = null;
    stopMediaStream(streamRef.current);

    const res = await requestDeviceStream({
      video: true,
      audio: true,
      facingMode: targetFacing,
    });
    if (!mountedRef.current) {
      stopMediaStream(res.stream);
      return;
    }
    setIsRequestingMedia(false);

    if (!res.stream || (!res.hasVideo && !res.hasAudio)) {
      setCameraActive(false);
      setHasAudioTrack(false);
      if (res.errorKind === 'denied') {
        setPermStatus({ camera: 'denied', microphone: 'denied' });
        setPermBannerDenied(true);
        showMessage(t.createCamDenied);
      } else {
        showMessage(t.createCamUnavailable);
      }
      return;
    }

    streamRef.current = res.stream;
    setPermBannerDenied(false);
    setPermStatus({
      camera: res.hasVideo ? 'granted' : permStatus.camera,
      microphone: res.hasAudio ? 'granted' : permStatus.microphone,
    });
    setHasAudioTrack(res.hasAudio);
    setCameraActive(res.hasVideo);
    setFacingMode(targetFacing);
    setMirrored(targetFacing === 'user');

    // Sync mic muted state on new stream
    res.stream.getAudioTracks().forEach((track) => {
      track.enabled = !micMuted;
    });

    if (res.hasAudio) {
      micMonitorStopRef.current = createMicLevelMonitor(res.stream, (lvl) => {
        if (mountedRef.current) setMicLevel(lvl);
      });
    }

    window.setTimeout(() => {
      if (liveVideoRef.current && streamRef.current) {
        liveVideoRef.current.srcObject = streamRef.current;
        liveVideoRef.current.play().catch(() => {});
      }
    }, 50);
  };

  const toggleMicMute = async () => {
    if (!streamRef.current || !hasAudioTrack) {
      await startCamera();
      return;
    }
    const nextMuted = !micMuted;
    streamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
    showMessage(nextMuted ? t.permMicMuted : t.permMicOn);
  };

  const flipCamera = () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    if (cameraActive) {
      startCamera(nextFacing);
    } else {
      setFacingMode(nextFacing);
      setMirrored(nextFacing === 'user');
    }
  };

  const persistSmallVideoDataUrl = (blobOrFile: Blob, fallbackUrl: string) => {
    if (blobOrFile.size > 0 && blobOrFile.size <= 3.5 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        if (mountedRef.current && typeof reader.result === 'string') {
          setSelectedVideoUrl(reader.result);
        }
      };
      reader.readAsDataURL(blobOrFile);
    } else {
      setSelectedVideoUrl(fallbackUrl);
    }
  };

  const beginRecording = () => {
    if (!streamRef.current) {
      setSelectedVideoUrl(DEMO_VIDEO_URL);
      setPreviewPlaying(true);
      setStep(2);
      return;
    }
    const chunks: BlobPart[] = [];
    try {
      const mimeType = pickSupportedVideoMimeType();
      const recorder = mimeType
        ? new MediaRecorder(streamRef.current, { mimeType })
        : new MediaRecorder(streamRef.current);
      recorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'video/webm';
        const blob = new Blob(chunks, { type: finalMime });
        if (blob.size > 0) {
          const objUrl = URL.createObjectURL(blob);
          setSelectedVideoUrl(objUrl);
          persistSmallVideoDataUrl(blob, objUrl);
        } else {
          setSelectedVideoUrl(DEMO_VIDEO_URL);
        }
        setIsRecording(false);
        setRecordElapsedSec(0);
        stopCamera();
        setPreviewPlaying(true);
        setStep(2);
      };
      recorder.start(250);
      setRecordElapsedSec(0);
      setIsRecording(true);
    } catch {
      stopCamera();
      setSelectedVideoUrl(DEMO_VIDEO_URL);
      setStep(2);
    }
  };

  const handleCaptureClick = () => {
    if (isRecording) {
      recorderRef.current?.stop();
      return;
    }
    if (!cameraActive) {
      setSelectedVideoUrl(DEMO_VIDEO_URL);
      setPreviewPlaying(true);
      setStep(2);
      return;
    }
    if (timerSec === 0) {
      beginRecording();
      return;
    }
    setCountdown(timerSec);
    let left: number = timerSec;
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
    }
    countdownIntervalRef.current = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        if (countdownIntervalRef.current !== null) {
          window.clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
        }
        setCountdown(null);
        beginRecording();
      } else {
        setCountdown(left);
      }
    }, 1000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setSelectedVideoUrl(objectUrl);
    persistSmallVideoDataUrl(file, objectUrl);
    stopCamera();
    setPreviewPlaying(true);
    setStep(2);
    showMessage(formatT(t.createFileLoaded, { name: file.name }));
    e.target.value = '';
  };

  const cycleSpeed = () => {
    const speeds: (0.5 | 1 | 1.5 | 2)[] = [0.5, 1, 1.5, 2];
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(next);
    showMessage(formatT(t.createSpeedToast, { speed: next }));
  };

  const cycleTimer = () => {
    const timers: (0 | 3 | 10)[] = [0, 3, 10];
    const next = timers[(timers.indexOf(timerSec) + 1) % timers.length];
    setTimerSec(next);
    showMessage(
      next === 0 ? t.createTimerOff : formatT(t.createTimerToast, { sec: next })
    );
  };

  const applyTemplate = (tpl: (typeof CREATOR_TEMPLATES)[number]) => {
    setGenreKey(tpl.genre);
    setFilterPreset(tpl.filter);
    setSelectedSoundId(tpl.soundId);
    setTextOverlay(tpl.text);
    setSelectedVideoUrl(DEMO_VIDEO_URL);
    setPreviewPlaying(true);
    setStep(2);
    showMessage(formatT(t.createTemplateApplied, { title: t[tpl.titleKey] }));
  };

  const duetSourcePost = useMemo(
    () => duetCandidates.find((p) => p.id === selectedDuetPostId) ?? duetCandidates[0],
    [duetCandidates, selectedDuetPostId]
  );

  const duetSourceAllowed = duetSourcePost
    ? duetSourcePost.creatorId === MY_USER_ID
      ? preferences.allowDuets
      : !(state.creators.find((c) => c.id === duetSourcePost.creatorId)?.isBlocked ?? false)
    : true;

  // Auto-advance carousel preview slide
  useEffect(() => {
    if (creationMode !== 'carousel' || carouselSlides.length <= 1 || !previewPlaying) return;
    const currentDurMs = (carouselSlides[activeSlideIdx]?.durationSec ?? 3) * 1000;
    const timer = window.setTimeout(() => {
      setActiveSlideIdx((idx) => (idx + 1) % carouselSlides.length);
    }, currentDurMs);
    return () => window.clearTimeout(timer);
  }, [creationMode, carouselSlides, activeSlideIdx, previewPlaying]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const added: PhotoCarouselSlide[] = files.slice(0, 8).map((f, i) => ({
      id: `sl-${Date.now()}-${i}`,
      imageUrl: URL.createObjectURL(f),
      caption: f.name.replace(/\.[^/.]+$/, '').slice(0, 42),
      durationSec: 3,
    }));
    setCarouselSlides((prev) => [...prev, ...added].slice(0, 10));
    e.target.value = '';
  };

  const handlePublish = (asDraft: boolean) => {
    triggerHaptic('button3d', preferences.hapticsEnabled);
    setIsSoundPreviewing(false);
    stopSoundtrackPreview();
    stopCamera();

    const parsedTags = hashtagsText
      .split(/[\s,]+/)
      .map((tagItem) => tagItem.trim())
      .filter(Boolean)
      .map((tagItem) => (tagItem.startsWith('#') ? tagItem : `#${tagItem}`));

    const effectiveDuration =
      creationMode === 'carousel'
        ? Math.max(
            6,
            carouselSlides.reduce((acc, sl) => acc + sl.durationSec, 0)
          )
        : Math.max(5, trimEnd - trimStart);

    if (!hasCoreToken()) {
      showMessage('Please sign in to publish.');
      window.dispatchEvent(new CustomEvent('AVYRA:navigate', { detail: { name: 'Auth' } }));
      return;
    }
    if (creationMode === 'carousel') {
      if (carouselSlides.length === 0) {
        showMessage('Add at least one photo to your carousel.');
        return;
      }
      showMessage('Photo carousel publishing is not available yet — record or upload a video instead.');
      return;
    }
    const hasFreshClip =
      selectedVideoUrl.startsWith('blob:') || selectedVideoUrl.startsWith('data:');
    const hasServerClip = selectedVideoUrl.startsWith('/api/v1/media/');
    if (!hasFreshClip && !hasServerClip) {
      showMessage('Record or upload a video before publishing.');
      return;
    }
    const saved = publishOrSavePost({
      caption:
        caption.trim() ||
        (creationMode === 'duet' && duetSourcePost
          ? `Duet with @${duetSourcePost.creatorUsername}`
          : 'Nepal Short'),
      hashtags: parsedTags,
      soundTitle: selectedTrack.title,
      soundArtist: selectedTrack.artist,
      genreKey,
      visibility,
      durationSec: effectiveDuration,
      videoUri: selectedVideoUrl || DEMO_VIDEO_URL,
      filterPreset,
      textOverlay: textOverlay.trim() || undefined,
      speed,
      trimStartSec: trimStart,
      trimEndSec: trimEnd,
      isDraft: asDraft,
      isTemporary: !asDraft && isTemporary,
      existingPostId: editingPostId ?? undefined,
    });

    if (creationMode === 'duet' && duetSourcePost) {
      registerDuetMeta(saved.id, {
        layout: duetLayout,
        sourceCreatorUsername: duetSourcePost.creatorUsername,
        sourceCaption: duetSourcePost.caption,
      });
    }

    onNavigate({ name: asDraft ? 'Profile' : 'Home' });
  };

  const requestExitStudio = () => {
    const hasUnsavedWork = step > 1 || Boolean(caption.trim()) || Boolean(textOverlay.trim());
    if (hasUnsavedWork) {
      setShowDiscardConfirm(true);
      return;
    }
    setIsSoundPreviewing(false);
    stopSoundtrackPreview();
    stopCamera();
    onNavigate({ name: 'Home' });
  };

  return (
    <div className="h-full w-full bg-black flex flex-col items-center justify-center overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handlePhotoUpload}
        className="hidden"
      />

      {/* STEP 1: TIKTOK CREATE SHORT CAMERA STUDIO */}
      {step === 1 && (
        <div className="w-full h-full max-w-6xl mx-auto flex flex-col lg:flex-row items-center justify-center lg:gap-8 lg:px-6">
          {/* Full-Bleed Vertical Viewfinder */}
          <div className="relative w-full max-w-[440px] h-full lg:h-[calc(100%-24px)] bg-[#0A0A0F] lg:rounded-3xl lg:border lg:border-white/15 overflow-hidden shadow-2xl">
            {creationMode === 'duet' && duetSourcePost ? (
              <div className="w-full h-full relative">
                {duetLayout === 'split-h' && (
                  <div className="w-full h-full grid grid-cols-2">
                    <div className="relative h-full overflow-hidden border-r border-white/20">
                      {cameraActive ? (
                        <video
                          ref={liveVideoRef}
                          muted
                          playsInline
                          autoPlay
                          className={`w-full h-full object-cover ${mirrored ? '-scale-x-100' : ''} ${getFilterCssClass(filterPreset)}`}
                        />
                      ) : (
                        <img
                          src={getGenreCoverUrl(genreKey)}
                          alt="Your camera"
                          referrerPolicy="no-referrer"
                          className={`w-full h-full object-cover ${getFilterCssClass(filterPreset)}`}
                        />
                      )}
                    </div>
                    <div className="relative h-full overflow-hidden">
                      <img
                        src={getGenreCoverUrl(duetSourcePost.genreKey)}
                        alt={duetSourcePost.creatorDisplayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-36 left-2 px-2 py-0.5 rounded-full bg-black/70 text-[10px] font-bold text-[#25F4EE]">
                        @{duetSourcePost.creatorUsername}
                      </span>
                    </div>
                  </div>
                )}
                {duetLayout === 'split-v' && (
                  <div className="w-full h-full grid grid-rows-2">
                    <div className="relative w-full overflow-hidden border-b border-white/20">
                      {cameraActive ? (
                        <video
                          ref={liveVideoRef}
                          muted
                          playsInline
                          autoPlay
                          className={`w-full h-full object-cover ${mirrored ? '-scale-x-100' : ''} ${getFilterCssClass(filterPreset)}`}
                        />
                      ) : (
                        <img
                          src={getGenreCoverUrl(genreKey)}
                          alt="Your camera"
                          referrerPolicy="no-referrer"
                          className={`w-full h-full object-cover ${getFilterCssClass(filterPreset)}`}
                        />
                      )}
                    </div>
                    <div className="relative w-full overflow-hidden">
                      <img
                        src={getGenreCoverUrl(duetSourcePost.genreKey)}
                        alt={duetSourcePost.creatorDisplayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                )}
                {(duetLayout === 'pip' || duetLayout === 'greenscreen') && (
                  <div className="w-full h-full relative">
                    <img
                      src={getGenreCoverUrl(duetSourcePost.genreKey)}
                      alt={duetSourcePost.creatorDisplayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div
                      className={`absolute overflow-hidden shadow-2xl border-2 border-[#25F4EE] ${
                        duetLayout === 'pip'
                          ? 'top-28 left-4 w-28 h-40 rounded-2xl'
                          : 'bottom-44 left-4 w-36 h-48 rounded-full'
                      }`}
                    >
                      {cameraActive ? (
                        <video
                          ref={liveVideoRef}
                          muted
                          playsInline
                          autoPlay
                          className={`w-full h-full object-cover ${mirrored ? '-scale-x-100' : ''} ${getFilterCssClass(filterPreset)}`}
                        />
                      ) : (
                        <img
                          src={getGenreCoverUrl(genreKey)}
                          alt="Your reaction"
                          referrerPolicy="no-referrer"
                          className={`w-full h-full object-cover ${getFilterCssClass(filterPreset)}`}
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : creationMode === 'carousel' ? (
              <div className="w-full h-full relative bg-black">
                <img
                  src={carouselSlides[activeSlideIdx]?.imageUrl ?? CURATED_PHOTO_PRESETS[0].imageUrl}
                  alt={carouselSlides[activeSlideIdx]?.caption ?? 'Slide'}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover transition-all duration-500 ${
                    carouselTransition === 'zoom' ? 'scale-105' : ''
                  } ${getFilterCssClass(filterPreset)}`}
                />
                {carouselSlides[activeSlideIdx]?.caption && (
                  <div className="absolute inset-x-5 bottom-48 flex justify-center pointer-events-none">
                    <span className="px-3.5 py-1.5 rounded-xl bg-black/70 border border-white/20 text-xs font-bold text-white text-center">
                      {carouselSlides[activeSlideIdx].caption}
                    </span>
                  </div>
                )}
              </div>
            ) : cameraActive ? (
              <video
                ref={liveVideoRef}
                muted
                playsInline
                autoPlay
                className={`w-full h-full object-cover ${mirrored ? '-scale-x-100' : ''} ${getFilterCssClass(filterPreset)}`}
              />
            ) : (
              <img
                src={getGenreCoverUrl(genreKey)}
                alt="Camera viewfinder"
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover opacity-80 ${getFilterCssClass(filterPreset)}`}
              />
            )}

            {/* Scrims */}
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-black/60 via-transparent to-black/85" />

            {/* Composition Grid */}
            {showGrid && (
              <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div key={idx} className="border border-white/25" />
                ))}
              </div>
            )}

            {/* Live Text Overlay Preview */}
            {textOverlay && (
              <div className="absolute inset-x-6 top-1/3 z-[var(--z-stage)] flex justify-center pointer-events-none">
                <span className="px-4 py-2 rounded-xl bg-black/65 text-white font-display font-bold text-lg text-center border border-white/20">
                  {textOverlay}
                </span>
              </div>
            )}

            {/* Countdown Overlay */}
            {countdown !== null && (
              <div className="absolute inset-0 z-[var(--z-drawer)] bg-black/55 flex items-center justify-center">
                <span className="font-display text-8xl font-extrabold text-white animate-ping">
                  {countdown}
                </span>
              </div>
            )}

            {/* Top Bar */}
            <div className="absolute top-0 inset-x-0 z-[var(--z-controls)] flex items-center justify-between gap-2 px-4 pt-[max(14px,env(safe-area-inset-top))]">
              <button
                type="button"
                onClick={() => {
                  setIsSoundPreviewing(false);
                  stopSoundtrackPreview();
                  stopCamera();
                  onNavigate({ name: 'Home' });
                }}
                aria-label={t.createCloseCamAria}
                className="w-10 h-10 rounded-full feed-glass-pill text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <X size={20} />
              </button>

              <button
                type="button"
                onClick={() => setActiveDrawer(activeDrawer === 'sound' ? 'none' : 'sound')}
                className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-full feed-glass-pill text-white text-xs font-bold hover:border-[#25F4EE] transition-colors cursor-pointer max-w-[185px]"
              >
                <Music
                  size={14}
                  className={`text-[#25F4EE] shrink-0 ${isSoundPreviewing ? 'animate-spin-slow' : ''}`}
                />
                <span className="truncate">{selectedTrack.title}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setPreviewPlaying(true);
                  setStep(2);
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-full bg-[#F23868] text-white text-xs font-bold hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.createNextStep}
              </button>
            </div>

            {/* Camera & Mic Permission Banner / Mode Config / Recording Timer */}
            <div className="absolute top-[64px] inset-x-3 z-[var(--z-fx-top)] flex flex-col gap-2 pointer-events-none">
              {/* Creation Mode Switcher: Short | Duet | Carousel | Story */}
              <div className="pointer-events-auto flex items-center gap-1 overflow-x-auto no-scrollbar pr-12">
                {(
                  [
                    { id: 'short', label: t.shortModeLabel, icon: <Film size={11} /> },
                    { id: 'duet', label: t.duetModeLabel, icon: <Users size={11} /> },
                    { id: 'carousel', label: t.carouselModeLabel, icon: <Layers size={11} /> },
                  ] as const
                ).map((modeOpt) => (
                  <button
                    key={modeOpt.id}
                    type="button"
                    onClick={() => {
                      setCreationMode(modeOpt.id);
                      if (modeOpt.id === 'carousel') stopCamera();
                    }}
                    className={`min-h-[30px] px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer border ${
                      creationMode === modeOpt.id
                        ? 'bg-[#25F4EE] border-[#25F4EE] text-[#090612]'
                        : 'feed-glass-pill text-white/90'
                    }`}
                  >
                    {modeOpt.icon}
                    <span>{modeOpt.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    openStoryCreator();
                  }}
                  className="min-h-[30px] px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer border border-[#FF8FAB]/50 bg-[#F23868]/30 text-white"
                >
                  <Sparkles size={11} />
                  <span>{t.storyModeLabel}</span>
                </button>
              </div>

              {isRecording ? (
                <div className="self-center inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EF4444]/90 text-white text-xs font-mono-num font-bold shadow-lg">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  <span>
                    REC {recordElapsedSec}s / {durationLimit}s
                  </span>
                </div>
              ) : creationMode === 'duet' ? (
                <div className="pointer-events-auto rounded-2xl bg-black/75 backdrop-blur-md border border-white/15 p-2.5 text-white space-y-2 mr-12">
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: 'split-h', label: t.duetLayoutSplitH },
                        { id: 'split-v', label: t.duetLayoutSplitV },
                        { id: 'pip', label: t.duetLayoutPip },
                        { id: 'greenscreen', label: t.duetLayoutGreenscreen },
                      ] as const
                    ).map((lay) => (
                      <button
                        key={lay.id}
                        type="button"
                        onClick={() => setDuetLayout(lay.id)}
                        className={`px-1.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer border truncate ${
                          duetLayout === lay.id
                            ? 'border-[#25F4EE] bg-[#25F4EE]/20 text-[#25F4EE]'
                            : 'border-white/15 text-white/75'
                        }`}
                      >
                        {lay.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {duetCandidates.slice(0, 6).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedDuetPostId(p.id)}
                        className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold border cursor-pointer ${
                          duetSourcePost?.id === p.id
                            ? 'border-[#F23868] bg-[#F23868]/25 text-white'
                            : 'border-white/15 bg-black/40 text-white/70'
                        }`}
                      >
                        @{p.creatorUsername}
                      </button>
                    ))}
                  </div>
                  {!duetSourceAllowed && (
                    <div className="text-[10px] font-bold text-[#FFD166]">
                      âš  {t.duetNotAllowedBadge}
                    </div>
                  )}
                </div>
              ) : creationMode === 'carousel' ? (
                <div className="pointer-events-auto rounded-2xl bg-black/75 backdrop-blur-md border border-white/15 p-2.5 text-white space-y-2 mr-12">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#25F4EE]">
                      {formatT(t.carouselSlidesTitle, { count: carouselSlides.length })}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const preset =
                            CURATED_PHOTO_PRESETS[carouselSlides.length % CURATED_PHOTO_PRESETS.length];
                          setCarouselSlides((prev) => [
                            ...prev,
                            {
                              id: `sl-${Date.now()}`,
                              imageUrl: preset.imageUrl,
                              caption: preset.title,
                              durationSec: 3,
                            },
                          ]);
                        }}
                        className="px-2 py-1 rounded-full bg-[#25F4EE]/20 text-[#25F4EE] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={10} /> {t.carouselAddSlideBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="px-2 py-1 rounded-full bg-white/15 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ImageIcon size={10} /> {t.createUploadBtn}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {carouselSlides.map((sl, idx) => (
                      <button
                        key={sl.id}
                        type="button"
                        onClick={() => setActiveSlideIdx(idx)}
                        className={`relative shrink-0 w-10 h-12 rounded-lg overflow-hidden border cursor-pointer ${
                          activeSlideIdx === idx ? 'border-[#25F4EE] ring-2 ring-[#25F4EE]/40' : 'border-white/20'
                        }`}
                      >
                        <img
                          src={sl.imageUrl}
                          alt={sl.caption}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-0 inset-x-0 bg-black/75 text-[8px] font-mono-num text-center">
                          {sl.durationSec}s
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : !cameraActive ? (
                <div className="pointer-events-auto rounded-2xl bg-black/65 backdrop-blur-md border border-white/15 p-3 text-white flex items-center justify-between gap-3 mr-12">
                  <div className="min-w-0">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      {permBannerDenied ? (
                        <AlertCircle size={13} className="text-[#FFD166] shrink-0" />
                      ) : (
                        <Camera size={13} className="text-[#25F4EE] shrink-0" />
                      )}
                      <span className="truncate">{t.permCamMicTitle}</span>
                    </div>
                    <p className="text-[11px] text-white/70 line-clamp-2 mt-0.5">
                      {permBannerDenied ? t.permDeniedHint : t.createStudioDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isRequestingMedia}
                    onClick={() => startCamera()}
                    className="shrink-0 min-h-[40px] px-3 py-2 rounded-full bg-gradient-to-r from-[#25F4EE] to-[#0EA5E9] text-[#090612] text-[11px] font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    {t.permGrantBtn}
                  </button>
                </div>
              ) : (
                <div className="self-start inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[11px] text-white">
                  <span className="inline-flex items-center gap-1 text-[#22C55E] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                    {t.permCamGranted}
                  </span>
                  {hasAudioTrack && (
                    <span className="inline-flex items-center gap-1.5 text-white/90">
                      {micMuted ? (
                        <MicOff size={11} className="text-[#EF4444]" />
                      ) : (
                        <Mic size={11} className="text-[#25F4EE]" />
                      )}
                      <span className="w-10 h-1.5 rounded-full bg-white/15 overflow-hidden">
                        <span
                          className="block h-full bg-[#25F4EE] transition-all duration-75"
                          style={{ width: `${micMuted ? 0 : Math.max(8, micLevel)}%` }}
                        />
                      </span>
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Right Floating Tool Rail (Cam/Flip, Mic, Speed, Filters, Timer, Grid, Text, My Videos) */}
            <div className="absolute right-3 top-20 z-[var(--z-controls)] flex flex-col items-center gap-2.5 text-white max-h-[calc(100%-265px)] overflow-y-auto no-scrollbar py-1">
              <button
                type="button"
                onClick={() => (cameraActive ? flipCamera() : startCamera())}
                className="flex flex-col items-center gap-0.5 cursor-pointer group"
              >
                <span className="w-10 h-10 rounded-full feed-glass-pill flex items-center justify-center">
                  {cameraActive ? <SwitchCamera size={18} className="text-[#25F4EE]" /> : <Camera size={18} />}
                </span>
                <span className="text-[10px] font-semibold feed-text-shadow">
                  {cameraActive ? t.permFlipCam : t.createToolCam}
                </span>
              </button>

              {cameraActive && (
                <button
                  type="button"
                  onClick={() => setMirrored((m) => !m)}
                  className="flex flex-col items-center gap-0.5 cursor-pointer group"
                >
                  <span className="w-10 h-10 rounded-full feed-glass-pill flex items-center justify-center">
                    <FlipHorizontal2 size={17} className={mirrored ? 'text-[#25F4EE]' : ''} />
                  </span>
                  <span className="text-[10px] font-semibold feed-text-shadow">{t.createToolFlip}</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleMicMute}
                className="flex flex-col items-center gap-0.5 cursor-pointer group"
              >
                <span className="w-10 h-10 rounded-full feed-glass-pill flex items-center justify-center">
                  {micMuted || !hasAudioTrack ? (
                    <MicOff size={17} className={micMuted ? 'text-[#EF4444]' : 'text-white/85'} />
                  ) : (
                    <Mic size={17} className="text-[#25F4EE]" />
                  )}
                </span>
                <span className="text-[10px] font-semibold feed-text-shadow">
                  {micMuted ? t.permMicMuted : t.permMicOn}
                </span>
              </button>

              <button
                type="button"
                onClick={cycleSpeed}
                className="flex flex-col items-center gap-0.5 cursor-pointer group"
              >
                <span className="w-10 h-10 rounded-full feed-glass-pill flex items-center justify-center">
                  <Gauge size={17} className={speed !== 1 ? 'text-[#25F4EE]' : ''} />
                </span>
                <span className="text-[10px] font-semibold font-mono-num feed-text-shadow">{speed}x</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveDrawer(activeDrawer === 'filters' ? 'none' : 'filters')}
                className="flex flex-col items-center gap-0.5 cursor-pointer group"
              >
                <span className="w-10 h-10 rounded-full feed-glass-pill flex items-center justify-center">
                  <Wand2 size={17} className={filterPreset !== 'Original' ? 'text-[#FFD166]' : ''} />
                </span>
                <span className="text-[10px] font-semibold feed-text-shadow">
                  {t.createToolFilters}
                </span>
              </button>

              <button
                type="button"
                onClick={cycleTimer}
                className="flex flex-col items-center gap-0.5 cursor-pointer group"
              >
                <span className="w-10 h-10 rounded-full feed-glass-pill flex items-center justify-center">
                  <Timer size={17} className={timerSec > 0 ? 'text-[#F23868]' : ''} />
                </span>
                <span className="text-[10px] font-semibold font-mono-num feed-text-shadow">
                  {timerSec === 0 ? t.createToolTimer : `${timerSec}s`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                className="flex flex-col items-center gap-0.5 cursor-pointer group"
              >
                <span className="w-10 h-10 rounded-full feed-glass-pill flex items-center justify-center">
                  <Grid size={17} className={showGrid ? 'text-[#25F4EE]' : ''} />
                </span>
                <span className="text-[10px] font-semibold feed-text-shadow">
                  {t.createToolGrid}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveDrawer(activeDrawer === 'text' ? 'none' : 'text')}
                className="flex flex-col items-center gap-0.5 cursor-pointer group"
              >
                <span className="w-10 h-10 rounded-full feed-glass-pill flex items-center justify-center">
                  <Type size={17} className={textOverlay ? 'text-[#FFD166]' : ''} />
                </span>
                <span className="text-[10px] font-semibold feed-text-shadow">
                  {t.createToolText}
                </span>
              </button>

              {myEditableVideos.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveDrawer(activeDrawer === 'myVideos' ? 'none' : 'myVideos')}
                  className="flex flex-col items-center gap-0.5 cursor-pointer group"
                >
                  <span className="w-10 h-10 rounded-full feed-glass-pill border-[#25F4EE]/45 flex items-center justify-center">
                    <Film size={17} className="text-[#25F4EE]" />
                  </span>
                  <span className="text-[10px] font-semibold feed-text-shadow">
                    {t.editVideoBtn}
                  </span>
                </button>
              )}
            </div>

            {/* Template Overlay Grid when Template tab selected */}
            {captureTab === 'template' && (
              <div className="absolute inset-x-4 top-20 bottom-44 z-[var(--z-fx)] rounded-2xl bg-black/80 backdrop-blur-md border border-white/15 p-4 flex flex-col justify-between overflow-y-auto">
                <div>
                  <h3 className="font-display font-bold text-sm text-white">
                    {t.createQuickTemplatesTitle}
                  </h3>
                  <p className="text-[11px] text-white/70 mt-0.5">
                    {t.createQuickTemplatesSub}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5 my-3">
                  {CREATOR_TEMPLATES.map((tpl) => {
                    const tplTitle = t[tpl.titleKey];
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyTemplate(tpl)}
                        className="relative aspect-[4/3] rounded-xl overflow-hidden border border-white/20 text-left cursor-pointer group"
                      >
                        <img
                          src={getGenreCoverUrl(tpl.genre)}
                          alt={tplTitle}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
                        <div className="absolute bottom-2 inset-x-2 text-white">
                          <div className="text-xs font-bold leading-tight">{tplTitle}</div>
                          <div className="text-[10px] text-[#25F4EE]">
                            {translateFilterPreset(tpl.filter, t)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Inline Drawers (Sound / Filters / Text / My Videos) */}
            {activeDrawer !== 'none' && (
              <div className="absolute inset-x-3 bottom-44 z-[var(--z-drawer)] rounded-2xl lg-dark border border-white/15 p-3.5 text-white space-y-2.5 shadow-2xl">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold">
                    {activeDrawer === 'sound' && t.createSelectSound}
                    {activeDrawer === 'filters' && t.createFilterLabel}
                    {activeDrawer === 'text' && t.createOverlayLabel}
                    {activeDrawer === 'myVideos' &&
                      formatT(t.createEditMyVideos, { count: myEditableVideos.length })}
                  </span>
                  <div className="flex items-center gap-2">
                    {activeDrawer === 'sound' && (
                      <button
                        type="button"
                        onClick={() => setIsSoundPreviewing((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#25F4EE]/15 border border-[#25F4EE]/40 text-[#25F4EE] text-[11px] font-bold cursor-pointer"
                      >
                        {isSoundPreviewing ? <VolumeX size={12} /> : <Volume2 size={12} />}
                        <span>{isSoundPreviewing ? t.permStopSound : t.permSoundPreview}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveDrawer('none')}
                      className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>

                {activeDrawer === 'sound' && (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {MUSIC_TRACKS.map((track) => (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => {
                          setSelectedSoundId(track.id);
                          setIsSoundPreviewing(true);
                        }}
                        className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between text-left text-xs cursor-pointer ${
                          track.id === selectedSoundId
                            ? 'bg-[#25F4EE]/20 text-[#25F4EE] font-bold'
                            : 'bg-white/5 text-white hover:bg-white/10'
                        }`}
                      >
                        <span className="truncate">
                          {track.title} â€” {track.artist}
                        </span>
                        <span className="font-mono-num text-[10px] opacity-80 shrink-0">
                          {track.durationSec}s
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {activeDrawer === 'filters' && (
                  <div className="flex flex-wrap gap-1.5">
                    {FILTER_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setFilterPreset(preset)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                          filterPreset === preset
                            ? 'bg-[#F23868] text-white'
                            : 'bg-white/10 text-white/80'
                        }`}
                      >
                        {translateFilterPreset(preset, t)}
                      </button>
                    ))}
                  </div>
                )}

                {activeDrawer === 'text' && (
                  <input
                    type="text"
                    value={textOverlay}
                    onChange={(e) => setTextOverlay(e.target.value)}
                    placeholder={t.createOverlayPlaceholder}
                    className="w-full px-3 py-2.5 rounded-xl bg-black/60 border border-white/20 text-xs text-white focus:outline-none focus:border-[#25F4EE]"
                  />
                )}

                {activeDrawer === 'myVideos' && (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {myEditableVideos.map((post) => (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => loadPostIntoEditor(post)}
                        className="w-full p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <img
                          src={getGenreCoverUrl(post.genreKey)}
                          alt={post.caption}
                          referrerPolicy="no-referrer"
                          className="w-10 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {post.caption}
                          </div>
                          <div className="text-[10px] text-white/65">
                            {post.isDraft ? t.profileDraftsTab : t.profilePublished} Â· {post.durationSec}s
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[#25F4EE]/20 text-[#25F4EE] text-[10px] font-bold shrink-0">
                          {t.editVideoBtn}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Bottom Capture Deck */}
            <div className="absolute bottom-0 inset-x-0 z-[var(--z-controls)] pb-[max(18px,env(safe-area-inset-bottom))] pt-4 px-5 flex flex-col items-center gap-3 text-white">
              {/* Duration Selector */}
              <div className="flex items-center gap-3 text-xs font-bold">
                {([60, 30, 15] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setDurationLimit(d);
                      setTrimEnd(d);
                    }}
                    className={`min-h-[32px] px-3 py-1 rounded-full font-mono-num transition-colors cursor-pointer ${
                      durationLimit === d
                        ? 'bg-white/25 text-white'
                        : 'text-white/60 hover:text-white'
                    }`}
                  >
                    {d}s
                  </button>
                ))}
              </div>

              {/* Capture Row: Sample â€” Red Shutter â€” Upload */}
              <div className="w-full flex items-center justify-around">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setSelectedVideoUrl(DEMO_VIDEO_URL);
                    setPreviewPlaying(true);
                    setStep(2);
                  }}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center">
                    <Sparkles size={18} className="text-[#FFD166]" />
                  </span>
                  <span className="text-[11px] font-semibold">{t.createSampleBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCaptureClick}
                  aria-label={isRecording ? t.createStopRecord : t.createRecordClip}
                  className="w-20 h-20 rounded-full border-4 border-white/90 p-1.5 flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                >
                  <span
                    className={`transition-all ${
                      isRecording
                        ? 'w-8 h-8 rounded-lg bg-[#EF4444]'
                        : 'w-full h-full rounded-full bg-[#F23868]'
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center">
                    <Upload size={18} />
                  </span>
                  <span className="text-[11px] font-semibold">{t.createUploadBtn}</span>
                </button>
              </div>

              {/* Bottom Mode Tabs: Camera | Template | LIVE */}
              <div className="flex items-center gap-6 text-xs font-bold pt-1">
                <button
                  type="button"
                  onClick={() => setCaptureTab('camera')}
                  className={`min-h-[32px] pb-1 border-b-2 transition-colors cursor-pointer ${
                    captureTab === 'camera'
                      ? 'border-white text-white'
                      : 'border-transparent text-white/60 hover:text-white'
                  }`}
                >
                  {t.createCameraBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setCaptureTab('template')}
                  className={`min-h-[32px] pb-1 border-b-2 transition-colors cursor-pointer ${
                    captureTab === 'template'
                      ? 'border-white text-white'
                      : 'border-transparent text-white/60 hover:text-white'
                  }`}
                >
                  {t.createTemplateBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsSoundPreviewing(false);
                    stopSoundtrackPreview();
                    stopCamera();
                    onNavigate({ name: 'GoLivePreview' });
                  }}
                  className="min-h-[32px] pb-1 border-b-2 border-transparent text-white/80 hover:text-[#F23868] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Radio size={12} className="text-[#F23868]" /> {t.live}
                </button>
              </div>
            </div>
          </div>

          {/* Desktop Companion Panel */}
          <div className="hidden lg:flex flex-col w-80 rounded-3xl lg-dark p-5 text-white space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold">{t.createStudioLabel}</h2>
              <p className="text-xs text-white/65 mt-1">{t.createStudioDesc}</p>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-2 border-b border-white/10">
                <span className="text-white/60">{t.createSoundLabel}</span>
                <span className="font-semibold text-[#25F4EE] truncate max-w-[150px]">{selectedTrack.title}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/10">
                <span className="text-white/60">{t.createFilterLabel}</span>
                <span className="font-semibold">{translateFilterPreset(filterPreset, t)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/10">
                <span className="text-white/60">{t.createClipLimit}</span>
                <span className="font-mono-num font-semibold">{durationLimit}s</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => (cameraActive ? stopCamera() : startCamera())}
              className="w-full py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Camera size={14} />{' '}
              {cameraActive ? t.createDisableCam : t.createEnableCam}
            </button>
            {myEditableVideos.length > 0 && (
              <button
                type="button"
                onClick={() => loadPostIntoEditor(myEditableVideos[0])}
                className="w-full py-2.5 rounded-full bg-[#25F4EE]/15 border border-[#25F4EE]/35 text-[#25F4EE] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Film size={14} />{' '}
                {formatT(t.createEditMyVideos, { count: myEditableVideos.length })}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setSelectedVideoUrl(DEMO_VIDEO_URL);
                setPreviewPlaying(true);
                setStep(2);
                void runInlineAiAutoEdit();
              }}
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#25F4EE]/20 to-[#9B5DE5]/25 border border-[#25F4EE]/45 text-[#25F4EE] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles size={14} /> {t.aiAutoEditBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setSelectedVideoUrl(DEMO_VIDEO_URL);
                setPreviewPlaying(true);
                setStep(2);
              }}
              className="w-full py-2.5 rounded-full bg-[#F23868] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play size={14} /> {t.createContinueEditor} â†’
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: EDIT SHORT (DARK LIQUID GLASS WORKSPACE + RELIABLE VIDEO PLAYBACK) */}
      {step === 2 && (
        <div className="w-full h-full overflow-y-auto px-3 sm:px-4 pt-[max(16px,env(safe-area-inset-top))] pb-24 bg-[radial-gradient(circle_at_20%_0%,rgba(242,56,104,0.16),transparent_42%),radial-gradient(circle_at_85%_15%,rgba(179,136,255,0.16),transparent_45%),linear-gradient(180deg,#090612_0%,#10091D_55%,#090612_100%)]">
          <div className="max-w-5xl mx-auto space-y-4">
            <div className="flex items-center justify-between gap-2 text-white">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsSoundPreviewing(false);
                    setStep(1);
                  }}
                  aria-label={t.back}
                  className="w-10 h-10 rounded-full lg-floating bg-white/10 border border-white/15 flex items-center justify-center cursor-pointer btn-3d"
                >
                  <ArrowLeft size={17} />
                </button>
                <button
                  type="button"
                  onClick={requestExitStudio}
                  aria-label={t.createDiscardAria}
                  className="w-10 h-10 rounded-full lg-floating bg-white/10 border border-white/15 flex items-center justify-center cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="text-center min-w-0">
                <span className="font-display font-extrabold text-sm sm:text-base truncate block">
                  {t.createStep2}
                </span>
                <div className="text-[11px] text-[#25F4EE] font-mono-num">
                  {t.createStep2Of3} Â· {trimEnd - trimStart}s @ {speed}x
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('button3d', preferences.hapticsEnabled);
                  setIsSoundPreviewing(false);
                  setStep(3);
                }}
                className="min-h-[40px] px-4 sm:px-5 py-2 rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-xs font-extrabold cursor-pointer btn-3d shadow-lg shrink-0"
              >
                {t.createNextStep} â†’
              </button>
            </div>

            {/* Created Videos / Drafts Switcher inside Edit Short */}
            {myEditableVideos.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <span className="text-[11px] font-bold text-white/70 shrink-0">
                  {formatT(t.createEditMyVideos, { count: myEditableVideos.length })}:
                </span>
                {myEditableVideos.slice(0, 6).map((post) => {
                  const isEditingThis = editingPostId === post.id;
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => loadPostIntoEditor(post)}
                      className={`shrink-0 min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border cursor-pointer transition-colors ${
                        isEditingThis
                          ? 'bg-[#25F4EE]/20 border-[#25F4EE] text-[#25F4EE]'
                          : 'bg-white/5 border-white/15 text-white/80 hover:bg-white/10'
                      }`}
                    >
                      <Film size={12} />
                      <span className="max-w-[140px] truncate">{post.caption}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-[360px_1fr] gap-5 items-start">
              {/* Reliable Video / Carousel / Duet Preview Canvas */}
              <div className="space-y-2.5">
                <div
                  className={`relative w-full mx-auto rounded-3xl overflow-hidden bg-black border border-white/20 shadow-[0_24px_60px_rgba(242,56,104,0.22)] card-3d ${
                    aspectRatio === '9:16'
                      ? 'aspect-[9/16] max-h-[520px]'
                      : aspectRatio === '1:1'
                        ? 'aspect-square max-h-[360px]'
                        : 'aspect-video max-h-[240px]'
                  }`}
                >
                  {creationMode === 'carousel' ? (
                    <img
                      src={carouselSlides[activeSlideIdx]?.imageUrl ?? CURATED_PHOTO_PRESETS[0].imageUrl}
                      alt={carouselSlides[activeSlideIdx]?.caption ?? 'Carousel slide'}
                      referrerPolicy="no-referrer"
                      onClick={() => setPreviewPlaying((p) => !p)}
                      className={`w-full h-full object-cover cursor-pointer transition-all duration-500 ${
                        carouselTransition === 'zoom' ? 'scale-105' : ''
                      } ${compareOriginal ? '' : getFilterCssClass(filterPreset)}`}
                    />
                  ) : creationMode === 'duet' && duetSourcePost ? (
                    <div
                      className={`w-full h-full grid ${
                        duetLayout === 'split-v' ? 'grid-rows-2' : 'grid-cols-2'
                      }`}
                    >
                      <video
                        key={selectedVideoUrl}
                        ref={previewVideoRef}
                        src={selectedVideoUrl}
                        poster={getGenreCoverUrl(genreKey)}
                        autoPlay
                        loop
                        muted={previewMuted}
                        playsInline
                        preload="auto"
                        onClick={() => setPreviewPlaying((p) => !p)}
                        className={`w-full h-full object-cover cursor-pointer ${
                          compareOriginal ? '' : getFilterCssClass(filterPreset)
                        }`}
                      />
                      <div className="relative w-full h-full overflow-hidden border-l border-white/20">
                        <img
                          src={getGenreCoverUrl(duetSourcePost.genreKey)}
                          alt={duetSourcePost.creatorDisplayName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-10 left-2 px-2 py-0.5 rounded-full bg-black/70 text-[10px] font-bold text-[#25F4EE]">
                          @{duetSourcePost.creatorUsername}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <video
                      key={selectedVideoUrl}
                      ref={previewVideoRef}
                      src={selectedVideoUrl}
                      poster={getGenreCoverUrl(genreKey)}
                      autoPlay
                      loop
                      muted={previewMuted}
                      playsInline
                      preload="auto"
                      onClick={() => setPreviewPlaying((p) => !p)}
                      onLoadedData={(e) => {
                        const vid = e.currentTarget;
                        vid.playbackRate = speed;
                        if (trimStart > 0 && Number.isFinite(vid.duration) && vid.duration > trimStart) {
                          vid.currentTime = trimStart;
                        }
                        if (previewPlaying) {
                          vid.play().catch(() => {});
                        }
                      }}
                      onTimeUpdate={(e) => {
                        const vid = e.currentTarget;
                        const clipDur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : trimEnd;
                        const effectiveEnd = Math.min(trimEnd, clipDur);
                        if (vid.currentTime < trimStart) {
                          vid.currentTime = trimStart;
                        } else if (effectiveEnd > trimStart + 1 && vid.currentTime >= effectiveEnd) {
                          vid.currentTime = trimStart;
                        }
                        const span = Math.max(1, effectiveEnd - trimStart);
                        setPreviewProgressPct(
                          Math.min(100, Math.max(0, Math.round(((vid.currentTime - trimStart) / span) * 100)))
                        );
                      }}
                      onError={() => {
                        if (selectedVideoUrl !== DEMO_VIDEO_URL) {
                          setSelectedVideoUrl(DEMO_VIDEO_URL);
                          showMessage(t.createVideoFallbackNotice);
                        }
                      }}
                      className={`w-full h-full object-cover cursor-pointer ${
                        compareOriginal ? '' : getFilterCssClass(filterPreset)
                      }`}
                    />
                  )}

                  <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/65 via-transparent to-black/35" />

                  {!previewPlaying && (
                    <button
                      type="button"
                      onClick={() => setPreviewPlaying(true)}
                      aria-label="Play preview"
                      className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-black/60 backdrop-blur-md border border-white/30 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Play size={24} className="ml-0.5" fill="currentColor" />
                    </button>
                  )}

                {textOverlay && (
                  <div className="absolute inset-x-4 top-1/3 flex justify-center pointer-events-none">
                    <span className="px-4 py-2 rounded-2xl glass-3d bg-black/65 text-white font-display font-bold text-lg text-center border border-white/25 shadow-xl">
                      {textOverlay}
                    </span>
                  </div>
                )}

                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 text-[11px] text-white">
                  <button
                    type="button"
                    onClick={() => setIsSoundPreviewing((s) => !s)}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-full glass-3d bg-black/65 border border-white/15 font-bold cursor-pointer max-w-[68%]"
                  >
                    <Music size={12} className={`text-[#25F4EE] shrink-0 ${isSoundPreviewing ? 'animate-spin-slow' : ''}`} />
                    <span className="truncate">{selectedTrack.title}</span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewPlaying((p) => !p)}
                      aria-label={previewPlaying ? 'Pause' : 'Play'}
                      className="w-9 h-9 rounded-full glass-3d bg-black/65 border border-white/15 flex items-center justify-center cursor-pointer"
                    >
                      {previewPlaying ? <Pause size={14} /> : <Play size={14} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMuted((m) => !m)}
                      aria-label={previewMuted ? 'Unmute' : 'Mute'}
                      className="w-9 h-9 rounded-full glass-3d bg-black/65 border border-white/15 flex items-center justify-center cursor-pointer"
                    >
                      {previewMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                    </button>
                  </div>
                </div>

                <div className="absolute bottom-3.5 inset-x-3 flex items-center justify-between text-xs text-white pointer-events-none">
                  <span className="font-semibold drop-shadow">
                    {translateFilterPreset(filterPreset, t)}
                  </span>
                  <span className="font-mono-num font-bold text-[#25F4EE] drop-shadow">
                    {trimEnd - trimStart}s Â· {speed}x
                  </span>
                </div>

                {/* Playback Progress Strip */}
                <div className="absolute bottom-0 inset-x-0 h-1 bg-white/15">
                  <div
                    className="h-full bg-gradient-to-r from-[#F23868] to-[#25F4EE] transition-all duration-150"
                    style={{ width: `${previewProgressPct}%` }}
                  />
                </div>
                </div>

                {/* Aspect Ratio & Before/After Compare Bar */}
                <div className="flex items-center justify-between gap-2 px-2 py-2 rounded-2xl bg-black/50 border border-white/15 text-white">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-bold text-white/60 mr-1">
                      {t.createAspectRatioLabel}:
                    </span>
                    {(['9:16', '1:1', '16:9'] as const).map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        onClick={() => setAspectRatio(ratio)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-mono-num font-bold cursor-pointer border ${
                          aspectRatio === ratio
                            ? 'border-[#25F4EE] bg-[#25F4EE]/20 text-[#25F4EE]'
                            : 'border-white/15 text-white/70'
                        }`}
                      >
                        {ratio}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCompareOriginal((v) => !v)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer border ${
                      compareOriginal
                        ? 'border-[#FFD166] bg-[#FFD166]/20 text-[#FFD166]'
                        : 'border-white/15 text-white/80'
                    }`}
                  >
                    <Columns size={11} />
                    <span>{t.createCompareToggle}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-3xl lg-dark p-5 space-y-5 text-white shadow-2xl">
                {/* Photo Carousel Slide Editor when in Carousel mode */}
                {creationMode === 'carousel' && (
                  <div className="p-4 rounded-2xl bg-black/45 border border-[#25F4EE]/35 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#25F4EE] flex items-center gap-1.5">
                        <Layers size={14} /> {formatT(t.carouselSlidesTitle, { count: carouselSlides.length })}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(['slide', 'fade', 'zoom'] as const).map((tr) => (
                          <button
                            key={tr}
                            type="button"
                            onClick={() => setCarouselTransition(tr)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold capitalize cursor-pointer border ${
                              carouselTransition === tr
                                ? 'border-[#F23868] bg-[#F23868]/20 text-white'
                                : 'border-white/15 text-white/70'
                            }`}
                          >
                            {tr}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => photoInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-full bg-[#25F4EE]/20 text-[#25F4EE] text-[10px] font-bold cursor-pointer"
                        >
                          + {t.carouselAddSlideBtn}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                      {carouselSlides.map((sl, idx) => (
                        <div
                          key={sl.id}
                          onClick={() => setActiveSlideIdx(idx)}
                          className={`p-2 rounded-xl border flex items-center gap-2.5 cursor-pointer ${
                            activeSlideIdx === idx ? 'border-[#25F4EE] bg-[#25F4EE]/10' : 'border-white/15 bg-black/40'
                          }`}
                        >
                          <img
                            src={sl.imageUrl}
                            alt={sl.caption}
                            referrerPolicy="no-referrer"
                            className="w-10 h-12 rounded-lg object-cover shrink-0"
                          />
                          <input
                            type="text"
                            value={sl.caption}
                            onChange={(e) =>
                              setCarouselSlides((prev) =>
                                prev.map((item) =>
                                  item.id === sl.id ? { ...item, caption: e.target.value } : item
                                )
                              )
                            }
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                          />
                          <select
                            value={sl.durationSec}
                            onChange={(e) =>
                              setCarouselSlides((prev) =>
                                prev.map((item) =>
                                  item.id === sl.id
                                    ? { ...item, durationSec: Number(e.target.value) as 2 | 3 | 4 | 5 }
                                    : item
                                )
                              )
                            }
                            className="px-2 py-1.5 rounded-lg bg-black/60 border border-white/15 text-xs font-mono-num text-white"
                          >
                            {[2, 3, 4, 5].map((sec) => (
                              <option key={sec} value={sec}>
                                {sec}s
                              </option>
                            ))}
                          </select>
                          {carouselSlides.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCarouselSlides((prev) => prev.filter((item) => item.id !== sl.id));
                                setActiveSlideIdx(0);
                              }}
                              className="w-7 h-7 rounded-lg bg-white/10 hover:bg-[#EF4444]/30 flex items-center justify-center text-white/75 cursor-pointer shrink-0"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {/* AVYRA AI Auto Edit, Captions & Tailored Design Studio Card */}
                <div className="p-4 rounded-2xl lg-crystal bg-gradient-to-br from-[#25F4EE]/12 via-[#19122B]/85 to-[#9B5DE5]/18 border border-[#25F4EE]/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[#25F4EE] flex items-center gap-1.5">
                        <Sparkles size={14} className="text-[#FFD166]" /> {t.aiStudioTitle}
                      </div>
                      <p className="text-[11px] text-white/75 mt-0.5">{t.aiCreateBarSub}</p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {preAiSnapshotRef.current && (
                        <button
                          type="button"
                          onClick={restorePreAiEdits}
                          className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold cursor-pointer"
                        >
                          <RotateCcw size={12} /> {t.aiRestoreBtn}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setIsSoundPreviewing(false);
                          stopSoundtrackPreview();
                          onNavigate({
                            name: 'AiStudio',
                            initialTab: 'auto-edit',
                            prefillPostId: editingPostId ?? undefined,
                          });
                        }}
                        className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-bold text-white cursor-pointer"
                      >
                        <Sparkles size={12} className="text-[#25F4EE]" /> Studio
                      </button>
                      <button
                        type="button"
                        disabled={aiAnalyzing}
                        onClick={runInlineAiAutoEdit}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-full bg-gradient-to-r from-[#25F4EE] to-[#9B5DE5] text-[#090612] text-xs font-extrabold cursor-pointer btn-3d disabled:opacity-60"
                      >
                        {aiAnalyzing ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />}
                        <span>{aiAnalyzing ? t.aiAnalyzingVideoBtn : t.aiAutoEditBtn}</span>
                      </button>
                    </div>
                  </div>

                  {/* Quick Inline AI Captions & Hook Generator Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={aiAnalyzing}
                      onClick={() => void runInlineAiCaptionsAndHooks('captions')}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-full bg-black/45 border border-[#25F4EE]/35 hover:border-[#25F4EE] text-[11px] font-bold text-[#25F4EE] cursor-pointer disabled:opacity-60"
                    >
                      <Type size={12} />
                      <span>{aiAnalyzing ? t.createAiGenerating : t.createAiCaptionsBtn}</span>
                    </button>
                    <button
                      type="button"
                      disabled={aiAnalyzing}
                      onClick={() => void runInlineAiCaptionsAndHooks('hooks')}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-full bg-black/45 border border-[#FFD166]/35 hover:border-[#FFD166] text-[11px] font-bold text-[#FFD166] cursor-pointer disabled:opacity-60"
                    >
                      <Sparkles size={12} />
                      <span>{aiAnalyzing ? t.createAiGenerating : t.createAiHooksBtn}</span>
                    </button>
                  </div>

                  {aiError && (
                    <div className="p-3 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#FF9AA2] flex items-center justify-between gap-2">
                      <span>{aiError}</span>
                      <button
                        type="button"
                        onClick={runInlineAiAutoEdit}
                        className="px-3 py-1 rounded-full bg-white/15 text-white font-bold text-[11px] shrink-0 cursor-pointer"
                      >
                        {t.aiRetryBtn}
                      </button>
                    </div>
                  )}

                  {aiResult && (
                    <div className="space-y-3 pt-1">
                      <div className="p-3 rounded-xl bg-black/45 border border-white/10 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-[#FFD166]">{t.aiDetectedContentLabel}</span>
                          <span className="font-mono-num text-[#25F4EE]">{aiResult.recommendedFormat}</span>
                        </div>
                        <p className="text-xs text-white/90 leading-relaxed">{aiResult.summary}</p>
                        {aiResult.transcriptSummary && (
                          <div className="text-[11px] text-white/70">
                            <strong>{t.aiTranscriptLabel}:</strong> {aiResult.transcriptSummary}
                          </div>
                        )}
                        {aiResult.pausesOrRepeatsNote && (
                          <div className="text-[11px] text-[#25F4EE]/90">
                            <strong>{t.aiCutNoteLabel}:</strong> {aiResult.pausesOrRepeatsNote}
                          </div>
                        )}
                      </div>

                      {/* Editable AI Scene & Highlight Timeline Chips */}
                      {aiResult.scenes.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-bold text-white/75 flex items-center justify-between">
                            <span>{t.aiEditableScenesLabel}</span>
                            <span className="text-white/55 font-normal">{t.aiTapSceneHint}</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {aiResult.scenes.map((sc) => {
                              const isExcluded = excludedSceneIds.includes(sc.id) || !sc.keep;
                              return (
                                <button
                                  key={sc.id}
                                  type="button"
                                  onClick={() => {
                                    setTrimStart(sc.startSec);
                                    setTrimEnd(Math.min(durationLimit, Math.max(sc.startSec + 3, sc.endSec)));
                                    if (previewVideoRef.current) {
                                      previewVideoRef.current.currentTime = sc.startSec;
                                    }
                                    setExcludedSceneIds((prev) =>
                                      prev.includes(sc.id)
                                        ? prev.filter((id) => id !== sc.id)
                                        : [...prev, sc.id]
                                    );
                                  }}
                                  className={`px-2.5 py-1.5 rounded-xl border text-left text-[11px] cursor-pointer transition-colors ${
                                    isExcluded
                                      ? 'border-white/10 bg-black/30 text-white/45 line-through'
                                      : 'border-[#25F4EE]/45 bg-[#25F4EE]/15 text-white'
                                  }`}
                                >
                                  <span className="font-mono-num text-[#FFD166] mr-1">
                                    {sc.startSec}â€“{sc.endSec}s
                                  </span>
                                  <span className="font-bold">{sc.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* AI Content-Aware Design Suggestions */}
                  {aiDesigns.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-white/80 flex items-center gap-1.5">
                          <Palette size={12} className="text-[#FF7B54]" /> {t.aiDesignSuggestionsLabel}
                        </span>
                        <button
                          type="button"
                          disabled={aiAnalyzing}
                          onClick={runMoreAiDesigns}
                          className="text-[11px] font-bold text-[#25F4EE] hover:underline cursor-pointer disabled:opacity-50"
                        >
                          {t.aiRegenerateDesignsBtn}
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {aiDesigns.map((design) => {
                          const isSelected = activeAiDesignId === design.id;
                          return (
                            <button
                              key={design.id}
                              type="button"
                              onClick={() => applyAiDesignSuggestion(design)}
                              className={`p-3 rounded-xl border text-left space-y-1.5 cursor-pointer transition-all ${
                                isSelected
                                  ? 'border-[#FFD166] bg-[#FFD166]/15 shadow-lg'
                                  : 'border-white/15 bg-black/45 hover:border-[#25F4EE]/55'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-extrabold text-white truncate">
                                  {design.styleName}
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  {design.palette.map((hex, i) => (
                                    <span
                                      key={i}
                                      className="w-2.5 h-2.5 rounded-full border border-white/30"
                                      style={{ backgroundColor: hex }}
                                    />
                                  ))}
                                </div>
                              </div>
                              <p className="text-[10px] text-white/75 line-clamp-2">{design.reason}</p>
                              <div className="flex items-center justify-between text-[10px] text-[#25F4EE] font-semibold">
                                <span className="truncate">
                                  {translateFilterPreset(design.filterPreset, t)} Â· {design.speed}x
                                </span>
                                <span className="text-[#FFD166] shrink-0">
                                  {isSelected ? t.aiAppliedBadge : t.aiApplyBtn}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Visual LUT Preset Cards */}
                <div className="space-y-2.5">
                  <label className="text-xs font-bold text-white/80 flex items-center gap-1.5">
                    <Sparkles size={14} className="text-[#FFD166]" /> {t.createFilterLabel}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 scene-3d">
                    {FILTER_PRESETS.map((preset) => {
                      const active = filterPreset === preset;
                      const presetLabel = translateFilterPreset(preset, t);
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            triggerHaptic('tap', preferences.hapticsEnabled);
                            setFilterPreset(preset);
                          }}
                          className={`rounded-2xl overflow-hidden border text-left cursor-pointer transition-all card-3d ${
                            active
                              ? 'border-[#F23868] ring-2 ring-[#F23868]/40'
                              : 'border-white/15 bg-black/40 opacity-85 hover:opacity-100'
                          }`}
                        >
                          <div className="h-10 w-full overflow-hidden">
                            <img
                              src={getGenreCoverUrl(genreKey)}
                              alt={presetLabel}
                              referrerPolicy="no-referrer"
                              className={`w-full h-full object-cover ${getFilterCssClass(preset)}`}
                            />
                          </div>
                          <div className="px-2 py-1.5 text-[10px] font-bold truncate text-center">
                            {presetLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Speed & Sticker Overlay */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-white/80 flex items-center gap-1.5">
                      <Sliders size={14} className="text-[#25F4EE]" /> {t.createSpeedLabel}
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {([0.5, 1, 1.5, 2] as const).map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => {
                            triggerHaptic('tap', preferences.hapticsEnabled);
                            setSpeed(sp);
                          }}
                          className={`min-h-[40px] py-2 rounded-xl text-xs font-bold font-mono-num border cursor-pointer btn-3d ${
                            speed === sp
                              ? 'border-[#F23868] bg-[#F23868]/25 text-white'
                              : 'border-white/15 bg-black/40 text-white/75'
                          }`}
                        >
                          {sp}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-white/80 flex items-center gap-1.5">
                      <Type size={14} className="text-[#FFD166]" /> {t.createOverlayLabel}
                    </label>
                    <input
                      type="text"
                      value={textOverlay}
                      onChange={(e) => setTextOverlay(e.target.value)}
                      placeholder={t.createOverlayExample}
                      className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-[#F23868]"
                    />
                  </div>
                </div>

                {/* Timeline Trim Visualizer */}
                <div className="p-3.5 rounded-2xl bg-black/45 border border-white/15 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white/85 flex items-center gap-1.5">
                      <Scissors size={13} className="text-[#F23868]" /> {t.createTrimLabel}
                    </span>
                    <span className="font-mono-num text-[#25F4EE] font-bold">
                      {trimStart}s â†’ {trimEnd}s ({trimEnd - trimStart}s)
                    </span>
                  </div>
                  <div className="relative h-6 rounded-xl bg-white/5 border border-white/10 overflow-hidden">
                    <div
                      className="absolute inset-y-0 bg-gradient-to-r from-[#F23868]/60 to-[#25F4EE]/60 border-x-2 border-white transition-all"
                      style={{
                        left: `${Math.round((trimStart / durationLimit) * 100)}%`,
                        width: `${Math.max(12, Math.round(((trimEnd - trimStart) / durationLimit) * 100))}%`,
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-white/65">
                        {formatT(t.createTrimIn, { sec: trimStart })}
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={10}
                        value={trimStart}
                        onChange={(e) => setTrimStart(Math.min(Number(e.target.value), trimEnd - 3))}
                        className="w-full mt-1 accent-[#F23868]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-white/65">
                        {formatT(t.createTrimOut, { sec: trimEnd })}
                      </label>
                      <input
                        type="range"
                        min={5}
                        max={durationLimit}
                        value={trimEnd}
                        onChange={(e) => setTrimEnd(Math.max(Number(e.target.value), trimStart + 3))}
                        className="w-full mt-1 accent-[#25F4EE]"
                      />
                    </div>
                  </div>
                </div>

                {/* Soundtrack Picker + Real Audio Preview */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-bold text-white/80 flex items-center gap-1.5">
                      <Music size={14} className="text-[#25F4EE]" /> {t.createSoundLabel}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsSoundPreviewing((v) => !v)}
                        className="inline-flex items-center gap-1 min-h-[32px] px-3 py-1 rounded-full bg-[#25F4EE]/15 border border-[#25F4EE]/40 text-[#25F4EE] text-[11px] font-bold cursor-pointer"
                      >
                        {isSoundPreviewing ? <VolumeX size={12} /> : <Volume2 size={12} />}
                        <span>{isSoundPreviewing ? t.permStopSound : t.permSoundPreview}</span>
                      </button>
                      <span className="font-mono-num text-[#25F4EE] font-bold">{soundMix}%</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={soundMix}
                    onChange={(e) => setSoundMix(Number(e.target.value))}
                    className="w-full accent-[#25F4EE]"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                    {MUSIC_TRACKS.map((track) => {
                      const active = track.id === selectedSoundId;
                      return (
                        <button
                          key={track.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic('tap', preferences.hapticsEnabled);
                            setSelectedSoundId(track.id);
                            setIsSoundPreviewing(true);
                          }}
                          className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer card-3d ${
                            active
                              ? 'border-[#25F4EE] bg-[#25F4EE]/15'
                              : 'border-white/15 bg-black/40'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">{track.title}</div>
                            <div className="text-[11px] text-white/65 truncate">{track.artist}</div>
                          </div>
                          {active && <Check size={14} className="text-[#25F4EE] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: PUBLISH PAGE */}
      {step === 3 && (
        <div className="w-full h-full overflow-y-auto px-3 sm:px-4 pt-[max(16px,env(safe-area-inset-top))] pb-24 bg-[radial-gradient(circle_at_20%_0%,rgba(242,56,104,0.16),transparent_42%),radial-gradient(circle_at_85%_15%,rgba(179,136,255,0.16),transparent_45%),linear-gradient(180deg,#090612_0%,#10091D_55%,#090612_100%)]">
          <div className="max-w-3xl mx-auto rounded-3xl lg-dark p-5 sm:p-6 space-y-5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  aria-label={t.back}
                  className="w-10 h-10 rounded-full glass-3d bg-white/10 border border-white/15 flex items-center justify-center cursor-pointer btn-3d"
                >
                  <ArrowLeft size={17} />
                </button>
                <button
                  type="button"
                  onClick={requestExitStudio}
                  aria-label={t.createClosePublishAria}
                  className="w-10 h-10 rounded-full glass-3d bg-white/10 border border-white/15 flex items-center justify-center cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <h2 className="font-display text-base sm:text-lg font-extrabold">{t.createStep3}</h2>
              <span className="text-xs text-[#25F4EE] font-mono-num font-bold">
                {trimEnd - trimStart}s
              </span>
            </div>

            <div className="flex items-center gap-4 p-4 rounded-2xl bg-black/40 border border-white/10">
              <div className="relative shrink-0">
                {creationMode === 'carousel' && carouselSlides[0] ? (
                  <img
                    src={carouselSlides[0].imageUrl}
                    alt="Carousel cover"
                    referrerPolicy="no-referrer"
                    className={`w-20 h-28 rounded-2xl object-cover border border-white/20 ${getFilterCssClass(filterPreset)}`}
                  />
                ) : (
                  <video
                    key={selectedVideoUrl}
                    src={selectedVideoUrl}
                    poster={getGenreCoverUrl(genreKey)}
                    muted
                    playsInline
                    preload="metadata"
                    className={`w-20 h-28 rounded-2xl object-cover border border-white/20 ${getFilterCssClass(filterPreset)}`}
                  />
                )}
                {isTemporary && (
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-[#FFD166] text-[#090612] text-[9px] font-black">
                    24H
                  </span>
                )}
              </div>
              <div className="flex-1 space-y-2 min-w-0">
                <div className="text-xs font-semibold text-[#25F4EE] flex items-center gap-2 flex-wrap">
                  <span>ðŸŽµ {selectedTrack.title}</span>
                  <span>â€¢</span>
                  <span>âœ¨ {translateFilterPreset(filterPreset, t)}</span>
                </div>
                <textarea
                  rows={3}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder={t.createCaptionPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/55 border border-white/15 text-sm text-white focus:outline-none focus:border-[#F23868]"
                />
              </div>
            </div>

            {/* Post Persistence Mode: Permanent Feed Reel vs Temporary 24h Story */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-white/80">
                {t.createLifespanLabel}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap', preferences.hapticsEnabled);
                    setIsTemporary(false);
                  }}
                  className={`p-3.5 rounded-2xl border text-left flex items-start gap-3 cursor-pointer card-3d ${
                    !isTemporary
                      ? 'border-[#25F4EE] bg-[#25F4EE]/15'
                      : 'border-white/15 bg-black/40 opacity-80'
                  }`}
                >
                  <Globe size={18} className="text-[#25F4EE] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-extrabold text-white">
                      {t.createPermanentPost}
                    </div>
                    <div className="text-[11px] text-white/65 mt-0.5">
                      {t.createPermanentDesc}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap', preferences.hapticsEnabled);
                    setIsTemporary(true);
                  }}
                  className={`p-3.5 rounded-2xl border text-left flex items-start gap-3 cursor-pointer card-3d ${
                    isTemporary
                      ? 'border-[#FFD166] bg-[#FFD166]/15'
                      : 'border-white/15 bg-black/40 opacity-80'
                  }`}
                >
                  <Clock size={18} className="text-[#FFD166] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-extrabold text-white">
                      {t.createTemporaryPost}
                    </div>
                    <div className="text-[11px] text-white/65 mt-0.5">
                      {t.createTemporaryDesc}
                    </div>
                  </div>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-white/80">
                {t.discoverTabHashtags}
              </label>
              <input
                type="text"
                value={hashtagsText}
                onChange={(e) => setHashtagsText(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-sm text-white focus:outline-none focus:border-[#F23868]"
              />
              <div className="flex flex-wrap gap-1.5">
                {QUICK_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setHashtagsText((prev) => (prev.includes(tag) ? prev : `${prev} ${tag}`.trim()))
                    }
                    className="min-h-[32px] px-2.5 py-1 rounded-full bg-black/50 border border-white/15 text-xs text-[#25F4EE] font-semibold cursor-pointer"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-white/80 mb-1.5">
                  {t.createGenreCoverLabel}
                </label>
                <select
                  value={genreKey}
                  onChange={(e) => setGenreKey(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-sm text-white"
                >
                  {GENRE_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {translateGenre(g, t)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-white/80 mb-1.5">
                  {t.createVisibilityLabel}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['Public', 'Friends', 'Private'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setVisibility(v)}
                      className={`min-h-[42px] py-2.5 rounded-xl text-xs font-bold border cursor-pointer btn-3d ${
                        visibility === v
                          ? 'border-[#F23868] bg-[#F23868]/25 text-white'
                          : 'border-white/15 bg-black/40 text-white/70'
                      }`}
                    >
                      {translateVisibility(v, t)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center justify-between p-3.5 rounded-2xl bg-black/40 border border-white/15 cursor-pointer">
                <span className="text-xs font-semibold">{t.settingsAllowComments}</span>
                <input
                  type="checkbox"
                  checked={allowComments}
                  onChange={(e) => setAllowComments(e.target.checked)}
                  className="accent-[#F23868]"
                />
              </label>
              <label className="flex items-center justify-between p-3.5 rounded-2xl bg-black/40 border border-white/15 cursor-pointer">
                <span className="text-xs font-semibold">{t.settingsAllowDuets}</span>
                <input
                  type="checkbox"
                  checked={allowDuets}
                  onChange={(e) => setAllowDuets(e.target.checked)}
                  className="accent-[#F23868]"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => handlePublish(true)}
                className="min-h-[44px] px-5 py-2.5 rounded-full glass-3d border border-white/20 bg-white/10 text-xs font-bold text-white cursor-pointer btn-3d"
              >
                {t.createSaveDraft}
              </button>
              <button
                type="button"
                onClick={() => handlePublish(false)}
                className="min-h-[44px] px-6 py-2.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#FF7B54] text-white text-xs font-extrabold shadow-lg cursor-pointer btn-3d"
              >
                {editingPostId
                  ? t.createUpdatePost
                  : isTemporary
                    ? `${t.createPublishStory} âš¡`
                    : t.createPublishNow}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved Draft Confirmation Modal */}
      {showDiscardConfirm &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[var(--z-modal-base)] flex items-center justify-center bg-black/75 p-4"
            onClick={() => setShowDiscardConfirm(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl lg-dark border border-white/20 p-5 text-white space-y-4 shadow-2xl gift-pop-3d"
            >
              <div>
                <h3 className="font-display font-bold text-base">{t.createLeaveTitle}</h3>
                <p className="text-xs text-white/70 mt-1">{t.createLeaveDraftDesc}</p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setShowDiscardConfirm(false)}
                  className="min-h-[40px] py-2 rounded-full bg-white/10 text-xs font-bold cursor-pointer"
                >
                  {t.createStay}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDiscardConfirm(false);
                    handlePublish(true);
                  }}
                  className="min-h-[40px] py-2 rounded-full bg-[#25F4EE] text-[#090612] text-xs font-extrabold cursor-pointer"
                >
                  {t.createSaveDraft}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDiscardConfirm(false);
                    setIsSoundPreviewing(false);
                    stopSoundtrackPreview();
                    stopCamera();
                    onNavigate({ name: 'Home' });
                  }}
                  className="min-h-[40px] py-2 rounded-full bg-[#EF4444] text-white text-xs font-bold cursor-pointer"
                >
                  {t.createDiscard}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

