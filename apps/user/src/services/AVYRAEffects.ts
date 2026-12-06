import { useEffect, useState } from 'react';
import { VideoPost } from '../types/AVYRA';

// ============================================================================
// 1. Haptic Feedback Service & Nepali Folk Music Rhythm Generator
// ============================================================================
export type HapticPattern = 'tap' | 'button3d' | 'gift' | 'surge' | 'victory';

export type NepaliFolkBeatId =
  | 'madal_jhyaure'
  | 'madal_khyali'
  | 'dhime_newari'
  | 'damphu_tamang'
  | 'panche_baja';

export type NepaliFolkHapticContext =
  | 'creator_follow'
  | 'creator_message'
  | 'creator_share'
  | 'creator_report'
  | 'gift_send'
  | 'gift_quick'
  | 'gift_package'
  | 'festive_celebrate';

export interface NepaliFolkBeatSpec {
  id: NepaliFolkBeatId;
  nameEn: string;
  nameNe: string;
  instrumentEn: string;
  instrumentNe: string;
  meter: string;
  /** Alternating [vibrateMs, pauseMs, vibrateMs, ...] rhythmic phrase */
  pulses: readonly number[];
  /** Indices in `pulses` (even indices = vibrate) that represent accented downbeats (Sam) */
  downbeatIndices: readonly number[];
}

export const NEPALI_FOLK_BEATS: Record<NepaliFolkBeatId, NepaliFolkBeatSpec> = {
  // 6/8 Jhyaure folk swing: Dhi-na-ta | Dhi-na-ta
  madal_jhyaure: {
    id: 'madal_jhyaure',
    nameEn: 'Jhyaure Taal',
    nameNe: 'à¤à¥à¤¯à¤¾à¤‰à¤°à¥‡ à¤¤à¤¾à¤²',
    instrumentEn: 'Madal',
    instrumentNe: 'à¤®à¤¾à¤¦à¤²',
    meter: '6/8',
    pulses: [26, 28, 12, 24, 34, 44, 24, 28, 14],
    downbeatIndices: [0, 4],
  },
  // 8-beat Khyali celebratory pulse: Dhin-ta-ki-ta | Dha-ge-tin-na
  madal_khyali: {
    id: 'madal_khyali',
    nameEn: 'Khyali Taal',
    nameNe: 'à¤–à¥à¤¯à¤¾à¤²à¥€ à¤¤à¤¾à¤²',
    instrumentEn: 'Madal',
    instrumentNe: 'à¤®à¤¾à¤¦à¤²',
    meter: '4/4',
    pulses: [28, 24, 14, 22, 18, 22, 34, 38, 20],
    downbeatIndices: [0, 6],
  },
  // Newari Dhime ceremonial resonance for Gifts & Jatra celebrations
  dhime_newari: {
    id: 'dhime_newari',
    nameEn: 'Dhime Baja',
    nameNe: 'à¤§à¤¿à¤®à¥‡ à¤¬à¤¾à¤œà¤¾',
    instrumentEn: 'Dhime & Bhusyah',
    instrumentNe: 'à¤§à¤¿à¤®à¥‡ à¤° à¤­à¥à¤¸à¥à¤¯à¤¾à¤ƒ',
    meter: '4/4',
    pulses: [34, 24, 16, 20, 42, 30, 24, 22, 52],
    downbeatIndices: [0, 4, 8],
  },
  // Tamang Selo Damphu bounce for CreatorCard interactions
  damphu_tamang: {
    id: 'damphu_tamang',
    nameEn: 'Tamang Selo',
    nameNe: 'à¤¤à¤¾à¤®à¤¾à¤™ à¤¸à¥‡à¤²à¥‹',
    instrumentEn: 'Damphu',
    instrumentNe: 'à¤¡à¤®à¥à¤«à¥',
    meter: '2/4',
    pulses: [20, 22, 14, 20, 28, 32, 18],
    downbeatIndices: [0, 4],
  },
  // Panche Baja (Damaha + Tyamko + Jhyali) Dashain/Tihar celebratory fanfare
  panche_baja: {
    id: 'panche_baja',
    nameEn: 'Panche Baja',
    nameNe: 'à¤ªà¤žà¥à¤šà¥ˆ à¤¬à¤¾à¤œà¤¾',
    instrumentEn: 'Damaha & Tyamko',
    instrumentNe: 'à¤¦à¤®à¤¾à¤¹à¤¾ à¤° à¤Ÿà¥à¤¯à¤¾à¤®à¥à¤•à¥‹',
    meter: '6/8',
    pulses: [32, 20, 14, 18, 40, 24, 18, 36, 56],
    downbeatIndices: [0, 4, 8],
  },
};

const FOLK_CONTEXT_MAP: Record<
  NepaliFolkHapticContext,
  { beat: NepaliFolkBeatId; intensity: number; accentMultiplier: number; repeats: number }
> = {
  creator_follow: { beat: 'damphu_tamang', intensity: 1.0, accentMultiplier: 1.2, repeats: 1 },
  creator_message: { beat: 'madal_jhyaure', intensity: 0.9, accentMultiplier: 1.1, repeats: 1 },
  creator_share: { beat: 'madal_khyali', intensity: 0.95, accentMultiplier: 1.15, repeats: 1 },
  creator_report: { beat: 'madal_jhyaure', intensity: 0.72, accentMultiplier: 1.0, repeats: 1 },
  gift_send: { beat: 'dhime_newari', intensity: 1.05, accentMultiplier: 1.25, repeats: 1 },
  gift_quick: { beat: 'madal_jhyaure', intensity: 1.0, accentMultiplier: 1.2, repeats: 1 },
  gift_package: { beat: 'panche_baja', intensity: 1.12, accentMultiplier: 1.25, repeats: 2 },
  festive_celebrate: { beat: 'panche_baja', intensity: 1.1, accentMultiplier: 1.25, repeats: 1 },
};

export function generateNepaliFolkHapticPattern(
  beat: NepaliFolkBeatId,
  options?: {
    intensity?: number;
    accentMultiplier?: number;
    repeats?: number;
  }
): number[] {
  const spec = NEPALI_FOLK_BEATS[beat] ?? NEPALI_FOLK_BEATS.madal_jhyaure;
  const intensity = Math.max(0.55, Math.min(1.45, options?.intensity ?? 1));
  const accentMultiplier = Math.max(1, Math.min(1.5, options?.accentMultiplier ?? 1.18));
  const repeats = Math.max(1, Math.min(3, Math.round(options?.repeats ?? 1)));

  const singleCycle = spec.pulses.map((rawMs, idx) => {
    const isPulse = idx % 2 === 0;
    const isDownbeat = isPulse && spec.downbeatIndices.includes(idx);
    const scale = isPulse ? intensity * (isDownbeat ? accentMultiplier : 1) : 1 / Math.max(0.85, Math.min(1.15, intensity));
    return Math.max(8, Math.min(120, Math.round(rawMs * scale)));
  });

  if (repeats === 1) return singleCycle;

  const full: number[] = [];
  for (let r = 0; r < repeats; r += 1) {
    if (r > 0) full.push(56);
    full.push(...singleCycle);
  }
  return full;
}

function canVibrateNow(enabled: boolean): boolean {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    return false;
  }
  return true;
}

export function triggerNepaliFolkHaptic(
  contextOrBeat: NepaliFolkHapticContext | NepaliFolkBeatId,
  enabled = true,
  intensityOverride?: number
): number[] {
  const mapped =
    contextOrBeat in FOLK_CONTEXT_MAP
      ? FOLK_CONTEXT_MAP[contextOrBeat as NepaliFolkHapticContext]
      : {
          beat: contextOrBeat as NepaliFolkBeatId,
          intensity: 1,
          accentMultiplier: 1.2,
          repeats: 1,
        };

  const pattern = generateNepaliFolkHapticPattern(mapped.beat, {
    intensity: intensityOverride ?? mapped.intensity,
    accentMultiplier: mapped.accentMultiplier,
    repeats: mapped.repeats,
  });

  if (!canVibrateNow(enabled)) return pattern;

  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore vibration errors on restricted devices
  }
  return pattern;
}

