export type MediaPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported';

export interface MediaPermissionsStatus {
  camera: MediaPermissionState;
  microphone: MediaPermissionState;
}

export interface AcquiredMediaResult {
  stream: MediaStream | null;
  hasVideo: boolean;
  hasAudio: boolean;
  errorKind: 'none' | 'unsupported' | 'denied' | 'not_found' | 'error';
  errorMessage?: string;
}

export async function queryMediaPermissions(): Promise<MediaPermissionsStatus> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return { camera: 'unsupported', microphone: 'unsupported' };
  }

  const queryOne = async (name: 'camera' | 'microphone'): Promise<MediaPermissionState> => {
    try {
      if (!navigator.permissions?.query) return 'prompt';
      const status = await navigator.permissions.query({ name: name as PermissionName });
      if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
        return status.state;
      }
      return 'prompt';
    } catch {
      return 'prompt';
    }
  };

  const [camera, microphone] = await Promise.all([queryOne('camera'), queryOne('microphone')]);
  return { camera, microphone };
}

export async function requestDeviceStream(options: {
  video?: boolean;
  audio?: boolean;
  facingMode?: 'user' | 'environment';
}): Promise<AcquiredMediaResult> {
  const wantVideo = options.video ?? true;
  const wantAudio = options.audio ?? true;
  const facingMode = options.facingMode ?? 'user';

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      stream: null,
      hasVideo: false,
      hasAudio: false,
      errorKind: 'unsupported',
      errorMessage:
        typeof window !== 'undefined' && window.isSecureContext === false
          ? 'Camera requires a secure context (HTTPS or localhost). Open the app via http://localhost:5173.'
          : 'Camera/microphone API is unavailable in this browser.',
    };
  }

  const isMobile =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches ?? false);

  const videoConstraints: MediaTrackConstraints | boolean = wantVideo
    ? isMobile
      ? {
          facingMode: { ideal: facingMode },
          width: { ideal: 1080 },
          height: { ideal: 1920 },
        }
      : { width: { ideal: 1280 }, height: { ideal: 720 } }
    : false;

  const audioConstraints: MediaTrackConstraints | boolean = wantAudio
    ? {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      }
    : false;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: videoConstraints,
      audio: audioConstraints,
    });
    return {
      stream,
      hasVideo: stream.getVideoTracks().length > 0,
      hasAudio: stream.getAudioTracks().length > 0,
      errorKind: 'none',
    };
  } catch (err) {
    // Graceful fallback: if requesting both failed because mic or cam is missing, try video-only then audio-only
    if (wantVideo && wantAudio) {
      try {
        const videoOnly = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });
        return {
          stream: videoOnly,
          hasVideo: videoOnly.getVideoTracks().length > 0,
          hasAudio: false,
          errorKind: 'none',
        };
      } catch {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: audioConstraints,
          });
          return {
            stream: audioOnly,
            hasVideo: false,
            hasAudio: audioOnly.getAudioTracks().length > 0,
            errorKind: 'none',
          };
        } catch {
          // Fall through to error classification below
        }
      }
    }

    const domName = err instanceof DOMException ? err.name : '';
    if (domName === 'NotAllowedError' || domName === 'PermissionDeniedError') {
      return {
        stream: null,
        hasVideo: false,
        hasAudio: false,
        errorKind: 'denied',
        errorMessage: 'Permission denied',
      };
    }
    if (domName === 'NotFoundError' || domName === 'DevicesNotFoundError') {
      return {
        stream: null,
        hasVideo: false,
        hasAudio: false,
        errorKind: 'not_found',
        errorMessage: 'No camera or microphone found',
      };
    }
    return {
      stream: null,
      hasVideo: false,
      hasAudio: false,
      errorKind: 'error',
      errorMessage: err instanceof Error ? err.message : 'Unable to access media devices',
    };
  }
}

export function stopMediaStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // Ignore already stopped track
    }
  });
}

export function pickSupportedVideoMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4;codecs=avc1,mp4a',
    'video/mp4',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // Ignore unsupported mime checks
    }
  }
  return '';
}

export function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // Ignore unsupported mime checks
    }
  }
  return '';
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] ?? '' : result;
      if (!base64) {
        reject(new Error('Empty audio buffer'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read audio recording'));
    reader.readAsDataURL(blob);
  });
}

export function createMicLevelMonitor(
  stream: MediaStream,
  onLevel: (levelPct: number) => void
): () => void {
  if (typeof window === 'undefined' || stream.getAudioTracks().length === 0) {
    onLevel(0);
    return () => {};
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    onLevel(0);
    return () => {};
  }

  let rafId = 0;
  let closed = false;
  let ctx: AudioContext | null = null;

  try {
    ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.7;
    source.connect(analyser);

    const data = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => {
      if (closed) return;
      const track = stream.getAudioTracks()[0];
      if (!track || !track.enabled || track.readyState === 'ended') {
        onLevel(0);
      } else {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        const pct = Math.min(100, Math.round((avg / 96) * 100));
        onLevel(pct);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
  } catch {
    onLevel(0);
  }

  return () => {
    closed = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    if (ctx) {
      ctx.close().catch(() => {});
    }
    onLevel(0);
  };
}

let activeSynthInterval: number | null = null;
let activeSynthCtx: AudioContext | null = null;

const TRACK_PATTERNS: Record<string, number[]> = {
  m1: [293.66, 329.63, 392.0, 440.0, 523.25, 440.0], // Himalayan Lo-Fi (D pentatonic)
  m2: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63], // Kathmandu Acoustic
  m3: [220.0, 261.63, 329.63, 392.0, 493.88, 392.0], // Sarangi Sunrise
  m4: [196.0, 246.94, 293.66, 392.0, 440.0, 349.23], // Thamel Night Groove
  m5: [349.23, 440.0, 523.25, 587.33, 523.25, 440.0], // Pokhara Chill
};

export function stopSoundtrackPreview(): void {
  if (activeSynthInterval !== null) {
    window.clearInterval(activeSynthInterval);
    activeSynthInterval = null;
  }
  if (activeSynthCtx) {
    activeSynthCtx.close().catch(() => {});
    activeSynthCtx = null;
  }
}

export function startSoundtrackPreview(trackId: string, volumePct = 75): void {
  stopSoundtrackPreview();
  if (typeof window === 'undefined' || volumePct <= 0) return;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    activeSynthCtx = ctx;
    const notes = TRACK_PATTERNS[trackId] ?? TRACK_PATTERNS.m1;
    const gainLevel = Math.max(0.015, Math.min(0.14, (volumePct / 100) * 0.11));
    let step = 0;

    const playNote = () => {
      if (!activeSynthCtx || activeSynthCtx.state === 'closed') return;
      const now = ctx.currentTime;
      const freq = notes[step % notes.length];
      step += 1;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = step % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.44);
    };

    playNote();
    activeSynthInterval = window.setInterval(playNote, 460);
  } catch {
    stopSoundtrackPreview();
  }
}
