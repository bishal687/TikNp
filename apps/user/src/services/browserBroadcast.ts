export interface EnumeratedMediaDevice {
  deviceId: string;
  label: string;
  kind: 'videoinput' | 'audioinput' | 'audiooutput';
}

export async function enumerateAvDevices(): Promise<EnumeratedMediaDevice[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return [];
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter(
        (d): d is MediaDeviceInfo & { kind: 'videoinput' | 'audioinput' | 'audiooutput' } =>
          d.kind === 'videoinput' || d.kind === 'audioinput' || d.kind === 'audiooutput'
      )
      .map((d, idx) => ({
        deviceId: d.deviceId || `${d.kind}_${idx}`,
        label:
          d.label ||
          (d.kind === 'videoinput'
            ? `Camera ${idx + 1}`
            : d.kind === 'audioinput'
              ? `Microphone ${idx + 1}`
              : `Speaker ${idx + 1}`),
        kind: d.kind,
      }));
  } catch {
    return [];
  }
}

export interface DisplayCaptureResult {
  stream: MediaStream | null;
  hasVideo: boolean;
  hasSystemAudio: boolean;
  errorMessage?: string;
}

export async function requestDisplayCapture(options?: {
  withSystemAudio?: boolean;
  frameRate?: number;
}): Promise<DisplayCaptureResult> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
    return {
      stream: null,
      hasVideo: false,
      hasSystemAudio: false,
      errorMessage: 'Screen/window capture (getDisplayMedia) is not supported on this device/browser.',
    };
  }
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        frameRate: { ideal: options?.frameRate ?? 30, max: 60 },
      },
      audio: options?.withSystemAudio ?? true,
    });
    return {
      stream,
      hasVideo: stream.getVideoTracks().length > 0,
      hasSystemAudio: stream.getAudioTracks().length > 0,
    };
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    const msg =
      name === 'NotAllowedError'
        ? 'Screen share permission was dismissed or denied.'
        : err instanceof Error
          ? err.message
          : 'Unable to capture screen or game window.';
    return {
      stream: null,
      hasVideo: false,
      hasSystemAudio: false,
      errorMessage: msg,
    };
  }
}

export function createAudioMeterMonitor(
  stream: MediaStream,
  onLevel: (pct: number) => void
): () => void {
  if (typeof window === 'undefined' || stream.getAudioTracks().length === 0) {
    onLevel(0);
    return () => {};
  }
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    onLevel(0);
    return () => {};
  }
  let rafId = 0;
  let closed = false;
  const ctx = new AudioCtx();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  source.connect(analyser);
  const data = new Uint8Array(analyser.frequencyBinCount);

  const tick = () => {
    if (closed) return;
    analyser.getByteTimeDomainData(data);
    let maxDev = 0;
    for (let i = 0; i < data.length; i += 1) {
      const dev = Math.abs(data[i] - 128);
      if (dev > maxDev) maxDev = dev;
    }
    const pct = Math.min(100, Math.round((maxDev / 64) * 100));
    onLevel(pct);
    rafId = window.requestAnimationFrame(tick);
  };
  rafId = window.requestAnimationFrame(tick);

  return () => {
    closed = true;
    window.cancelAnimationFrame(rafId);
    try {
      source.disconnect();
      void ctx.close();
    } catch {
      // Ignore cleanup errors
    }
  };
}

// ===========================================================================
// IndexedDB Blob Storage for Verified MediaRecorder Clips
// ===========================================================================

const IDB_DB_NAME = 'AVYRA_recordings_db';
const IDB_STORE_NAME = 'clips';

function openClipsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(IDB_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
        db.createObjectStore(IDB_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed opening clips DB.'));
  });
}

export async function saveRecordingBlob(blobKey: string, blob: Blob): Promise<void> {
  const db = await openClipsDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
    tx.objectStore(IDB_STORE_NAME).put(blob, blobKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed saving recording blob.'));
  });
}

// Object URLs are cached per blob key so a clip can be handed off to another
// screen (e.g. Recordings â†’ Create) after the origin screen revokes its own
// reference. Revoked only when the clip itself is deleted.
const recordingObjectUrls = new Map<string, string>();

export async function loadRecordingBlobUrl(blobKey: string): Promise<string | null> {
  const cached = recordingObjectUrls.get(blobKey);
  if (cached) return cached;
  try {
    const db = await openClipsDb();
    const url = await new Promise<string | null>((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      const req = tx.objectStore(IDB_STORE_NAME).get(blobKey);
      req.onsuccess = () => {
        const val = req.result;
        if (val instanceof Blob && val.size > 0) {
          resolve(URL.createObjectURL(val));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
    if (url) recordingObjectUrls.set(blobKey, url);
    return url;
  } catch {
    return null;
  }
}

export function releaseRecordingBlobUrl(blobKey: string): void {
  const url = recordingObjectUrls.get(blobKey);
  if (url) {
    URL.revokeObjectURL(url);
    recordingObjectUrls.delete(blobKey);
  }
}

export async function deleteRecordingBlob(blobKey: string): Promise<void> {
  releaseRecordingBlobUrl(blobKey);
  try {
    const db = await openClipsDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      tx.objectStore(IDB_STORE_NAME).delete(blobKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore storage cleanup error
  }
}

export interface StudioRecorderSession {
  stopAndSave: () => Promise<{
    localBlobKey: string;
    sizeBytes: number;
    durationSec: number;
    mimeType: string;
  }>;
  cancel: () => void;
}

export function startStudioRecorder(stream: MediaStream): StudioRecorderSession {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('MediaRecorder is not supported in this browser.');
  }
  const preferredMime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(
    (m) => MediaRecorder.isTypeSupported(m)
  );
  const mimeType = preferredMime ?? 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks: BlobPart[] = [];
  const startedAtMs = Date.now();

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };
  recorder.start(1000);

  return {
    stopAndSave: () =>
      new Promise((resolve, reject) => {
        recorder.onstop = async () => {
          const durationSec = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));
          const blob = new Blob(chunks, { type: mimeType });
          if (blob.size <= 0) {
            reject(new Error('Recorded stream produced 0 bytes. Ensure an active video/audio track is selected.'));
            return;
          }
          const localBlobKey = `clip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          await saveRecordingBlob(localBlobKey, blob);
          resolve({
            localBlobKey,
            sizeBytes: blob.size,
            durationSec,
            mimeType,
          });
        };
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      }),
    cancel: () => {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      chunks.length = 0;
    },
  };
}

// ===========================================================================
// Real WebRTC WHIP Publisher (MediaMTX Compatible)
// ===========================================================================

export async function publishStreamViaWhip(params: {
  stream: MediaStream;
  whipUrl: string;
}): Promise<{ pc: RTCPeerConnection; stop: () => void }> {
  if (typeof RTCPeerConnection === 'undefined') {
    throw new Error('WebRTC RTCPeerConnection is unavailable in this browser.');
  }
  const pc = new RTCPeerConnection({
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
  });

  params.stream.getTracks().forEach((track) => {
    pc.addTrack(track, params.stream);
  });

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  const resp = await fetch(params.whipUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/sdp',
    },
    body: pc.localDescription?.sdp ?? offer.sdp ?? '',
  });

  if (!resp.ok) {
    pc.close();
    throw new Error(`WHIP ingest rejected by media server (HTTP ${resp.status}). Verify MediaMTX is running.`);
  }

  const answerSdp = await resp.text();
  await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });

  return {
    pc,
    stop: () => {
      try {
        pc.close();
      } catch {
        // Ignore close error
      }
    },
  };
}