export function triggerHaptic(pattern: HapticPattern, enabled = true): void {
  if (!canVibrateNow(enabled)) {
    return;
  }
  try {
    switch (pattern) {
      case 'tap':
        navigator.vibrate(10);
        break;
      case 'button3d':
        navigator.vibrate([12, 18, 16]);
        break;
      case 'gift':
        navigator.vibrate(generateNepaliFolkHapticPattern('dhime_newari'));
        break;
      case 'surge':
        navigator.vibrate([30, 30, 45]);
        break;
      case 'victory':
        navigator.vibrate(generateNepaliFolkHapticPattern('panche_baja'));
        break;
    }
  } catch {
    // Ignore vibration errors on restricted devices
  }
}

// ============================================================================
// 2. Web Audio API 3D-Spatial PK SFX Engine
// ============================================================================
let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export type PkSpatialCue =
  | 'surge'
  | 'lead_change'
  | 'rank_up'
  | 'gift_host'
  | 'gift_opponent'
  | 'victory'
  | 'reaction'
  | 'drum_roll'
  | 'crowd_cheer'
  | 'mega_gift_fanfare';

export interface PkLargeGiftSfxParams {
  coins: number;
  streakCount?: number;
  pointsDelta?: number;
  side?: 'host' | 'opponent';
  enabled?: boolean;
}

/**
 * Synthesizes high-energy stadium PK audio (escalating drum roll, stereo crowd cheer,
 * and side-panned brass fanfare) synchronized with LiveInteractionLayer gift animations.
 */
export function playPkLargeGiftSfx({
  coins,
  streakCount = 1,
  pointsDelta = 0,
  side,
  enabled = true,
}: PkLargeGiftSfxParams): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const isLegendary = coins >= 500 || streakCount >= 5 || pointsDelta >= 800;
    const panCenter = side === 'host' ? -0.52 : side === 'opponent' ? 0.52 : 0;

    const connectPanned = (node: AudioNode, pan: number) => {
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
        node.connect(panner);
        panner.connect(ctx.destination);
      } else {
        node.connect(ctx.destination);
      }
    };

    // 1. Escalating Drum Roll (accelerating madal/snare hits leading to impact downbeat)
    const rollOffsets = isLegendary
      ? [0, 0.068, 0.13, 0.186, 0.236, 0.28, 0.32, 0.356, 0.39, 0.422]
      : [0, 0.07, 0.132, 0.188, 0.238, 0.282, 0.322, 0.36];

    rollOffsets.forEach((offset, idx) => {
      const progress = idx / Math.max(1, rollOffsets.length - 1);
      const hitTime = now + offset;

      // Drum membrane body
      const drumOsc = ctx.createOscillator();
      const drumGain = ctx.createGain();
      drumOsc.type = 'triangle';
      const baseFreq = 128 + progress * 44;
      drumOsc.frequency.setValueAtTime(baseFreq, hitTime);
      drumOsc.frequency.exponentialRampToValueAtTime(58, hitTime + 0.075);
      const hitVol = 0.048 + progress * 0.045;
      drumGain.gain.setValueAtTime(0.001, hitTime);
      drumGain.gain.linearRampToValueAtTime(hitVol, hitTime + 0.007);
      drumGain.gain.exponentialRampToValueAtTime(0.0008, hitTime + 0.085);
      drumOsc.connect(drumGain);
      connectPanned(drumGain, panCenter * 0.65);
      drumOsc.start(hitTime);
      drumOsc.stop(hitTime + 0.095);

      // Snare wire crisp snap
      const snareSrc = ctx.createBufferSource();
      snareSrc.buffer = getNoiseBuffer(ctx);
      const snareFilter = ctx.createBiquadFilter();
      snareFilter.type = 'bandpass';
      snareFilter.frequency.setValueAtTime(1950 + progress * 900, hitTime);
      snareFilter.Q.value = 1.8;
      const snareGain = ctx.createGain();
      snareGain.gain.setValueAtTime(0.001, hitTime);
      snareGain.gain.linearRampToValueAtTime(0.025 + progress * 0.03, hitTime + 0.004);
      snareGain.gain.exponentialRampToValueAtTime(0.0008, hitTime + 0.055);
      snareSrc.connect(snareFilter);
      snareFilter.connect(snareGain);
      connectPanned(snareGain, panCenter * 0.65);
      snareSrc.start(hitTime);
      snareSrc.stop(hitTime + 0.065);
    });

    // Final crash / timpani slam at end of roll
    const crashTime = now + (isLegendary ? 0.455 : 0.395);
    const slamOsc = ctx.createOscillator();
    const slamGain = ctx.createGain();
    slamOsc.type = 'sine';
    slamOsc.frequency.setValueAtTime(145, crashTime);
    slamOsc.frequency.exponentialRampToValueAtTime(42, crashTime + 0.24);
    slamGain.gain.setValueAtTime(0.001, crashTime);
    slamGain.gain.linearRampToValueAtTime(isLegendary ? 0.13 : 0.1, crashTime + 0.012);
    slamGain.gain.exponentialRampToValueAtTime(0.0008, crashTime + 0.26);
    slamOsc.connect(slamGain);
    connectPanned(slamGain, panCenter * 0.4);
    slamOsc.start(crashTime);
    slamOsc.stop(crashTime + 0.28);

    // 2. Wide Stereo Stadium Crowd Cheer Swell
    const cheerStart = now + 0.16;
    const cheerDur = isLegendary ? 1.25 : 0.96;
    ([-0.48, 0.48] as const).forEach((stereoPan, channelIdx) => {
      const crowdSrc = ctx.createBufferSource();
      crowdSrc.buffer = getNoiseBuffer(ctx);
      crowdSrc.loop = true;

      const crowdBand = ctx.createBiquadFilter();
      crowdBand.type = 'bandpass';
      crowdBand.Q.value = 1.15;
      crowdBand.frequency.setValueAtTime(channelIdx === 0 ? 720 : 880, cheerStart);
      crowdBand.frequency.exponentialRampToValueAtTime(
        channelIdx === 0 ? 1580 : 1850,
        cheerStart + cheerDur * 0.35
      );
      crowdBand.frequency.exponentialRampToValueAtTime(920, cheerStart + cheerDur);

      const cheerGain = ctx.createGain();
      const peakCheer = isLegendary ? 0.068 : 0.052;
      cheerGain.gain.setValueAtTime(0.0008, cheerStart);
      cheerGain.gain.linearRampToValueAtTime(peakCheer, cheerStart + 0.24);
      cheerGain.gain.setValueAtTime(peakCheer * 0.85, cheerStart + cheerDur * 0.55);
      cheerGain.gain.exponentialRampToValueAtTime(0.0006, cheerStart + cheerDur);

      crowdSrc.connect(crowdBand);
      crowdBand.connect(cheerGain);
      connectPanned(cheerGain, stereoPan);
      crowdSrc.start(cheerStart);
      crowdSrc.stop(cheerStart + cheerDur + 0.04);
    });

    // 3. Celebratory Brass / Synth Fanfare Chord synced with the pop card peak
    const fanfareTime = crashTime + 0.02;
    const notes = isLegendary
      ? [523.25, 659.25, 783.99, 1046.5]
      : [440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      const t0 = fanfareTime + idx * 0.045;
      const dur = isLegendary ? 0.42 : 0.3;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.015, t0 + dur);
      noteGain.gain.setValueAtTime(0.001, t0);
      noteGain.gain.linearRampToValueAtTime(isLegendary ? 0.068 : 0.052, t0 + 0.022);
      noteGain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      osc.connect(noteGain);
      connectPanned(noteGain, panCenter);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    });
  } catch {
    // Audio playback safely ignored if blocked
  }
}

