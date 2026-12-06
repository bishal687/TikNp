import { useCallback, useEffect, useRef, useState } from 'react';
import {
  blobToBase64,
  createMicLevelMonitor,
  pickSupportedAudioMimeType,
  requestDeviceStream,
  stopMediaStream,
} from '../services/mediaPermissions';
import { transcribeVoiceSearch } from '../services/aiStudioClient';

export type VoiceLanguageMode = 'auto' | 'ne-NP' | 'en-NP';
export type VoiceSearchStatus = 'idle' | 'listening' | 'transcribing' | 'error';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): BrowserSpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecognitionCtor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface UseVoiceSearchOptions {
  defaultLanguageMode?: VoiceLanguageMode;
  isOnline: boolean;
  onTranscriptReady: (transcript: string) => void;
}

export function useVoiceSearch({
  defaultLanguageMode = 'auto',
  isOnline,
  onTranscriptReady,
}: UseVoiceSearchOptions) {
  const [status, setStatus] = useState<VoiceSearchStatus>('idle');
  const [languageMode, setLanguageMode] = useState<VoiceLanguageMode>(defaultLanguageMode);
  const [micLevel, setMicLevel] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [interimText, setInterimText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const stopMonitorRef = useRef<(() => void) | null>(null);
  const timerRef = useRef<number | null>(null);
  const speechRecRef = useRef<BrowserSpeechRecognition | null>(null);
  const cancelledRef = useRef(false);
  const hasSpeechRef = useRef(false);
  const lastSpeechAtRef = useRef(0);
  const startedAtRef = useRef(0);
  const languageModeRef = useRef(languageMode);
  const onTranscriptReadyRef = useRef(onTranscriptReady);

  useEffect(() => {
    languageModeRef.current = languageMode;
  }, [languageMode]);

  useEffect(() => {
    onTranscriptReadyRef.current = onTranscriptReady;
  }, [onTranscriptReady]);

  const cleanupHardware = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (stopMonitorRef.current) {
      stopMonitorRef.current();
      stopMonitorRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.abort();
      } catch {
        // Ignore already stopped recognition
      }
      speechRecRef.current = null;
    }
    if (streamRef.current) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    }
    recorderRef.current = null;
    chunksRef.current = [];
    setMicLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      cleanupHardware();
    };
  }, [cleanupHardware]);

  const runBrowserSpeechFallback = useCallback(
    (lang: VoiceLanguageMode) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setStatus('error');
        setErrorMessage('Voice recording is not supported in this browser.');
        return;
      }

      try {
        cancelledRef.current = false;
        setStatus('listening');
        setErrorMessage(null);
        setInterimText('');
        setElapsedSec(0);
        startedAtRef.current = Date.now();

        const rec = new Ctor();
        rec.lang = lang === 'en-NP' ? 'en-US' : 'ne-NP';
        rec.interimResults = true;
        rec.continuous = false;
        rec.maxAlternatives = 1;

        let latestTranscript = '';

        timerRef.current = window.setInterval(() => {
          setElapsedSec(Math.floor((Date.now() - startedAtRef.current) / 1000));
        }, 250);

        rec.onresult = (event) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i++) {
            const alt = event.results[i]?.[0];
            if (alt?.transcript) combined += `${alt.transcript} `;
          }
          latestTranscript = combined.trim();
          setInterimText(latestTranscript);
          setMicLevel(latestTranscript ? 62 : 18);
        };

        rec.onerror = (ev) => {
          if (cancelledRef.current) return;
          cleanupHardware();
          const code = ev.error ?? '';
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            setStatus('error');
            setErrorMessage('Microphone permission denied. Please allow microphone access.');
          } else {
            setStatus('error');
            setErrorMessage('Could not recognize voice input. Please try again.');
          }
        };

        rec.onend = () => {
          if (cancelledRef.current) return;
          cleanupHardware();
          if (latestTranscript) {
            setStatus('idle');
            setInterimText('');
            onTranscriptReadyRef.current(latestTranscript);
          } else {
            setStatus('error');
            setErrorMessage('No speech detected. Please speak clearly and try again.');
          }
        };

        speechRecRef.current = rec;
        rec.start();
      } catch {
        cleanupHardware();
        setStatus('error');
        setErrorMessage('Unable to start browser voice recognition.');
      }
    },
    [cleanupHardware]
  );

  const stopAndTranscribe = useCallback(() => {
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        cleanupHardware();
        setStatus('idle');
      }
      return;
    }

    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        cleanupHardware();
        setStatus('error');
        setErrorMessage('Could not finish audio recording.');
      }
    }
  }, [cleanupHardware]);

  const cancelListening = useCallback(() => {
    cancelledRef.current = true;
    cleanupHardware();
    setStatus('idle');
    setInterimText('');
    setErrorMessage(null);
    setElapsedSec(0);
  }, [cleanupHardware]);

  const startListening = useCallback(async () => {
    if (status === 'listening' || status === 'transcribing') {
      stopAndTranscribe();
      return;
    }

    cancelledRef.current = false;
    setErrorMessage(null);
    setInterimText('');
    setElapsedSec(0);
    hasSpeechRef.current = false;
    lastSpeechAtRef.current = Date.now();
    startedAtRef.current = Date.now();

    if (!isOnline) {
      if (getSpeechRecognitionCtor()) {
        runBrowserSpeechFallback(languageModeRef.current);
      } else {
        setStatus('error');
        setErrorMessage('Voice search requires an active internet connection.');
      }
      return;
    }

    if (typeof MediaRecorder === 'undefined') {
      runBrowserSpeechFallback(languageModeRef.current);
      return;
    }

    const acquired = await requestDeviceStream({ video: false, audio: true });
    if (!acquired.stream || !acquired.hasAudio) {
      cleanupHardware();
      setStatus('error');
      if (acquired.errorKind === 'denied') {
        setErrorMessage('Microphone permission denied. Please enable mic access in your browser.');
      } else if (acquired.errorKind === 'not_found') {
        setErrorMessage('No microphone was detected on this device.');
      } else {
        setErrorMessage(acquired.errorMessage || 'Unable to access microphone.');
      }
      return;
    }

    if (cancelledRef.current) {
      stopMediaStream(acquired.stream);
      return;
    }

    streamRef.current = acquired.stream;
    chunksRef.current = [];
    const preferredMime = pickSupportedAudioMimeType();

    let recorder: MediaRecorder;
    try {
      recorder = preferredMime
        ? new MediaRecorder(acquired.stream, { mimeType: preferredMime })
        : new MediaRecorder(acquired.stream);
    } catch {
      cleanupHardware();
      runBrowserSpeechFallback(languageModeRef.current);
      return;
    }

    recorderRef.current = recorder;
    setStatus('listening');

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = async () => {
      const recordedChunks = [...chunksRef.current];
      const mimeType = recorder.mimeType || preferredMime || 'audio/webm';
      cleanupHardware();

      if (cancelledRef.current) {
        setStatus('idle');
        return;
      }

      if (recordedChunks.length === 0) {
        setStatus('error');
        setErrorMessage('No audio captured. Please tap the mic and speak clearly.');
        return;
      }

      const blob = new Blob(recordedChunks, { type: mimeType });
      if (blob.size < 400) {
        setStatus('error');
        setErrorMessage('Recording was too short. Please try speaking again.');
        return;
      }

      setStatus('transcribing');
      try {
        const audioBase64 = await blobToBase64(blob);
        const { transcript } = await transcribeVoiceSearch({
          audioBase64,
          mimeType,
          languageHint: languageModeRef.current,
        });
        if (cancelledRef.current) {
          setStatus('idle');
          return;
        }
        const cleaned = transcript.trim();
        if (!cleaned) {
          setStatus('error');
          setErrorMessage('No clear speech detected. Please try again.');
          return;
        }
        setStatus('idle');
        onTranscriptReadyRef.current(cleaned);
      } catch (err) {
        if (cancelledRef.current) {
          setStatus('idle');
          return;
        }
        // /api/ai/* is only served by the legacy AI proxy (npm run server).
        // Fall back to on-device Web Speech API when the endpoint is absent.
        if (getSpeechRecognitionCtor()) {
          runBrowserSpeechFallback(languageModeRef.current);
          return;
        }
        setStatus('error');
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to transcribe voice search right now.'
        );
      }
    };

    stopMonitorRef.current = createMicLevelMonitor(acquired.stream, (level) => {
      setMicLevel(level);
      if (level >= 15) {
        hasSpeechRef.current = true;
        lastSpeechAtRef.current = Date.now();
      }
    });

    timerRef.current = window.setInterval(() => {
      const now = Date.now();
      const elapsed = now - startedAtRef.current;
      setElapsedSec(Math.floor(elapsed / 1000));

      // Hands-free auto-stop after 1.6s of silence following detected speech, or 12s max
      const silenceMs = now - lastSpeechAtRef.current;
      if ((hasSpeechRef.current && elapsed > 1400 && silenceMs > 1650) || elapsed >= 12000) {
        if (recorderRef.current && recorderRef.current.state === 'recording') {
          recorderRef.current.stop();
        }
      }
    }, 200);

    recorder.start(250);
  }, [cleanupHardware, isOnline, runBrowserSpeechFallback, status, stopAndTranscribe]);

  return {
    status,
    languageMode,
    setLanguageMode,
    micLevel,
    elapsedSec,
    interimText,
    errorMessage,
    startListening,
    stopAndTranscribe,
    cancelListening,
    clearError: () => {
      setErrorMessage(null);
      setStatus('idle');
    },
  };
}
