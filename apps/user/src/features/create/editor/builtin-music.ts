import type { BuiltinMusicId } from './types'

export interface BuiltinMusicDefinition {
  id: BuiltinMusicId
  title: string
  artist: string
  license: string
  duration: number
  bpm: number
  mood: string
}

export const BUILTIN_MUSIC: readonly BuiltinMusicDefinition[] = [
  {
    id: 'sunset-drive',
    title: 'Sunset Drive',
    artist: 'TikNP Studio',
    license: 'Original procedural instrumental',
    duration: 60,
    bpm: 96,
    mood: 'Warm synthwave with soft drums and mellow chords.',
  },
  {
    id: 'soft-focus',
    title: 'Soft Focus',
    artist: 'TikNP Studio',
    license: 'Original procedural instrumental',
    duration: 60,
    bpm: 72,
    mood: 'Airy ambient pads with sparse bell-like notes.',
  },
  {
    id: 'neon-pulse',
    title: 'Neon Pulse',
    artist: 'TikNP Studio',
    license: 'Original procedural instrumental',
    duration: 60,
    bpm: 124,
    mood: 'Bright electronic arpeggios with a steady dance pulse.',
  },
  {
    id: 'acoustic-bloom',
    title: 'Acoustic Bloom',
    artist: 'TikNP Studio',
    license: 'Original procedural instrumental',
    duration: 60,
    bpm: 108,
    mood: 'Light plucked tones, warm bass, and a gentle shuffle.',
  },
]

interface MusicMood {
  bpm: number
  chords: readonly (readonly number[])[]
  lead: readonly number[]
  leadEvery: number
  padVolume: number
  leadVolume: number
  drums: 'soft'|'none'|'electronic'|'acoustic'
}

const MOODS: Record<BuiltinMusicId, MusicMood> = {
  'sunset-drive': {
    bpm: 96,
    chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
    lead: [76, 72, 69, 72, 67, 64, 67, 69, 72, 76, 74, 72, 69, 67, 64, 67],
    leadEvery: 1,
    padVolume: 0.026,
    leadVolume: 0.052,
    drums: 'soft',
  },
  'soft-focus': {
    bpm: 72,
    chords: [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 53]],
    lead: [72, 76, 79, 76, 74, 71, 67, 71, 69, 72, 76, 72, 71, 67, 64, 67],
    leadEvery: 2,
    padVolume: 0.038,
    leadVolume: 0.042,
    drums: 'none',
  },
  'neon-pulse': {
    bpm: 124,
    chords: [[40, 43, 47], [36, 40, 43], [43, 47, 50], [38, 42, 45]],
    lead: [76, 79, 83, 79, 74, 78, 81, 78, 79, 83, 86, 83, 81, 78, 74, 78],
    leadEvery: 1,
    padVolume: 0.02,
    leadVolume: 0.04,
    drums: 'electronic',
  },
  'acoustic-bloom': {
    bpm: 108,
    chords: [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48]],
    lead: [72, 76, 79, 76, 74, 71, 67, 71, 69, 72, 76, 72, 71, 67, 64, 67],
    leadEvery: 2,
    padVolume: 0.022,
    leadVolume: 0.06,
    drums: 'acoustic',
  },
}

interface Voice {
  nodes: AudioNode[]
  sources: AudioScheduledSourceNode[]
}

function midiFrequency(note: number): number {
  return 440 * 2 ** ((note - 69) / 12)
}

function clampOffset(value: number, stepDuration: number): number {
  const offset = Number.isFinite(value) ? Math.max(0, value) : 0
  return Math.min(offset, 60 - stepDuration)
}

function createNoiseBuffer(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate)
  const channel = buffer.getChannelData(0)
  let seed = 0x2f6e2b1
  for (let index = 0; index < channel.length; index += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    channel[index] = (seed / 0xffffffff) * 2 - 1
  }
  return buffer
}