export function playPkSpatialSfx(cue: PkSpatialCue, enabled = true, panOverride?: number): void {
  if (!enabled) return;

  if (cue === 'drum_roll' || cue === 'crowd_cheer' || cue === 'mega_gift_fanfare') {
    playPkLargeGiftSfx({
      coins: cue === 'mega_gift_fanfare' ? 500 : 180,
      side:
        panOverride !== undefined
          ? panOverride < -0.1
            ? 'host'
            : panOverride > 0.1
              ? 'opponent'
              : undefined
          : undefined,
      enabled,
    });
    return;
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;

    const panValue =
      panOverride !== undefined
        ? Math.max(-1, Math.min(1, panOverride))
        : cue === 'gift_host'
          ? -0.65
          : cue === 'gift_opponent'
            ? 0.65
            : 0;

    if (panner) {
      panner.pan.setValueAtTime(panValue, now);
      osc.connect(gain);
      gain.connect(panner);
      panner.connect(ctx.destination);
    } else {
      osc.connect(gain);
      gain.connect(ctx.destination);
    }

    if (cue === 'surge') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.24);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.31);
    } else if (cue === 'lead_change') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(660, now + 0.09);
      osc.frequency.setValueAtTime(880, now + 0.18);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (cue === 'rank_up') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.2);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (cue === 'victory') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.11);
      osc.frequency.setValueAtTime(783.99, now + 0.22);
      osc.frequency.setValueAtTime(1046.5, now + 0.34);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
      osc.start(now);
      osc.stop(now + 0.58);
    } else if (cue === 'reaction') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(820, now + 0.08);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.11);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(cue === 'gift_host' ? 587.33 : 493.88, now);
      osc.frequency.exponentialRampToValueAtTime(cue === 'gift_host' ? 880 : 740, now + 0.15);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.21);
    }
  } catch {
    // Audio playback safely ignored if blocked
  }
}

export type FestivalSoundscapeId =
  | 'malashree_panche'
  | 'deusi_bhailo_diya'
  | 'holi_damphu_abir'
  | 'surya_arghya_flute'
  | 'teej_madal_chura'
  | 'pashupati_shankha_bell'
  | 'bisket_dhime_fanfare'
  | 'maghi_khyali_warmth'
  | 'yomari_dhime_chime';

export interface FestivalSoundscapeSpec {
  id: FestivalSoundscapeId;
  festivalId: string;
  titleEn: string;
  titleNe: string;
  instruments: string;
  virtualAudioPath: string;
}

export const FESTIVAL_SOUNDSCAPES: Record<FestivalSoundscapeId, FestivalSoundscapeSpec> = {
  malashree_panche: {
    id: 'malashree_panche',
    festivalId: 'dashain',
    titleEn: 'Malashree & Panche Baja Fanfare',
    titleNe: 'à¤®à¤¾à¤²à¤¾à¤¶à¥à¤°à¥€ à¤° à¤ªà¤žà¥à¤šà¥ˆ à¤¬à¤¾à¤œà¤¾ à¤§à¥à¤¨',
    instruments: 'Shehnai, Damaha & Jhyali',
    virtualAudioPath: '/assets/audio/festivals/dashain_malashree.wav',
  },
  deusi_bhailo_diya: {
    id: 'deusi_bhailo_diya',
    festivalId: 'tihar',
    titleEn: 'Deusi-Bhailo Madal & Diyo Chime',
    titleNe: 'à¤¦à¥‡à¤‰à¤¸à¥€-à¤­à¥ˆà¤²à¥‹ à¤®à¤¾à¤¦à¤² à¤° à¤¦à¤¿à¤¯à¥‹ à¤à¤™à¥à¤•à¤¾à¤°',
    instruments: 'Madal, Mujura & Temple Bells',
    virtualAudioPath: '/assets/audio/festivals/tihar_deusi.wav',
  },
  holi_damphu_abir: {
    id: 'holi_damphu_abir',
    festivalId: 'fagu_purnima',
    titleEn: 'Fagu Damphu & Splash Arpeggio',
    titleNe: 'à¤«à¤¾à¤—à¥ à¤¡à¤®à¥à¤«à¥ à¤° à¤¹à¥‹à¤²à¥€ à¤¤à¤°à¤™à¥à¤—',
    instruments: 'Damphu, Bansuri & Splash',
    virtualAudioPath: '/assets/audio/festivals/holi_damphu.wav',
  },
  surya_arghya_flute: {
    id: 'surya_arghya_flute',
    festivalId: 'chhath',
    titleEn: 'Chhath Sunrise Bansuri & River Bell',
    titleNe: 'à¤›à¤  à¤¬à¤¿à¤¹à¤¾à¤¨à¥€ à¤¬à¤¾à¤à¤¸à¥à¤°à¥€ à¤° à¤˜à¤£à¥à¤Ÿ',
    instruments: 'Bansuri Flute & Ganga Ripples',
    virtualAudioPath: '/assets/audio/festivals/chhath_arghya.wav',
  },
  teej_madal_chura: {
    id: 'teej_madal_chura',
    festivalId: 'teej',
    titleEn: 'Haritalika Teej Madal & Bangles',
    titleNe: 'à¤¹à¤°à¤¿à¤¤à¤¾à¤²à¤¿à¤•à¤¾ à¤¤à¥€à¤œ à¤®à¤¾à¤¦à¤² à¤° à¤šà¥à¤°à¤¾ à¤§à¥à¤¨',
    instruments: 'Madal & Glass Chura',
    virtualAudioPath: '/assets/audio/festivals/teej_madal.wav',
  },
  pashupati_shankha_bell: {
    id: 'pashupati_shankha_bell',
    festivalId: 'maha_shivaratri',
    titleEn: 'Pashupati Damaru & Aarti Bell',
    titleNe: 'à¤ªà¤¶à¥à¤ªà¤¤à¤¿ à¤¡à¤®à¤°à¥ à¤° à¤†à¤°à¤¤à¥€ à¤˜à¤£à¥à¤Ÿ',
    instruments: 'Damaru, Shankha & Brass Bell',
    virtualAudioPath: '/assets/audio/festivals/shivaratri_aarti.wav',
  },
  bisket_dhime_fanfare: {
    id: 'bisket_dhime_fanfare',
    festivalId: 'nepali_new_year',
    titleEn: 'Biska Jatra Dhime & Bhusyah',
    titleNe: 'à¤¬à¤¿à¤¸à¥à¤•à¤¾à¤ƒ à¤œà¤¾à¤¤à¥à¤°à¤¾ à¤§à¤¿à¤®à¥‡ à¤° à¤­à¥à¤¸à¥à¤¯à¤¾à¤ƒ',
    instruments: 'Dhime Drum & Bhusyah Cymbals',
    virtualAudioPath: '/assets/audio/festivals/bisket_dhime.wav',
  },
  maghi_khyali_warmth: {
    id: 'maghi_khyali_warmth',
    festivalId: 'maghe_sankranti',
    titleEn: 'Maghi Khyali Folk Warmth',
    titleNe: 'à¤®à¤¾à¤˜à¥€ à¤–à¥à¤¯à¤¾à¤²à¥€ à¤²à¥‹à¤• à¤§à¥à¤¨',
    instruments: 'Khyali Madal & Folk Drone',
    virtualAudioPath: '/assets/audio/festivals/maghi_khyali.wav',
  },
  yomari_dhime_chime: {
    id: 'yomari_dhime_chime',
    festivalId: 'yomari_punhi',
    titleEn: 'Yomari & Sakela Harvest Chime',
    titleNe: 'à¤¯à¥‹à¤®à¤°à¥€ à¤° à¤¸à¤¾à¤•à¥‡à¤²à¤¾ à¤‰à¤¤à¥à¤¸à¤µ à¤§à¥à¤¨',
    instruments: 'Dhime, Dhol & Harvest Bell',
    virtualAudioPath: '/assets/audio/festivals/yomari_sakela.wav',
  },
};

const FESTIVAL_ID_TO_SOUNDSCAPE: Record<string, FestivalSoundscapeId> = {
  dashain: 'malashree_panche',
  tihar: 'deusi_bhailo_diya',
  fagu_purnima: 'holi_damphu_abir',
  chhath: 'surya_arghya_flute',
  teej: 'teej_madal_chura',
  maha_shivaratri: 'pashupati_shankha_bell',
  nepali_new_year: 'bisket_dhime_fanfare',
  maghe_sankranti: 'maghi_khyali_warmth',
  yomari_punhi: 'yomari_dhime_chime',
};

