import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Copy,
  Film,
  Gamepad2,
  KeyRound,
  Lock,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  Plug,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  Swords,
  Video,
  VideoOff,
  Wifi,
} from 'lucide-react';
import type { AppRoute } from '../types/AVYRA';
import { useAVYRA } from '../context/AVYRAContext';
import { useAVYRAI18n } from '../i18n/translations';
import { getGenreCoverUrl } from '../data/seedData';
import { getFilterCssClass } from '../components/CommonComponents';
import { getLiveAccessEligibility } from '../engine/businessRules';
import {
  createAudioMeterMonitor,
  enumerateAvDevices,
  publishStreamViaWhip,
  requestDisplayCapture,
  startStudioRecorder,
  type EnumeratedMediaDevice,
  type StudioRecorderSession,
} from '../services/browserBroadcast';
import { hasCoreToken } from '../services/coreApi';
import { requestDeviceStream, stopMediaStream } from '../services/mediaPermissions';
import { localObsClient, type ObsStatusSnapshot } from '../services/obsWebSocket';
import { platformApi, type PlatformConfigResponse, type ServerLiveRoomDto } from '../services/platformClient';
import {
  CrystalGlassCard,
  AVYRAButton,
  AVYRAPageHeader,
  AVYRAStatusBanner,
  AVYRATabs,
} from './DesignSystem';
import {
  AudioMeter,
  ChatPanel,
  CreatorNavigationBanner,
  DeviceSelector,
  HealthIndicator,
  SceneSwitcher,
  StreamPreview,
  StreamStatus,
  ViewerCounter,
} from './StudioPrimitives';

type StudioSourceMode = 'display' | 'camera' | 'obs' | 'rtmp';

const GAMES_LIST = ['PUBG Mobile', 'Valorant', 'Free Fire', 'Mobile Legends', 'eFootball', 'Just Chatting'];