export function scheduleBuiltinMusic(
  context: AudioContext,
  destination: AudioNode,
  id: BuiltinMusicId,
  startAt: number,
  duration: number,
  offsetSeconds = 0,
): () => void {
  const mood = MOODS[id]
  if (!mood) throw new Error('This built-in music selection is unavailable. Choose another track.')

  const requestedStart = Number.isFinite(startAt) ? startAt : context.currentTime + 0.05
  const safeStart = Math.max(requestedStart, context.currentTime + 0.01)
  const safeDuration = Math.min(60, Math.max(0, Number.isFinite(duration) ? duration : 0))
  const endAt = safeStart + safeDuration
  if (safeDuration <= 0) return () => {}

  const master = context.createGain()
  const fadeInEnd = Math.min(endAt, safeStart + 0.04)
  const fadeOutStart = Math.max(fadeInEnd, endAt - Math.min(0.18, safeDuration / 3))
  master.gain.setValueAtTime(0, safeStart)
  master.gain.linearRampToValueAtTime(0.9, fadeInEnd)
  master.gain.setValueAtTime(0.9, fadeOutStart)
  master.gain.linearRampToValueAtTime(0, endAt)
  master.connect(destination)

  const activeVoices = new Set<Voice>()
  const noiseBuffer = createNoiseBuffer(context)
  const stepDuration = 60 / mood.bpm / 2
  const safeOffset = clampOffset(offsetSeconds, stepDuration)
  let nextStep = Math.floor(safeOffset / stepDuration)
  let nextStepTime = safeStart + 0.03 + safeOffset - nextStep * stepDuration
  let stopped = false

  const register = (voice: Voice) => {
    activeVoices.add(voice)
    const finalSource = voice.sources[voice.sources.length - 1]
    finalSource.onended = () => {
      activeVoices.delete(voice)
      voice.nodes.forEach(node => {
        try { node.disconnect() } catch { }
      })
    }
  }

  const playTone = (
    frequency: number,
    time: number,
    length: number,
    type: OscillatorType,
    volume: number,
    attack = 0.012,
    detune = 0,
  ) => {
    if (time >= endAt || stopped) return
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const safeLength = Math.max(0.04, Math.min(length, endAt - time))
    const safeAttack = Math.min(attack, safeLength * 0.4)
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, time)
    oscillator.detune.setValueAtTime(detune, time)
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.linearRampToValueAtTime(volume, time + safeAttack)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + safeLength)
    oscillator.connect(gain)
    gain.connect(master)
    register({ nodes: [oscillator, gain], sources: [oscillator] })
    oscillator.start(time)
    oscillator.stop(time + safeLength + 0.02)
  }

  const playNoise = (
    time: number,
    length: number,
    volume: number,
    filterType: BiquadFilterType,
    frequency: number,
  ) => {
    if (time >= endAt || stopped) return
    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    const gain = context.createGain()
    const safeLength = Math.max(0.025, Math.min(length, endAt - time))
    source.buffer = noiseBuffer
    filter.type = filterType
    filter.frequency.setValueAtTime(frequency, time)
    gain.gain.setValueAtTime(volume, time)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + safeLength)
    source.connect(filter)
    filter.connect(gain)
    gain.connect(master)
    register({ nodes: [source, filter, gain], sources: [source] })
    source.start(time)
    source.stop(time + safeLength + 0.01)
  }

  const playKick = (time: number, volume: number) => {
    if (time >= endAt || stopped) return
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(145, time)
    oscillator.frequency.exponentialRampToValueAtTime(48, time + 0.13)
    gain.gain.setValueAtTime(volume, time)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.24)
    oscillator.connect(gain)
    gain.connect(master)
    register({ nodes: [oscillator, gain], sources: [oscillator] })
    oscillator.start(time)
    oscillator.stop(time + 0.25)
  }

  const scheduleStep = (step: number, time: number) => {
    const chordIndex = Math.floor(step / 8) % mood.chords.length
    const chord = mood.chords[chordIndex]
    const barStep = step % 8

    if (barStep === 0) {
      chord.forEach((note, index) => {
        playTone(midiFrequency(note), time, stepDuration * 7.7, 'sine', mood.padVolume, 0.24, index % 2 === 0 ? -4 : 4)
      })
    }

    if (barStep === 0 || barStep === 4) {
      const bassNote = chord[0] - 12 + (barStep === 4 ? 7 : 0)
      playTone(midiFrequency(bassNote), time, stepDuration * 1.55, 'triangle', 0.075, 0.018)
    }

    if (step % mood.leadEvery === 0) {
      const note = mood.lead[step % mood.lead.length]
      playTone(midiFrequency(note), time, stepDuration * 1.35, mood.drums === 'acoustic' ? 'triangle' : 'sine', mood.leadVolume, 0.008)
      if (mood.drums === 'electronic') {
        playTone(midiFrequency(note + 12), time, stepDuration * 0.55, 'triangle', mood.leadVolume * 0.28, 0.006, 3)
      }
    }

    if (mood.drums === 'soft' || mood.drums === 'acoustic' || mood.drums === 'electronic') {
      if (barStep === 0 || barStep === 4) playKick(time, mood.drums === 'electronic' ? 0.16 : 0.11)
      if (barStep === 4) playNoise(time, 0.12, mood.drums === 'electronic' ? 0.07 : 0.038, 'bandpass', 1800)
      const hatEvery = mood.drums === 'electronic' ? 1 : 2
      if (step % hatEvery === 0) playNoise(time, 0.045, mood.drums === 'electronic' ? 0.025 : 0.014, 'highpass', 7200)
    }
  }

  const scheduleAhead = () => {
    if (stopped) return
    if (context.currentTime >= endAt) {
      stop()
      return
    }
    const horizon = Math.min(context.currentTime + 0.35, endAt)
    while (nextStepTime < horizon && nextStepTime < endAt) {
      scheduleStep(nextStep, nextStepTime)
      nextStep += 1
      nextStepTime += stepDuration
    }
  }

  const stop = () => {
    if (stopped) return
    stopped = true
    clearInterval(timer)
    const now = context.currentTime
    try {
      master.gain.cancelScheduledValues(now)
      master.gain.setValueAtTime(0, now)
    } catch { }
    activeVoices.forEach(voice => {
      voice.sources.forEach(source => {
        try { source.stop(now) } catch { }
      })
      voice.nodes.forEach(node => {
        try { node.disconnect() } catch { }
      })
    })
    activeVoices.clear()
    try { master.disconnect() } catch { }
  }

  scheduleAhead()
  const timer = setInterval(scheduleAhead, 100)
  return stop
}