export function resolveFestivalSoundscapeId(
  soundscapeOrFestivalId?: string
): FestivalSoundscapeId {
  if (!soundscapeOrFestivalId) return 'malashree_panche';
  if (soundscapeOrFestivalId in FESTIVAL_SOUNDSCAPES) {
    return soundscapeOrFestivalId as FestivalSoundscapeId;
  }
  return FESTIVAL_ID_TO_SOUNDSCAPE[soundscapeOrFestivalId] ?? 'malashree_panche';
}

export function playFestivalSoundscape(
  soundscapeOrFestivalId?: string,
  enabled = true
): FestivalSoundscapeSpec | null {
  const id = resolveFestivalSoundscapeId(soundscapeOrFestivalId);
  const spec = FESTIVAL_SOUNDSCAPES[id];
  if (!enabled) return spec;

  const ctx = getAudioContext();
  if (!ctx) return spec;

  try {
    const now = ctx.currentTime;
    const playTone = (
      freqA: number,
      freqB: number,
      delay: number,
      dur: number,
      type: OscillatorType,
      vol: number
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqA, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqB), now + delay + dur);
      gain.gain.setValueAtTime(0.0008, now + delay);
      gain.gain.linearRampToValueAtTime(vol, now + delay + Math.min(0.03, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0008, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    switch (id) {
      case 'malashree_panche':
        // Malashree joyful pentatonic phrase + Damaha drum thump
        playTone(130, 58, 0, 0.16, 'triangle', 0.085);
        playTone(523.25, 587.33, 0.04, 0.18, 'triangle', 0.065);
        playTone(659.25, 783.99, 0.18, 0.2, 'sine', 0.07);
        playTone(130, 60, 0.34, 0.18, 'triangle', 0.085);
        playTone(1046.5, 1318.5, 0.38, 0.34, 'sine', 0.07);
        break;
      case 'deusi_bhailo_diya':
        // Madal swing + radiant brass diyo shimmer
        playTone(165, 68, 0, 0.14, 'triangle', 0.08);
        playTone(587.33, 880, 0.08, 0.2, 'sine', 0.06);
        playTone(165, 68, 0.24, 0.14, 'triangle', 0.075);
        playTone(1174.66, 1567.98, 0.3, 0.34, 'sine', 0.065);
        break;
      case 'holi_damphu_abir':
        // Upward splashy Tamang Selo burst
        playTone(392, 523.25, 0, 0.12, 'triangle', 0.07);
        playTone(523.25, 783.99, 0.1, 0.14, 'triangle', 0.07);
        playTone(783.99, 1046.5, 0.2, 0.18, 'sine', 0.075);
        playTone(1046.5, 1396.91, 0.32, 0.26, 'sine', 0.065);
        break;
      case 'surya_arghya_flute':
        // Serene dawn Bansuri glide + water bell
        playTone(293.66, 440, 0, 0.36, 'sine', 0.065);
        playTone(440, 587.33, 0.22, 0.38, 'sine', 0.065);
        playTone(1174.66, 1170, 0.42, 0.4, 'triangle', 0.05);
        break;
      case 'teej_madal_chura':
        // Madal beat + glass chura chime
        playTone(155, 62, 0, 0.15, 'triangle', 0.085);
        playTone(2093, 2217, 0.12, 0.16, 'sine', 0.05);
        playTone(2637, 2793, 0.2, 0.18, 'sine', 0.05);
        playTone(587.33, 880, 0.3, 0.28, 'sine', 0.065);
        break;
      case 'pashupati_shankha_bell':
        // Damaru triplet + resonant brass Aarti bell
        playTone(220, 115, 0, 0.12, 'triangle', 0.08);
        playTone(246.94, 135, 0.14, 0.12, 'triangle', 0.08);
        playTone(1174.66, 1170, 0.28, 0.46, 'sine', 0.075);
        break;
      case 'bisket_dhime_fanfare':
        // Dhime double strike + Bhusyah shimmer
        playTone(140, 56, 0, 0.16, 'triangle', 0.09);
        playTone(185, 72, 0.18, 0.16, 'triangle', 0.085);
        playTone(880, 1318.5, 0.32, 0.34, 'sine', 0.07);
        break;
      case 'maghi_khyali_warmth':
      case 'yomari_dhime_chime':
      default:
        playTone(392, 523.25, 0, 0.18, 'triangle', 0.07);
        playTone(659.25, 987.77, 0.14, 0.28, 'sine', 0.065);
        break;
    }
  } catch {
    // Audio playback safely ignored if blocked
  }
  return spec;
}

let activeAmbientNodes: {
  gain: GainNode;
  oscillators: OscillatorNode[];
  stopTimer: number | null;
} | null = null;

/**
 * Context-aware ambient festival soundscape cross-fader.
 * Smoothly fades out any currently playing ambient festival pad while ramping in
 * the target festival's harmonic bed (Dashain Malashree, Tihar Diyo chants, Holi, Chhath).
 */
export function crossFadeFestivalSoundscape(
  soundscapeOrFestivalId?: string,
  enabled = true,
  durationMs = 2400
): FestivalSoundscapeSpec | null {
  const id = resolveFestivalSoundscapeId(soundscapeOrFestivalId);
  const spec = FESTIVAL_SOUNDSCAPES[id];

  const ctx = getAudioContext();
  if (!ctx) return spec;

  try {
    const now = ctx.currentTime;
    const fadeSeconds = 0.45;

    // Cross-fade out previous ambient soundscape if still sounding
    if (activeAmbientNodes) {
      const prev = activeAmbientNodes;
      activeAmbientNodes = null;
      if (prev.stopTimer !== null) {
        window.clearTimeout(prev.stopTimer);
      }
      try {
        prev.gain.gain.cancelScheduledValues(now);
        prev.gain.gain.setValueAtTime(Math.max(0.0005, prev.gain.gain.value), now);
        prev.gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSeconds);
        prev.oscillators.forEach((osc) => {
          try {
            osc.stop(now + fadeSeconds + 0.05);
          } catch {
            // Ignore already stopped
          }
        });
      } catch {
        // Ignore cleanup errors
      }
    }

    if (!enabled) return spec;

    // Trigger crisp lead festival motif immediately
    playFestivalSoundscape(id, true);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0005, now);
    masterGain.gain.linearRampToValueAtTime(0.036, now + fadeSeconds);
    const totalSec = Math.max(1.2, durationMs / 1000);
    masterGain.gain.setValueAtTime(0.034, now + Math.max(fadeSeconds + 0.1, totalSec - 0.55));
    masterGain.gain.exponentialRampToValueAtTime(0.0004, now + totalSec);
    masterGain.connect(ctx.destination);

    // Harmonic drone & chant intervals tailored per Nepali festival
    const chordMap: Record<FestivalSoundscapeId, [number, number, number]> = {
      malashree_panche: [261.63, 329.63, 392.0], // Bilawal/Malashree radiant major
      deusi_bhailo_diya: [293.66, 440.0, 587.33], // Warm open fifth + octave
      holi_damphu_abir: [261.63, 392.0, 523.25], // Vibrant folk fifths
      surya_arghya_flute: [220.0, 329.63, 440.0], // Dawn Bhairav/Kafi drone
      teej_madal_chura: [246.94, 369.99, 493.88], // Festive Teej resonance
      pashupati_shankha_bell: [196.0, 293.66, 392.0], // Deep temple Shankha drone
      bisket_dhime_fanfare: [233.08, 349.23, 466.16], // Ceremonial Newar brass/dhime
      maghi_khyali_warmth: [220.0, 293.66, 440.0], // Hearth warmth
      yomari_dhime_chime: [246.94, 329.63, 493.88], // Harvest chime
    };

    const freqs = chordMap[id] ?? [261.63, 329.63, 392.0];
    const oscs = freqs.map((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(masterGain);
      osc.start(now);
      osc.stop(now + totalSec + 0.05);
      return osc;
    });

    const stopTimer = window.setTimeout(() => {
      if (activeAmbientNodes?.gain === masterGain) {
        activeAmbientNodes = null;
      }
    }, durationMs + 120);

    activeAmbientNodes = {
      gain: masterGain,
      oscillators: oscs,
      stopTimer,
    };
  } catch {
    // Audio playback safely ignored if blocked
  }

  return spec;
}