export const GamingStudioWorkspace: React.FC<{
  initialMode?: 'studio' | 'gaming' | 'obs';
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ initialMode = 'gaming', onBack, onNavigate }) => {
  const { preferences, startLiveBroadcast, showMessage } = useAVYRA();
  const { t } = useAVYRAI18n();

  const eligibility = getLiveAccessEligibility(
    preferences.myFollowersCount ?? 4200,
    preferences.accountStatus
  );

  const [sourceMode, setSourceMode] = useState<StudioSourceMode>(
    initialMode === 'obs' ? 'obs' : 'display'
  );
  const [title, setTitle] = useState('Nepal Scrims & Gaming LIVE Studio ðŸŽ®');
  const [gameTag, setGameTag] = useState(GAMES_LIST[0]);
  const [giftGoal, setGiftGoal] = useState(3000);
  const [startWithPk, setStartWithPk] = useState(false);

  // Device & Browser Capture State
  const [devices, setDevices] = useState<EnumeratedMediaDevice[]>([]);
  const [selectedCamId, setSelectedCamId] = useState('');
  const [selectedMicId, setSelectedMicId] = useState('');
  const [displayActive, setDisplayActive] = useState(false);
  const [camActive, setCamActive] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [captureError, setCaptureError] = useState<string | null>(null);

  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const meterStopRef = useRef<(() => void) | null>(null);

  // Recording state
  const recorderRef = useRef<StudioRecorderSession | null>(null);
  const [recordingActive, setRecordingActive] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);

  // OBS Local WebSocket State
  const [obsStatus, setObsStatus] = useState<ObsStatusSnapshot>(() => localObsClient.getSnapshot());
  const [obsHost, setObsHost] = useState('127.0.0.1');
  const [obsPort, setObsPort] = useState(4455);
  const [obsPassword, setObsPassword] = useState('');
  const [obsConsentChecked, setObsConsentChecked] = useState(false);
  const [obsBusy, setObsBusy] = useState(false);

  // Server LIVE Room & MediaMTX State
  const [serverRoom, setServerRoom] = useState<ServerLiveRoomDto | null>(null);
  const [ingestCreds, setIngestCreds] = useState<{
    whipPublishUrl: string;
    rtmpIngestServerUrl: string;
    rawStreamKeyToken: string;
  } | null>(null);
  const [showRawKey, setShowRawKey] = useState(false);
  const [mediaProbe, setMediaProbe] = useState<PlatformConfigResponse['mediaServer'] | null>(null);
  const [whipStatus, setWhipStatus] = useState<string>('Not publishing to MediaMTX');
  const whipStopRef = useRef<(() => void) | null>(null);

  // Studio Inspector Chat & PK Battle pairing
  const [chatDraft, setChatDraft] = useState('');
  const [studioChat, setStudioChat] = useState<
    Array<{ id: string; senderName: string; message: string }>
  >([]);

  useEffect(() => {
    const unsub = localObsClient.subscribe(setObsStatus);
    void enumerateAvDevices().then(setDevices);
    void platformApi
      .probeMediaMtx({
        host: preferences.backendHost || '127.0.0.1',
        apiPort: preferences.mediamtxApiPort || 9997,
        useTls: preferences.backendUseTls,
      })
      .then(setMediaProbe)
      .catch(() => {});

    return () => {
      unsub();
      meterStopRef.current?.();
      whipStopRef.current?.();
      stopMediaStream(activeStreamRef.current);
      recorderRef.current?.cancel();
    };
  }, []);

  useEffect(() => {
    if (!recordingActive) {
      setRecordingSec(0);
      return;
    }
    const timer = window.setInterval(() => setRecordingSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recordingActive]);

  const attachPreviewStream = (stream: MediaStream | null) => {
    meterStopRef.current?.();
    meterStopRef.current = null;
    stopMediaStream(activeStreamRef.current);
    activeStreamRef.current = stream;

    if (previewVideoRef.current) {
      previewVideoRef.current.srcObject = stream;
      if (stream) {
        previewVideoRef.current.play().catch(() => {});
      }
    }
    if (stream && stream.getAudioTracks().length > 0) {
      meterStopRef.current = createAudioMeterMonitor(stream, setMicLevel);
    } else {
      setMicLevel(0);
    }
  };

  const handleStartDisplayCapture = async () => {
    setCaptureError(null);
    const res = await requestDisplayCapture({ withSystemAudio: true, frameRate: 30 });
    if (!res.stream) {
      setCaptureError(res.errorMessage || 'Display capture failed.');
      setDisplayActive(false);
      return;
    }

    // Optionally attach microphone audio track for commentary
    if (res.stream.getAudioTracks().length === 0) {
      const micRes = await requestDeviceStream({ video: false, audio: true });
      if (micRes.stream) {
        micRes.stream.getAudioTracks().forEach((tr) => res.stream!.addTrack(tr));
      }
    }

    res.stream.getVideoTracks().forEach((tr) => {
      tr.onended = () => {
        setDisplayActive(false);
        attachPreviewStream(null);
      };
    });

    setCamActive(false);
    setDisplayActive(true);
    attachPreviewStream(res.stream);
    void enumerateAvDevices().then(setDevices);
    showMessage('Browser display/window capture active');
  };

  const handleStartCameraCapture = async () => {
    setCaptureError(null);
    const res = await requestDeviceStream({ video: true, audio: true });
    if (!res.stream) {
      setCaptureError('Camera or microphone permission unavailable.');
      setCamActive(false);
      return;
    }
    setDisplayActive(false);
    setCamActive(true);
    attachPreviewStream(res.stream);
    void enumerateAvDevices().then(setDevices);
    showMessage('Camera & microphone active');
  };

  const handleStopCapture = () => {
    if (recordingActive) {
      void handleToggleRecording();
    }
    attachPreviewStream(null);
    setDisplayActive(false);
    setCamActive(false);
  };

  const handleToggleMic = () => {
    if (!activeStreamRef.current) return;
    const next = !micMuted;
    activeStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setMicMuted(next);
  };

  const handleToggleRecording = async () => {
    if (recordingActive && recorderRef.current) {
      try {
        const saved = await recorderRef.current.stopAndSave();
        recorderRef.current = null;
        setRecordingActive(false);
        await platformApi.registerRecording({
          creatorUsername: preferences.myUsername,
          roomId: serverRoom?.id ?? null,
          title,
          gameCategory: gameTag,
          captureSource: displayActive ? 'browser_display' : 'browser_camera',
          mimeType: saved.mimeType,
          durationSec: saved.durationSec,
          sizeBytes: saved.sizeBytes,
          localBlobKey: saved.localBlobKey,
        });
        showMessage(`Verified clip saved (${saved.durationSec}s) in Clips & Recordings!`);
      } catch (err) {
        setRecordingActive(false);
        showMessage(err instanceof Error ? err.message : 'Failed saving recording.');
      }
      return;
    }

    if (!activeStreamRef.current) {
      showMessage('Enable Display Share or Camera preview before recording a clip.');
      return;
    }

    try {
      recorderRef.current = startStudioRecorder(activeStreamRef.current);
      setRecordingActive(true);
      showMessage('Recording real MediaRecorder clip...');
    } catch (err) {
      showMessage(err instanceof Error ? err.message : 'MediaRecorder unavailable.');
    }
  };

  const handleConnectObs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!obsConsentChecked) {
      showMessage('Confirm explicit local OBS remote control consent first.');
      return;
    }
    setObsBusy(true);
    try {
      await localObsClient.connect({ host: obsHost, port: obsPort, password: obsPassword });
      setObsPassword(''); // Never retain plaintext password in component state after auth
      showMessage('Connected to local OBS Studio via WebSocket v5');
    } catch (err) {
      showMessage(err instanceof Error ? err.message : 'OBS connection failed.');
    } finally {
      setObsBusy(false);
    }
  };

  const handleProvisionServerRoom = async () => {
    if (!eligibility.eligible) {
      showMessage(eligibility.reason);
      return;
    }
    try {
      const created = await platformApi.createLiveRoom({
        hostId: 'me',
        hostUsername: preferences.myUsername,
        hostDisplayName: preferences.myDisplayName,
        followersCount: preferences.myFollowersCount ?? 4200,
        accountStatus: preferences.accountStatus,
        title,
        category: 'Gaming',
        gameTag,
        captureProvider:
          sourceMode === 'obs'
            ? 'obs_websocket'
            : sourceMode === 'rtmp'
              ? 'external_rtmp'
              : displayActive
                ? 'browser_display'
                : 'browser_camera',
        giftGoalTarget: giftGoal,
        maxParticipants: 16,
      });
      setServerRoom(created.room);
      setIngestCreds({
        whipPublishUrl: created.ingestCredentials.whipPublishUrl,
        rtmpIngestServerUrl: created.ingestCredentials.rtmpIngestServerUrl,
        rawStreamKeyToken: created.ingestCredentials.rawStreamKeyToken,
      });
      showMessage('Server LIVE room & ingest key provisioned!');
    } catch (err) {
      showMessage(err instanceof Error ? err.message : 'Failed provisioning server room.');
    }
  };

  const handleWhipPublish = async () => {
    if (!activeStreamRef.current || !ingestCreds) {
      showMessage('Start Display/Camera capture AND provision a Server Room first.');
      return;
    }
    setWhipStatus('Negotiating WebRTC WHIP offer...');
    try {
      const pub = await publishStreamViaWhip({
        stream: activeStreamRef.current,
        whipUrl: ingestCreds.whipPublishUrl,
      });
      whipStopRef.current = pub.stop;
      setWhipStatus('Publishing via WebRTC WHIP -> MediaMTX');
      if (serverRoom) {
        const res = await platformApi.transitionRoom(serverRoom.id, {
          nextState: 'LIVE',
          actorUsername: preferences.myUsername,
          verifiedPublisherConnected: true,
        });
        setServerRoom(res.room);
      }
    } catch (err) {
      setWhipStatus(err instanceof Error ? err.message : 'WHIP ingest unreachable.');
      showMessage(err instanceof Error ? err.message : 'WHIP publish failed.');
    }
  };

  const handleLaunchLiveArena = () => {
    if (!hasCoreToken()) {
      showMessage('Please sign in to go live.');
      window.dispatchEvent(new CustomEvent('AVYRA:navigate', { detail: { name: 'Auth' } }));
      return;
    }
    if (!eligibility.eligible) {
      showMessage(eligibility.reason);
      return;
    }
    const created = startLiveBroadcast({
      title,
      category: 'Gaming',
      giftGoalTarget: giftGoal,
      genreKey: 'gaming',
      templateId: startWithPk ? 'tpl_pk' : 'tpl_esports',
      filterPreset: 'Kathmandu Neon',
      maxParticipants: 16,
      pinnedNotice: `${gameTag} Â· Live Gaming Arena`,
      startWithPk,
    });
    onNavigate({ name: 'LiveRoom', sessionId: created.id });
  };

  const handleProbeMediaMtx = async () => {
    const res = await platformApi.probeMediaMtx({
      host: preferences.backendHost || '127.0.0.1',
      apiPort: preferences.mediamtxApiPort || 9997,
      useTls: preferences.backendUseTls,
    });
    setMediaProbe(res);
    showMessage(res.detail);
  };

  return (
    <div className="h-full overflow-y-auto AVYRA-page-container !max-w-7xl space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title="Gaming & Creator LIVE Studio"
        subtitle="Browser Display Capture Â· Local OBS WebSocket v5 Â· MediaMTX WHIP/RTMP"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StreamStatus
              state={serverRoom?.state ?? (displayActive || camActive ? 'READY' : 'DRAFT')}
              providerLabel={obsStatus.connected ? 'OBS v5 Connected' : sourceMode.toUpperCase()}
            />
            <ViewerCounter count={serverRoom?.viewerCount ?? 0} label="verified" />
          </div>
        }
      />

      <CreatorNavigationBanner
        followersCount={preferences.myFollowersCount ?? 4200}
        eligible={eligibility.eligible}
      />

      {/* Studio Source Mode Selector */}
      <AVYRATabs
        activeId={sourceMode}
        onChange={setSourceMode}
        tabs={[
          { id: 'display', label: 'Browser Screen / Game Share', icon: <Monitor size={13} /> },
          { id: 'camera', label: 'Webcam & Mic', icon: <Camera size={13} /> },
          { id: 'obs', label: 'Local OBS Studio (WS v5)', icon: <Plug size={13} /> },
          { id: 'rtmp', label: 'MediaMTX RTMP / WHIP Setup', icon: <KeyRound size={13} /> },
        ]}
      />

      {/* Desktop 3-Zone Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-[310px_1fr_320px] gap-4 items-start">
        {/* ZONE 1: Left Sources, Devices & OBS Companion Rail */}
        <div className="space-y-4">
          <CrystalGlassCard className="p-4 space-y-3.5">
            <div className="text-xs font-extrabold text-[#25F4EE] flex items-center gap-1.5">
              <Gamepad2 size={14} /> {t.studioZoneSources}
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                Stream Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--bg-primary)]/70 border border-[var(--border-color)] text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                  Game / Category
                </label>
                <select
                  value={gameTag}
                  onChange={(e) => setGameTag(e.target.value)}
                  className="w-full min-h-[38px] px-2.5 rounded-xl bg-[var(--bg-primary)]/70 border border-[var(--border-color)] text-xs"
                >
                  {GAMES_LIST.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                  Gift Goal
                </label>
                <input
                  type="number"
                  min={100}
                  max={50000}
                  step={100}
                  value={giftGoal}
                  onChange={(e) => setGiftGoal(Number(e.target.value))}
                  className="w-full min-h-[38px] px-2.5 rounded-xl bg-[var(--bg-primary)]/70 border border-[var(--border-color)] text-xs font-mono-num"
                />
              </div>
            </div>

            <label className="flex items-center justify-between gap-2 py-1 text-xs cursor-pointer">
              <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                <Swords size={13} className="text-[#F23868]" /> Arm PK Arena on Launch
              </span>
              <input
                type="checkbox"
                checked={startWithPk}
                onChange={(e) => setStartWithPk(e.target.checked)}
                className="w-4 h-4 accent-[#F23868]"
              />
            </label>

            <div className="pt-2 border-t border-white/10 space-y-2.5">
              <DeviceSelector
                label="Camera Device"
                devices={devices}
                kind="videoinput"
                selectedDeviceId={selectedCamId}
                onChange={setSelectedCamId}
              />
              <DeviceSelector
                label="Microphone Device"
                devices={devices}
                kind="audioinput"
                selectedDeviceId={selectedMicId}
                onChange={setSelectedMicId}
              />
            </div>
          </CrystalGlassCard>

          {/* Local OBS WebSocket v5 Adapter Panel */}
          <div className="p-4 rounded-3xl lg-primary space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-[#22C55E]" /> OBS WebSocket v5 (Local)
              </span>
              <span
                className={`text-[10px] font-mono-num font-bold ${
                  obsStatus.connected ? 'text-[#22C55E]' : 'text-[var(--text-secondary)]'
                }`}
              >
                {obsStatus.connected ? obsStatus.obsVersion || 'CONNECTED' : 'DISCONNECTED'}
              </span>
            </div>

            {!obsStatus.connected ? (
              <form onSubmit={handleConnectObs} className="space-y-2.5 text-xs">
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  Loopback only (<code className="font-mono-num">127.0.0.1</code>). Requires OBS v28+ with WebSocket authentication ON. Password stays strictly in local browser memory.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={obsHost}
                    onChange={(e) => setObsHost(e.target.value)}
                    placeholder="127.0.0.1"
                    className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-primary)]/70 border border-[var(--border-color)] text-xs font-mono-num"
                  />
                  <input
                    type="number"
                    value={obsPort}
                    onChange={(e) => setObsPort(Number(e.target.value))}
                    placeholder="4455"
                    className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-primary)]/70 border border-[var(--border-color)] text-xs font-mono-num"
                  />
                </div>
                <input
                  type="password"
                  value={obsPassword}
                  onChange={(e) => setObsPassword(e.target.value)}
                  placeholder="OBS WebSocket Password"
                  className="w-full px-3 py-1.5 rounded-xl bg-[var(--bg-primary)]/70 border border-[var(--border-color)] text-xs"
                />
                <label className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={obsConsentChecked}
                    onChange={(e) => setObsConsentChecked(e.target.checked)}
                    className="mt-0.5 accent-[#25F4EE]"
                  />
                  <span>I authorize local browser scene & stream control over localhost OBS.</span>
                </label>
                {obsStatus.lastError && (
                  <AVYRAStatusBanner tone="warning" message={obsStatus.lastError} />
                )}
                <AVYRAButton
                  type="submit"
                  size="sm"
                  variant="cyan"
                  disabled={obsBusy}
                  className="w-full"
                >
                  <Plug size={13} /> {obsBusy ? 'Authenticating...' : 'Connect Local OBS'}
                </AVYRAButton>
              </form>
            ) : (
              <div className="space-y-3">
                <SceneSwitcher
                  scenes={obsStatus.scenes}
                  currentScene={obsStatus.currentProgramScene}
                  onSelectScene={(name) => void localObsClient.setCurrentScene(name)}
                />
                <div className="grid grid-cols-2 gap-2">
                  <AVYRAButton
                    size="sm"
                    variant={obsStatus.streamingActive ? 'danger' : 'primary'}
                    onClick={() => void localObsClient.toggleStream()}
                  >
                    {obsStatus.streamingActive ? 'Stop OBS Stream' : 'Start OBS Stream'}
                  </AVYRAButton>
                  <AVYRAButton
                    size="sm"
                    variant={obsStatus.recordingActive ? 'gold' : 'secondary'}
                    onClick={() => void localObsClient.toggleRecord()}
                  >
                    {obsStatus.recordingActive ? 'Stop OBS Rec' : 'Start OBS Rec'}
                  </AVYRAButton>
                </div>
                <AVYRAButton
                  size="sm"
                  variant="ghost"
                  onClick={() => localObsClient.disconnect()}
                  className="w-full"
                >
                  Disconnect OBS & Forget State
                </AVYRAButton>
              </div>
            )}
          </div>
        </div>

        {/* ZONE 2: Center Stage Preview, Meters & Broadcast Controls */}
        <div className="space-y-4">
          <StreamPreview
            videoRef={previewVideoRef}
            active={displayActive || camActive}
            mirrored={camActive}
            filterCssClass={getFilterCssClass('Original')}
            fallbackCoverUrl={getGenreCoverUrl('gaming')}
            placeholderTitle={
              sourceMode === 'obs'
                ? 'OBS Studio External Composition'
                : 'Select Browser Screen/Game Share or Camera'
            }
            placeholderSub={
              sourceMode === 'obs'
                ? 'OBS handles desktop game hooking, overlays & encoding natively. Start OBS Stream toward your MediaMTX RTMP URL below.'
                : 'Browser capture uses getDisplayMedia() within browser OS limits. For native DirectX/Vulkan game hooks, connect OBS Desktop.'
            }
            topLeftBadge={
              recordingActive ? (
                <span className="px-2.5 py-1 rounded-full bg-[#EF4444] text-white text-[11px] font-mono-num font-extrabold animate-pulse">
                  â— REC {recordingSec}s
                </span>
              ) : undefined
            }
          />

          {captureError && <AVYRAStatusBanner tone="warning" message={captureError} />}

          {/* Primary Capture & Record Toolbar */}
          <div className="p-4 rounded-3xl lg-primary space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <AVYRAButton
                size="sm"
                variant={displayActive ? 'cyan' : 'primary'}
                onClick={displayActive ? handleStopCapture : () => void handleStartDisplayCapture()}
              >
                {displayActive ? <MonitorOff size={14} /> : <Monitor size={14} />}
                {displayActive ? 'Stop Screen Share' : 'Capture Screen / Game Window'}
              </AVYRAButton>

              <AVYRAButton
                size="sm"
                variant={camActive ? 'cyan' : 'secondary'}
                onClick={camActive ? handleStopCapture : () => void handleStartCameraCapture()}
              >
                {camActive ? <VideoOff size={14} /> : <Video size={14} />}
                {camActive ? 'Stop Webcam' : 'Enable Webcam'}
              </AVYRAButton>

              <AVYRAButton
                size="sm"
                variant={micMuted ? 'danger' : 'secondary'}
                onClick={handleToggleMic}
                disabled={!displayActive && !camActive}
              >
                {micMuted ? <MicOff size={14} /> : <Mic size={14} />}
                {micMuted ? 'Unmute Mic' : 'Mute Mic'}
              </AVYRAButton>

              <AVYRAButton
                size="sm"
                variant={recordingActive ? 'danger' : 'gold'}
                onClick={() => void handleToggleRecording()}
                disabled={!displayActive && !camActive}
              >
                {recordingActive ? <Square size={13} /> : <Film size={14} />}
                {recordingActive ? 'Stop & Save Clip' : 'Record Clip'}
              </AVYRAButton>
            </div>

            <AudioMeter
              label={displayActive ? 'Capture + Mic Audio' : 'Microphone Input'}
              levelPct={micLevel}
              muted={micMuted}
            />

            {/* Server Room Provisioning & Launch */}
            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <AVYRAButton size="sm" variant="secondary" onClick={() => void handleProvisionServerRoom()}>
                  <KeyRound size={13} /> Provision Server Room & Key
                </AVYRAButton>
                {ingestCreds && (displayActive || camActive) && (
                  <AVYRAButton size="sm" variant="cyan" onClick={() => void handleWhipPublish()}>
                    <Wifi size={13} /> Publish via WHIP
                  </AVYRAButton>
                )}
              </div>

              <AVYRAButton
                disabled={!eligibility.eligible}
                variant="primary"
                onClick={handleLaunchLiveArena}
              >
                {eligibility.eligible ? <Radio size={15} /> : <Lock size={15} />}
                <span>Launch AVYRA LIVE Room</span>
              </AVYRAButton>
            </div>

            {ingestCreds && (
              <div className="p-3.5 rounded-2xl lg-frosted space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#25F4EE]">
                    Session-Scoped MediaMTX Ingest Credentials
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowRawKey((v) => !v)}
                    className="text-[11px] font-bold text-[#FFD166] cursor-pointer"
                  >
                    {showRawKey ? 'Hide Key' : 'Reveal Key'}
                  </button>
                </div>
                <div className="space-y-1 font-mono-num text-[11px] text-[var(--text-secondary)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate">RTMP URL: {ingestCreds.rtmpIngestServerUrl}</span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(ingestCreds.rtmpIngestServerUrl);
                        showMessage('Copied RTMP URL');
                      }}
                      className="text-[#25F4EE] shrink-0 cursor-pointer"
                    >
                      <Copy size={12} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate">
                      Stream Key:{' '}
                      {showRawKey
                        ? ingestCreds.rawStreamKeyToken
                        : `${ingestCreds.rawStreamKeyToken.slice(0, 6)}â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(ingestCreds.rawStreamKeyToken);
                        showMessage('Copied Stream Key');
                      }}
                      className="text-[#25F4EE] shrink-0 cursor-pointer"
                    >
                      <Copy size={12} />
                    </button>
                  </div>
                  <div className="text-[10px] text-white/70">Status: {whipStatus}</div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ZONE 3: Right MediaMTX Health, Clips Link & Studio Chat */}
        <div className="space-y-4">
          <div className="p-4 rounded-3xl lg-primary space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[var(--text-primary)]">
                {t.studioZoneInspector}
              </span>
              <button
                type="button"
                onClick={() => void handleProbeMediaMtx()}
                className="text-[11px] font-bold text-[#25F4EE] inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw size={11} /> Probe
              </button>
            </div>

            <HealthIndicator
              reachable={Boolean(mediaProbe?.reachable)}
              label="MediaMTX Ingest Server"
              detail={mediaProbe?.detail || 'Probe MediaMTX Control API (/v3/paths/list)'}
              latencyMs={mediaProbe?.latencyMs}
            />

            <div className="p-3 rounded-2xl lg-frosted text-[11px] text-[var(--text-secondary)] space-y-1">
              <div className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                <CheckCircle2 size={12} className="text-[#25F4EE]" /> Cross-Room PK Option B
              </div>
              <p>
                Once LIVE, pair any two active rooms for server-authoritative 1v1 or Gaming Blitz battles with idempotent scoring.
              </p>
            </div>

            <AVYRAButton
              size="sm"
              variant="secondary"
              className="w-full"
              onClick={() => onNavigate({ name: 'Recordings' })}
            >
              <Film size={13} /> Open Clips & Recordings Library
            </AVYRAButton>
          </div>

          <div className="p-4 rounded-3xl lg-primary space-y-2.5">
            <div className="text-xs font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
              <Sparkles size={13} className="text-[#F23868]" /> Studio Notes / Moderator Chat
            </div>
            <ChatPanel
              messages={studioChat}
              draft={chatDraft}
              onDraftChange={setChatDraft}
              placeholder="Write pinned studio note..."
              onSend={() => {
                if (!chatDraft.trim()) return;
                setStudioChat((prev) => [
                  ...prev,
                  {
                    id: `sc_${Date.now()}`,
                    senderName: preferences.myUsername,
                    message: chatDraft.trim(),
                  },
                ]);
                setChatDraft('');
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