export function playGiftCelebrationSfx(
  giftId?: string,
  rarity?: string,
  enabled = true
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const playNote = (
      freqStart: number,
      freqEnd: number,
      delay: number,
      dur: number,
      type: OscillatorType = 'triangle',
      vol = 0.08
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + delay + dur);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(vol, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    if (giftId === 'g_chiya') {
      playNote(587.33, 659.25, 0, 0.16, 'sine', 0.06);
      playNote(880, 1046.5, 0.12, 0.22, 'sine', 0.055);
    } else if (giftId === 'g_momo') {
      playNote(329.63, 493.88, 0, 0.12, 'triangle', 0.075);
      playNote(523.25, 659.25, 0.12, 0.2, 'triangle', 0.075);
    } else if (giftId === 'g_love_heart') {
      playNote(523.25, 659.25, 0, 0.14, 'sine', 0.068);
      playNote(659.25, 783.99, 0.1, 0.22, 'triangle', 0.065);
    } else if (giftId === 'g_flying_kiss') {
      playNote(659.25, 987.77, 0, 0.16, 'sine', 0.07);
      playNote(987.77, 1318.5, 0.12, 0.22, 'sine', 0.065);
    } else if (giftId === 'g_love_letter') {
      playNote(440, 587.33, 0, 0.18, 'sine', 0.068);
      playNote(659.25, 880, 0.14, 0.28, 'triangle', 0.072);
    } else if (giftId === 'g_promise_ring') {
      playNote(783.99, 1046.5, 0, 0.2, 'sine', 0.075);
      playNote(1046.5, 1567.98, 0.14, 0.34, 'sine', 0.08);
    } else if (giftId === 'g_love_wings') {
      playNote(392, 587.33, 0, 0.24, 'sine', 0.075);
      playNote(587.33, 880, 0.14, 0.3, 'triangle', 0.08);
      playNote(880, 1318.5, 0.28, 0.38, 'sine', 0.085);
    } else if (giftId === 'g_rose' || giftId === 'g_marigold') {
      playNote(523.25, 659.25, 0, 0.18, 'sine', 0.065);
      playNote(659.25, 783.99, 0.12, 0.24, 'sine', 0.065);
      playNote(783.99, 1046.5, 0.24, 0.28, 'sine', 0.06);
    } else if (giftId === 'g_selroti') {
      playNote(440, 659.25, 0, 0.14, 'triangle', 0.07);
      playNote(659.25, 880, 0.11, 0.2, 'sine', 0.07);
    } else if (giftId === 'g_laphing') {
      playNote(220, 440, 0, 0.14, 'sawtooth', 0.06);
      playNote(440, 622.25, 0.1, 0.18, 'triangle', 0.07);
    } else if (giftId === 'g_dhaka' || giftId === 'g_lantern') {
      playNote(493.88, 587.33, 0, 0.16, 'triangle', 0.07);
      playNote(739.99, 987.77, 0.14, 0.28, 'sine', 0.075);
    } else if (giftId === 'g_yacht') {
      playNote(349.23, 523.25, 0, 0.22, 'sine', 0.07);
      playNote(523.25, 783.99, 0.16, 0.3, 'triangle', 0.075);
    } else if (giftId === 'g_supercar') {
      playNote(130, 520, 0, 0.28, 'sawtooth', 0.075);
      playNote(260, 740, 0.14, 0.22, 'triangle', 0.06);
    } else if (giftId === 'g_sarangi') {
      playNote(392, 440, 0, 0.16, 'triangle', 0.07);
      playNote(493.88, 523.25, 0.14, 0.18, 'triangle', 0.07);
      playNote(587.33, 659.25, 0.28, 0.24, 'sine', 0.08);
    } else if (giftId === 'g_khukuri') {
      playNote(920, 260, 0, 0.16, 'sawtooth', 0.07);
      playNote(1180, 440, 0.1, 0.18, 'triangle', 0.07);
    } else if (giftId === 'g_everest' || giftId === 'g_galaxy' || rarity === 'Exclusive') {
      playNote(261.63, 523.25, 0, 0.3, 'sine', 0.08);
      playNote(392, 783.99, 0.12, 0.35, 'triangle', 0.075);
      playNote(523.25, 1046.5, 0.24, 0.42, 'sine', 0.085);
    } else if (giftId === 'g_tika_jamara') {
      playNote(523.25, 659.25, 0, 0.18, 'triangle', 0.075);
      playNote(659.25, 783.99, 0.14, 0.22, 'sine', 0.08);
      playNote(1046.5, 1318.5, 0.28, 0.3, 'sine', 0.075);
    } else if (giftId === 'g_tihar_diyo') {
      playNote(587.33, 739.99, 0, 0.2, 'sine', 0.07);
      playNote(880, 1174.66, 0.14, 0.26, 'sine', 0.075);
    } else if (giftId === 'g_holi_abir') {
      playNote(440, 880, 0, 0.16, 'triangle', 0.075);
      playNote(659.25, 1046.5, 0.1, 0.22, 'sine', 0.075);
    } else if (giftId === 'g_chhath_arghya') {
      playNote(293.66, 440, 0, 0.28, 'sine', 0.075);
      playNote(587.33, 880, 0.18, 0.34, 'triangle', 0.075);
    } else if (giftId === 'g_yomari') {
      playNote(392, 523.25, 0, 0.16, 'triangle', 0.07);
      playNote(659.25, 783.99, 0.12, 0.22, 'sine', 0.065);
    } else if (giftId === 'g_damaru_trishul') {
      playNote(196, 293.66, 0, 0.22, 'triangle', 0.085);
      playNote(523.25, 783.99, 0.16, 0.28, 'sine', 0.08);
    } else if (giftId === 'g_teej_madal') {
      playNote(220, 110, 0, 0.14, 'triangle', 0.085);
      playNote(587.33, 880, 0.12, 0.24, 'sine', 0.075);
    } else if (giftId === 'g_palace' || rarity === 'Legendary') {
      playNote(440, 440, 0, 0.14, 'triangle', 0.08);
      playNote(554.37, 554.37, 0.11, 0.14, 'triangle', 0.08);
      playNote(659.25, 880, 0.22, 0.32, 'triangle', 0.09);
    } else if (rarity === 'Epic') {
      playNote(523.25, 659.25, 0, 0.14, 'sine', 0.075);
      playNote(659.25, 987.77, 0.12, 0.24, 'triangle', 0.08);
    } else if (rarity === 'Rare') {
      playNote(587.33, 880, 0, 0.18, 'sine', 0.07);
    } else {
      playNote(659.25, 880, 0, 0.14, 'sine', 0.065);
    }
  } catch {
    // Audio playback safely ignored if blocked
  }
}

export type GiftTriggerCue =
  | 'chiya_clink'
  | 'chiya_steam'
  | 'chiya_chime'
  | 'momo_thud'
  | 'momo_steam'
  | 'momo_shockwave'
  | 'rose_bloom_1'
  | 'rose_bloom_2'
  | 'rose_bloom_3'
  | 'selroti_spin'
  | 'selroti_sparkle'
  | 'laphing_quake'
  | 'laphing_embers'
  | 'marigold_drop'
  | 'marigold_sway'
  | 'khukuri_whoosh'
  | 'khukuri_clash'
  | 'dhaka_drop'
  | 'dhaka_crown'
  | 'lantern_ignite'
  | 'lantern_chime'
  | 'sarangi_bow_1'
  | 'sarangi_bow_2'
  | 'yacht_wave'
  | 'yacht_horn'
  | 'supercar_rev'
  | 'supercar_drift'
  | 'supercar_laser'
  | 'palace_rise'
  | 'palace_firework'
  | 'everest_wind'
  | 'everest_crown'
  | 'galaxy_swell'
  | 'galaxy_chime'
  | 'tika_blessing'
  | 'jamara_rustle'
  | 'diyo_spark'
  | 'rangoli_chime'
  | 'holi_splash'
  | 'holi_burst'
  | 'chhath_dawn'
  | 'chhath_ripple'
  | 'yomari_steam'
  | 'yomari_bell'
  | 'damaru_beat'
  | 'trishul_bell'
  | 'madal_dha'
  | 'bangles_clink'
  | 'pack_bounce'
  | 'pack_open'
  | 'pack_coins'
  | 'heart_pulse'
  | 'kiss_pop'
  | 'letter_unseal'
  | 'ring_sparkle'
  | 'wings_flutter'
  | 'combo_surge'
  | 'default_chime';

let cachedNoiseBuffer: AudioBuffer | null = null;

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 1.2);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

export function playGiftTriggerCue(
  cue: GiftTriggerCue,
  enabled = true,
  comboLevel = 1
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const pitchBoost = 1 + Math.min(4, Math.max(0, comboLevel - 1)) * 0.065;

    const tone = (
      freqStart: number,
      freqEnd: number,
      delay: number,
      dur: number,
      type: OscillatorType = 'sine',
      vol = 0.065
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freqStart * pitchBoost), now + delay);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(30, freqEnd * pitchBoost),
        now + delay + dur
      );
      gain.gain.setValueAtTime(0.0008, now + delay);
      gain.gain.linearRampToValueAtTime(vol, now + delay + Math.min(0.025, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0008, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    const noise = (
      delay: number,
      dur: number,
      filterType: BiquadFilterType,
      freqStart: number,
      freqEnd: number,
      q = 1.6,
      vol = 0.045
    ) => {
      const src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.value = q;
      filter.frequency.setValueAtTime(freqStart, now + delay);
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), now + delay + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0008, now + delay);
      gain.gain.linearRampToValueAtTime(vol, now + delay + Math.min(0.04, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0008, now + delay + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now + delay);
      src.stop(now + delay + dur + 0.02);
    };

    switch (cue) {
      // Himalayan Chiya: porcelain clink -> masala steam hiss -> warm cardamom chime
      case 'chiya_clink':
        tone(1840, 1780, 0, 0.14, 'sine', 0.055);
        tone(2760, 2690, 0.015, 0.12, 'triangle', 0.035);
        break;
      case 'chiya_steam':
        noise(0, 0.62, 'bandpass', 1900, 3800, 2.2, 0.038);
        tone(587.33, 659.25, 0.08, 0.22, 'sine', 0.045);
        break;
      case 'chiya_chime':
        tone(783.99, 783.99, 0, 0.16, 'sine', 0.05);
        tone(1046.5, 1174.66, 0.1, 0.26, 'sine', 0.055);
        break;

      // Chicken Momo: steamer bounce thud -> sizzling bamboo steam -> jhol shockwave
      case 'momo_thud':
        tone(165, 56, 0, 0.14, 'triangle', 0.09);
        tone(220, 95, 0.02, 0.1, 'sine', 0.06);
        break;
      case 'momo_steam':
        noise(0, 0.55, 'highpass', 2400, 4800, 1.4, 0.042);
        tone(392, 523.25, 0.04, 0.18, 'triangle', 0.05);
        break;
      case 'momo_shockwave':
        tone(329.63, 659.25, 0, 0.24, 'triangle', 0.065);
        tone(659.25, 880, 0.09, 0.24, 'sine', 0.055);
        break;

      // Laligurans Rose: 3 petal ring blooms
      case 'rose_bloom_1':
        tone(523.25, 659.25, 0, 0.22, 'sine', 0.055);
        break;
      case 'rose_bloom_2':
        tone(659.25, 783.99, 0, 0.24, 'sine', 0.06);
        tone(987.77, 1046.5, 0.08, 0.22, 'triangle', 0.04);
        break;
      case 'rose_bloom_3':
        noise(0, 0.45, 'bandpass', 1400, 2600, 1.8, 0.025);
        tone(783.99, 1046.5, 0.02, 0.34, 'sine', 0.065);
        break;

      // Sel Roti & Achar
      case 'selroti_spin':
        tone(440, 659.25, 0, 0.18, 'triangle', 0.065);
        noise(0.05, 0.3, 'bandpass', 2800, 4200, 2.0, 0.028);
        break;
      case 'selroti_sparkle':
        tone(880, 1174.66, 0, 0.22, 'sine', 0.055);
        tone(1318.5, 1567.98, 0.1, 0.26, 'sine', 0.045);
        break;

      // Boudha Laphing
      case 'laphing_quake':
        tone(120, 48, 0, 0.28, 'sawtooth', 0.065);
        noise(0, 0.4, 'bandpass', 1800, 3600, 1.2, 0.045);
        break;
      case 'laphing_embers':
        tone(349.23, 622.25, 0, 0.22, 'triangle', 0.06);
        noise(0.04, 0.32, 'highpass', 3200, 5600, 1.8, 0.032);
        break;

      // Marigold Garland
      case 'marigold_drop':
        tone(587.33, 587.33, 0, 0.18, 'sine', 0.06);
        tone(880, 1174.66, 0.08, 0.26, 'triangle', 0.05);
        break;
      case 'marigold_sway':
        tone(783.99, 987.77, 0, 0.24, 'sine', 0.05);
        tone(1046.5, 1318.5, 0.12, 0.28, 'sine', 0.045);
        break;

      // Khukuri Charm
      case 'khukuri_whoosh':
        noise(0, 0.3, 'bandpass', 700, 3200, 1.5, 0.065);
        tone(340, 160, 0.04, 0.2, 'sawtooth', 0.04);
        break;
      case 'khukuri_clash':
        tone(1420, 880, 0, 0.34, 'triangle', 0.08);
        tone(2240, 1680, 0, 0.26, 'sine', 0.065);
        noise(0, 0.22, 'highpass', 3600, 6200, 2.2, 0.055);
        break;

      // Dhaka Topi Crown
      case 'dhaka_drop':
        tone(392, 587.33, 0, 0.24, 'triangle', 0.065);
        break;
      case 'dhaka_crown':
        tone(587.33, 587.33, 0, 0.16, 'triangle', 0.065);
        tone(739.99, 739.99, 0.09, 0.18, 'triangle', 0.065);
        tone(880, 1174.66, 0.18, 0.34, 'sine', 0.075);
        break;

      // Swayambhu Lanterns
      case 'lantern_ignite':
        noise(0, 0.38, 'lowpass', 900, 360, 1.0, 0.05);
        tone(440, 587.33, 0.06, 0.24, 'sine', 0.055);
        break;
      case 'lantern_chime':
        tone(659.25, 659.25, 0, 0.28, 'sine', 0.06);
        tone(987.77, 1318.51, 0.12, 0.34, 'sine', 0.05);
        break;

      // Sarangi Encore
      case 'sarangi_bow_1':
        tone(293.66, 329.63, 0, 0.32, 'sawtooth', 0.04);
        tone(329.63, 392, 0.22, 0.36, 'triangle', 0.065);
        break;
      case 'sarangi_bow_2':
        tone(392, 440, 0, 0.28, 'triangle', 0.065);
        tone(440, 587.33, 0.18, 0.38, 'sine', 0.07);
        break;

      // Phewa Yacht
      case 'yacht_wave':
        noise(0, 0.72, 'bandpass', 450, 1200, 0.9, 0.05);
        tone(349.23, 523.25, 0.08, 0.26, 'sine', 0.055);
        break;
      case 'yacht_horn':
        tone(261.63, 258, 0, 0.36, 'sawtooth', 0.048);
        tone(329.63, 326, 0, 0.36, 'triangle', 0.055);
        break;

      // Thamel Supercar
      case 'supercar_rev':
        tone(68, 220, 0, 0.38, 'sawtooth', 0.075);
        tone(136, 360, 0.06, 0.3, 'triangle', 0.05);
        break;
      case 'supercar_drift':
        noise(0, 0.45, 'bandpass', 1500, 2900, 4.2, 0.05);
        tone(240, 140, 0.02, 0.26, 'sawtooth', 0.045);
        break;
      case 'supercar_laser':
        tone(1480, 280, 0, 0.22, 'sawtooth', 0.065);
        tone(987.77, 1318.51, 0.08, 0.24, 'sine', 0.06);
        break;

      // Patan Royal Palace
      case 'palace_rise':
        tone(196, 293.66, 0, 0.38, 'triangle', 0.075);
        tone(392, 587.33, 0.14, 0.34, 'sine', 0.065);
        break;
      case 'palace_firework':
        tone(420, 1180, 0, 0.16, 'sine', 0.04);
        noise(0.14, 0.42, 'bandpass', 2200, 900, 1.1, 0.065);
        tone(783.99, 1046.5, 0.16, 0.24, 'triangle', 0.055);
        break;

      // Sagarmatha Summit
      case 'everest_wind':
        noise(0, 0.85, 'bandpass', 600, 1900, 2.5, 0.048);
        tone(261.63, 392, 0.1, 0.38, 'sine', 0.065);
        break;
      case 'everest_crown':
        tone(523.25, 523.25, 0, 0.22, 'triangle', 0.075);
        tone(659.25, 783.99, 0.1, 0.26, 'triangle', 0.075);
        tone(1046.5, 1318.51, 0.22, 0.42, 'sine', 0.08);
        break;

      // Annapurna Galaxy
      case 'galaxy_swell':
        tone(220, 440, 0, 0.52, 'sine', 0.07);
        tone(329.63, 659.25, 0.1, 0.48, 'triangle', 0.055);
        break;
      case 'galaxy_chime':
        tone(523.25, 783.99, 0, 0.26, 'sine', 0.06);
        tone(783.99, 1046.5, 0.12, 0.3, 'sine', 0.065);
        tone(1046.5, 1567.98, 0.24, 0.4, 'sine', 0.065);
        break;

      // Dashain Tika & Jamara
      case 'tika_blessing':
        tone(1046.5, 1046.5, 0, 0.26, 'sine', 0.065);
        tone(1567.98, 1567.98, 0.1, 0.3, 'triangle', 0.055);
        break;
      case 'jamara_rustle':
        noise(0, 0.42, 'bandpass', 1600, 3200, 1.8, 0.032);
        tone(523.25, 659.25, 0.08, 0.28, 'sine', 0.055);
        break;

      // Tihar Diyo & Rangoli
      case 'diyo_spark':
        noise(0, 0.34, 'highpass', 2200, 4600, 1.5, 0.038);
        tone(587.33, 880, 0.04, 0.24, 'sine', 0.06);
        break;
      case 'rangoli_chime':
        tone(783.99, 987.77, 0, 0.22, 'sine', 0.06);
        tone(1174.66, 1567.98, 0.12, 0.28, 'sine', 0.055);
        break;

      // Holi Pichkari & Abir
      case 'holi_splash':
        noise(0, 0.38, 'bandpass', 900, 3800, 1.3, 0.055);
        tone(340, 760, 0.04, 0.18, 'triangle', 0.065);
        break;
      case 'holi_burst':
        tone(523.25, 783.99, 0, 0.2, 'triangle', 0.07);
        tone(880, 1318.5, 0.1, 0.26, 'sine', 0.065);
        break;

      // Chhath Surya Arghya
      case 'chhath_dawn':
        tone(293.66, 440, 0, 0.42, 'sine', 0.068);
        tone(440, 659.25, 0.16, 0.4, 'triangle', 0.06);
        break;
      case 'chhath_ripple':
        noise(0, 0.56, 'bandpass', 500, 1400, 1.1, 0.042);
        tone(587.33, 880, 0.08, 0.28, 'sine', 0.055);
        break;

      // Steamed Yomari Platter
      case 'yomari_steam':
        noise(0, 0.48, 'bandpass', 1800, 3400, 2.0, 0.034);
        tone(440, 587.33, 0.06, 0.22, 'triangle', 0.055);
        break;
      case 'yomari_bell':
        tone(987.77, 987.77, 0, 0.22, 'sine', 0.06);
        tone(1318.5, 1318.5, 0.1, 0.26, 'sine', 0.055);
        break;

      // Pashupati Sacred Damaru
      case 'damaru_beat':
        tone(220, 110, 0, 0.14, 'triangle', 0.085);
        tone(246.94, 130, 0.16, 0.14, 'triangle', 0.08);
        tone(293.66, 150, 0.32, 0.16, 'triangle', 0.085);
        break;
      case 'trishul_bell':
        tone(1174.66, 1170, 0, 0.46, 'sine', 0.075);
        tone(2349.32, 2340, 0.02, 0.38, 'sine', 0.045);
        break;

      // Teej Crimson Madal
      case 'madal_dha':
        tone(165, 64, 0, 0.18, 'triangle', 0.09);
        tone(293.66, 180, 0.18, 0.14, 'sine', 0.07);
        break;
      case 'bangles_clink':
        tone(2093, 2217, 0, 0.14, 'sine', 0.05);
        tone(2637, 2793, 0.07, 0.16, 'sine', 0.048);
        tone(3136, 3322, 0.14, 0.18, 'sine', 0.045);
        break;

      // Gift Bundle Package
      case 'pack_bounce':
        tone(180, 62, 0, 0.16, 'triangle', 0.085);
        break;
      case 'pack_open':
        tone(440, 880, 0, 0.2, 'triangle', 0.065);
        noise(0.02, 0.18, 'highpass', 2400, 4200, 1.5, 0.03);
        break;
      case 'pack_coins':
        tone(1174.66, 1174.66, 0, 0.12, 'sine', 0.06);
        tone(1567.98, 1567.98, 0.09, 0.14, 'sine', 0.06);
        tone(2093, 2093, 0.18, 0.22, 'sine', 0.065);
        break;

      // Love Collection cues
      case 'heart_pulse':
        tone(145, 72, 0, 0.12, 'sine', 0.085);
        tone(659.25, 880, 0.09, 0.2, 'sine', 0.06);
        break;
      case 'kiss_pop':
        tone(520, 1180, 0, 0.12, 'sine', 0.065);
        tone(1046.5, 1318.5, 0.1, 0.22, 'triangle', 0.055);
        break;
      case 'letter_unseal':
        noise(0, 0.26, 'bandpass', 1600, 3200, 1.8, 0.035);
        tone(587.33, 880, 0.06, 0.26, 'sine', 0.065);
        break;
      case 'ring_sparkle':
        tone(1318.51, 1567.98, 0, 0.18, 'sine', 0.068);
        tone(1975.53, 2093, 0.1, 0.28, 'sine', 0.058);
        break;
      case 'wings_flutter':
        noise(0, 0.42, 'bandpass', 600, 2200, 1.4, 0.042);
        tone(523.25, 1046.5, 0.08, 0.34, 'triangle', 0.065);
        break;

      case 'default_chime':
      case 'combo_surge':
        tone(523.25, 659.25, 0, 0.14, 'triangle', 0.075);
        tone(659.25, 880, 0.055, 0.16, 'triangle', 0.075);
        tone(880, 1318.5, 0.11, 0.24, 'sine', 0.08);
        noise(0, 0.22, 'bandpass', 2200, 4800, 1.5, 0.032);
        break;
      default:
        tone(659.25, 880, 0, 0.18, 'sine', 0.06);
        break;
    }
  } catch {
    // Audio playback safely ignored if blocked
  }
}

// ============================================================================
// 3. Battery & Power-Efficiency Mode Hook (<20% auto or manual forced)
// ============================================================================
interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

export function usePowerEfficiency(autoEnabled: boolean, forcedEnabled: boolean) {
  const [batteryLevel, setBatteryLevel] = useState<number>(1);
  const [isCharging, setIsCharging] = useState<boolean>(true);
  const [batterySupported, setBatterySupported] = useState<boolean>(false);

  useEffect(() => {
    const nav = navigator as unknown as { getBattery?: () => Promise<BatteryManagerLike> };
    if (typeof nav?.getBattery !== 'function') return;

    let mounted = true;
    let batRef: BatteryManagerLike | null = null;
    const sync = () => {
      if (!mounted || !batRef) return;
      setBatteryLevel(batRef.level);
      setIsCharging(batRef.charging);
    };

    nav
      .getBattery()
      .then((bat) => {
        if (!mounted) return;
        batRef = bat;
        setBatterySupported(true);
        sync();
        bat.addEventListener('levelchange', sync);
        bat.addEventListener('chargingchange', sync);
      })
      .catch(() => {});

    return () => {
      mounted = false;
      if (batRef) {
        batRef.removeEventListener('levelchange', sync);
        batRef.removeEventListener('chargingchange', sync);
      }
    };
  }, []);

  const lowBatteryTriggered = autoEnabled && batterySupported && !isCharging && batteryLevel < 0.2;
  const isPowerSaving = forcedEnabled || lowBatteryTriggered;

  return {
    isPowerSaving,
    lowBatteryTriggered,
    batteryPct: Math.round(batteryLevel * 100),
    isCharging,
    batterySupported,
  };
}

// ============================================================================
// 4. FPS Performance Monitor Hook (adaptive 3D complexity in LiveRoomScreen)
// ============================================================================
export type RenderQualityTier = 'high' | 'balanced' | 'eco';

export function useFpsPerformance(active: boolean, powerSaving = false) {
  const [fps, setFps] = useState<number>(60);

  useEffect(() => {
    if (!active || typeof window === 'undefined') return;
    let frameCount = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      frameCount += 1;
      const elapsed = now - lastTime;
      if (elapsed >= 1000) {
        const measured = Math.min(60, Math.max(15, Math.round((frameCount * 1000) / elapsed)));
        setFps(measured);
        frameCount = 0;
        lastTime = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [active]);

  const qualityTier: RenderQualityTier =
    powerSaving || fps < 32 ? 'eco' : fps < 48 ? 'balanced' : 'high';
  const confettiParticleLimit = qualityTier === 'eco' ? 18 : qualityTier === 'balanced' ? 42 : 76;
  const glowIntensityClass =
    qualityTier === 'eco' ? 'opacity-40' : qualityTier === 'balanced' ? 'opacity-75' : 'opacity-100';

  return {
    fps: powerSaving ? Math.min(fps, 30) : fps,
    qualityTier,
    confettiParticleLimit,
    glowIntensityClass,
  };
}

// ============================================================================
// 5. Last-5 Video Offline Cache + Search History Local Storage
// ============================================================================
const OFFLINE_VIDEO_CACHE_KEY = 'AVYRA_offline_last5_videos_v1';
const SEARCH_HISTORY_KEY = 'AVYRA_discover_search_history_v1';

export function cacheLatestVideos(posts: VideoPost[]): VideoPost[] {
  const top5 = posts.slice(0, 5);
  try {
    localStorage.setItem(OFFLINE_VIDEO_CACHE_KEY, JSON.stringify(top5));
  } catch {
    // Ignore quota errors
  }
  return top5;
}

export function getCachedOfflineVideos(): VideoPost[] {
  try {
    const raw = localStorage.getItem(OFFLINE_VIDEO_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function loadSearchHistory(): string[] {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return ['#Pokhara', 'Sarangi', 'Momo'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function saveSearchHistoryTerm(term: string): string[] {
  const clean = term.trim();
  if (!clean) return loadSearchHistory();
  const prev = loadSearchHistory().filter((t) => t.toLowerCase() !== clean.toLowerCase());
  const next = [clean, ...prev].slice(0, 8);
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore errors
  }
  return next;
}

export function removeSearchHistoryTerm(term: string): string[] {
  const next = loadSearchHistory().filter((t) => t !== term);
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore errors
  }
  return next;
}

export function clearSearchHistory(): string[] {
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify([]));
  } catch {
    // Ignore errors
  }
  return [];
}

// ============================================================================
// 6. Bilingual EN / Nepali Translation Helper
// ============================================================================
const I18N_MAP = {
  en: {
    home: 'Home',
    discover: 'Discover',
    create: 'Create',
    inbox: 'Inbox',
    profile: 'Profile',
    liveHub: 'LIVE Hub',
    alerts: 'Alerts',
    wallet: 'Wallet',
    gifts: 'Gifts',
    settings: 'Settings',
    backend: 'Backend',
    forYou: 'For You',
    following: 'Following',
    live: 'LIVE',
    trendingNepal: 'Trending in Nepal',
    offlineBanner: 'Offline Mode â€” Playing from last 5 cached Nepal videos',
    settingsTitle: 'Settings & Privacy',
    languageLabel: 'App Language',
    powerModeLabel: 'Power-Efficiency Mode',
    hapticsLabel: '3D Haptic Feedback',
    spatialAudioLabel: '3D Spatial PK Audio',
    insightsTitle: 'Creator Insights (D3 Analytics)',
  },
  ne: {
    home: 'à¤—à¥ƒà¤¹à¤ªà¥ƒà¤·à¥à¤ ',
    discover: 'à¤–à¥‹à¤œà¥à¤¨à¥à¤¹à¥‹à¤¸à¥',
    create: 'à¤¸à¤¿à¤°à¥à¤œà¤¨à¤¾',
    inbox: 'à¤¸à¤¨à¥à¤¦à¥‡à¤¶',
    profile: 'à¤ªà¥à¤°à¥‹à¤«à¤¾à¤‡à¤²',
    liveHub: 'à¤²à¤¾à¤‡à¤­ à¤¹à¤¬',
    alerts: 'à¤¸à¥‚à¤šà¤¨à¤¾à¤¹à¤°à¥‚',
    wallet: 'à¤µà¤¾à¤²à¥‡à¤Ÿ',
    gifts: 'à¤‰à¤ªà¤¹à¤¾à¤°',
    settings: 'à¤¸à¥‡à¤Ÿà¤¿à¤™à¤¹à¤°à¥‚',
    backend: 'à¤¬à¥à¤¯à¤¾à¤•à¤à¤¨à¥à¤¡',
    forYou: 'à¤¤à¤ªà¤¾à¤ˆà¤‚à¤•à¥‹ à¤²à¤¾à¤—à¤¿',
    following: 'à¤«à¤²à¥‹ à¤—à¤°à¤¿à¤à¤•à¥‹',
    live: 'à¤²à¤¾à¤‡à¤­',
    trendingNepal: 'à¤¨à¥‡à¤ªà¤¾à¤²à¤®à¤¾ à¤Ÿà¥à¤°à¥‡à¤¨à¥à¤¡à¤¿à¤™',
    offlineBanner: 'à¤…à¤«à¤²à¤¾à¤‡à¤¨ à¤®à¥‹à¤¡ â€” à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ à¥« à¤­à¤¿à¤¡à¤¿à¤¯à¥‹à¤¹à¤°à¥‚ à¤¦à¥‡à¤–à¤¾à¤‡à¤à¤¦à¥ˆà¤›',
    settingsTitle: 'à¤¸à¥‡à¤Ÿà¤¿à¤™ à¤° à¤—à¥‹à¤ªà¤¨à¥€à¤¯à¤¤à¤¾',
    languageLabel: 'à¤à¤ª à¤­à¤¾à¤·à¤¾',
    powerModeLabel: 'à¤ªà¤¾à¤µà¤°-à¤¬à¤šà¤¤ à¤®à¥‹à¤¡',
    hapticsLabel: 'à¥©à¤¡à¥€ à¤¹à¥à¤¯à¤¾à¤ªà¥à¤Ÿà¤¿à¤• à¤•à¤®à¥à¤ªà¤¨',
    spatialAudioLabel: 'à¥©à¤¡à¥€ à¤¸à¥à¤ªà¥‡à¤¸à¤¿à¤¯à¤² à¤…à¤¡à¤¿à¤¯à¥‹',
    insightsTitle: 'à¤•à¥à¤°à¤¿à¤à¤Ÿà¤° à¤‡à¤¨à¤¸à¤¾à¤‡à¤Ÿà¥à¤¸ (D3 à¤µà¤¿à¤¶à¥à¤²à¥‡à¤·à¤£)',
  },
} as const;

export function getAVYRACopy(language: string) {
  const isNepali = language.toLowerCase().includes('à¤¨à¥‡à¤ªà¤¾à¤²à¥€') || language.toLowerCase().includes('nepali');
  return isNepali ? I18N_MAP.ne : I18N_MAP.en;
}

