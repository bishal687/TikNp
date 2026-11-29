import {
  FILTERS,
  clampOverlay,
  getPreset,
  outputDuration,
} from './model'
import type {
  EditorFilterDefinition,
  FilterTreatment,
  PresetVisualTreatment,
} from './model'
import type {
  EditorProject,
  PresetId,
  TextOverlay,
} from './types'

let grainTile: HTMLCanvasElement|null = null
const grainPatterns = new WeakMap<CanvasRenderingContext2D, CanvasPattern>()

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value))
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback
}

function getFilter(id: EditorProject['filter']): EditorFilterDefinition {
  return FILTERS.find(filter => filter.id === id) ?? FILTERS[0]
}

function applyFilterTreatment(
  ctx: CanvasRenderingContext2D,
  treatment: FilterTreatment,
  intensity: number,
  width: number,
  height: number,
) {
  const amount = clamp(finiteOr(intensity, 0), 0, 1)
  if (amount <= 0) return

  ctx.save()
  if (treatment.monochrome > 0) {
    ctx.globalCompositeOperation = 'color'
    ctx.fillStyle = `rgba(128, 128, 128, ${clamp(treatment.monochrome * amount, 0, 1)})`
    ctx.fillRect(0, 0, width, height)
  }

  if (treatment.saturation < 1) {
    ctx.globalCompositeOperation = 'saturation'
    ctx.fillStyle = `rgba(128, 128, 128, ${clamp((1 - treatment.saturation) * amount, 0, 1)})`
    ctx.fillRect(0, 0, width, height)
  } else if (treatment.saturation > 1) {
    ctx.globalCompositeOperation = 'saturation'
    ctx.fillStyle = `rgba(38, 126, 255, ${clamp((treatment.saturation - 1) * amount * 0.42, 0, 0.45)})`
    ctx.fillRect(0, 0, width, height)
  }

  if (treatment.warmth > 0) {
    ctx.globalCompositeOperation = 'soft-light'
    ctx.fillStyle = `rgba(255, 151, 61, ${clamp(treatment.warmth * amount * 0.52, 0, 0.6)})`
    ctx.fillRect(0, 0, width, height)
  } else if (treatment.warmth < 0) {
    ctx.globalCompositeOperation = 'soft-light'
    ctx.fillStyle = `rgba(45, 126, 255, ${clamp(-treatment.warmth * amount * 0.5, 0, 0.6)})`
    ctx.fillRect(0, 0, width, height)
  }

  if (treatment.exposure > 1) {
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = `rgba(255, 248, 235, ${clamp((treatment.exposure - 1) * amount * 0.72, 0, 0.2)})`
    ctx.fillRect(0, 0, width, height)
  } else if (treatment.exposure < 1) {
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = `rgba(18, 18, 24, ${clamp((1 - treatment.exposure) * amount * 0.7, 0, 0.2)})`
    ctx.fillRect(0, 0, width, height)
  }

  if (treatment.contrast > 1) {
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = `rgba(12, 12, 18, ${clamp((treatment.contrast - 1) * amount * 0.32, 0, 0.16)})`
    ctx.fillRect(0, 0, width, height)
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = `rgba(255, 255, 255, ${clamp((treatment.contrast - 1) * amount * 0.1, 0, 0.08)})`
    ctx.fillRect(0, 0, width, height)
  } else if (treatment.contrast < 1) {
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = `rgba(238, 232, 220, ${clamp((1 - treatment.contrast) * amount * 0.38, 0, 0.18)})`
    ctx.fillRect(0, 0, width, height)
  }

  if (treatment.fade > 0) {
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = `rgba(239, 220, 190, ${clamp(treatment.fade * amount * 0.3, 0, 0.2)})`
    ctx.fillRect(0, 0, width, height)
  }
  ctx.restore()
}

function getGrainTile(): HTMLCanvasElement {
  if (grainTile) return grainTile
  const tile = document.createElement('canvas')
  tile.width = 128
  tile.height = 128
  const tileContext = tile.getContext('2d')
  if (!tileContext) return tile
  const image = tileContext.createImageData(tile.width, tile.height)
  for (let y = 0; y < tile.height; y += 1) {
    for (let x = 0; x < tile.width; x += 1) {
      const hash = ((x * 73 + y * 151 + x * y * 19) ^ (x << 5) ^ (y << 7)) & 255
      const value = 112 + (hash % 33)
      const offset = (y * tile.width + x) * 4
      image.data[offset] = value
      image.data[offset + 1] = value
      image.data[offset + 2] = value
      image.data[offset + 3] = 255
    }
  }
  tileContext.putImageData(image, 0, 0)
  grainTile = tile
  return tile
}

function drawGrain(
  ctx: CanvasRenderingContext2D,
  strength: number,
  width: number,
  height: number,
  time: number,
) {
  if (strength <= 0) return
  const tile = getGrainTile()
  let pattern: CanvasPattern|null|undefined = grainPatterns.get(ctx)
  if (!pattern) {
    pattern = ctx.createPattern(tile, 'repeat')
    if (!pattern) return
    grainPatterns.set(ctx, pattern)
  }
  const frame = Math.floor(time * 12)
  const offsetX = ((frame * 37) % 17) - 8
  const offsetY = ((frame * 61) % 19) - 9
  const scale = Math.max(width, height) / 1080
  pattern.setTransform({ a: scale, b: 0, c: 0, d: scale, e: offsetX * scale, f: offsetY * scale })
  ctx.save()
  ctx.globalCompositeOperation = 'soft-light'
  ctx.globalAlpha = clamp(strength * 0.42, 0, 0.3)
  ctx.fillStyle = pattern
  ctx.fillRect(0, 0, width, height)
  ctx.restore()
}

function drawVignette(ctx: CanvasRenderingContext2D, strength: number, width: number, height: number) {
  if (strength <= 0) return
  const radius = Math.max(width, height) * 0.76
  const gradient = ctx.createRadialGradient(width / 2, height / 2, radius * 0.28, width / 2, height / 2, radius)
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0)')
  gradient.addColorStop(0.58, 'rgba(0, 0, 0, 0)')
  gradient.addColorStop(1, `rgba(4, 5, 10, ${clamp(strength, 0, 0.75)})`)
  ctx.save()
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
  ctx.restore()
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  strength: number,
  width: number,
  height: number,
  color = '#fff4de',
) {
  if (strength <= 0) return
  const lineWidth = Math.max(1, Math.min(width, height) * 0.004 * strength)
  const inset = lineWidth * 2.2
  ctx.save()
  ctx.globalAlpha = clamp(0.18 + strength * 0.35, 0, 0.65)
  ctx.strokeStyle = color
  ctx.lineWidth = lineWidth
  ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2)
  ctx.restore()
}

function drawLinearWash(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  stops: readonly [number, string][],
  operation: GlobalCompositeOperation = 'soft-light',
) {
  const gradient = ctx.createLinearGradient(0, 0, width, height)
  stops.forEach(([position, color]) => gradient.addColorStop(position, color))
  ctx.save()
  ctx.globalCompositeOperation = operation
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
  ctx.restore()
}

function drawPresetGradient(
  ctx: CanvasRenderingContext2D,
  gradientName: PresetVisualTreatment['gradient'],
  amount: number,
  width: number,
  height: number,
) {
  if (gradientName === 'none') return

  if (gradientName === 'editorial') {
    const top = ctx.createLinearGradient(0, 0, 0, height * 0.3)
    top.addColorStop(0, `rgba(8, 9, 12, ${0.42 * amount})`)
    top.addColorStop(1, 'rgba(8, 9, 12, 0)')
    const bottom = ctx.createLinearGradient(0, height, 0, height * 0.7)
    bottom.addColorStop(0, `rgba(8, 9, 12, ${0.42 * amount})`)
    bottom.addColorStop(1, 'rgba(8, 9, 12, 0)')
    ctx.save()
    ctx.fillStyle = top
    ctx.fillRect(0, 0, width, height * 0.3)
    ctx.fillStyle = bottom
    ctx.fillRect(0, height * 0.7, width, height * 0.3)
    ctx.restore()
    return
  }

  if (gradientName === 'neon') {
    const cyan = ctx.createLinearGradient(0, 0, width * 0.55, height)
    cyan.addColorStop(0, `rgba(20, 238, 255, ${0.34 * amount})`)
    cyan.addColorStop(1, 'rgba(20, 238, 255, 0)')
    const magenta = ctx.createLinearGradient(width, 0, width * 0.45, height)
    magenta.addColorStop(0, `rgba(255, 38, 198, ${0.36 * amount})`)
    magenta.addColorStop(1, 'rgba(255, 38, 198, 0)')
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = cyan
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = magenta
    ctx.fillRect(0, 0, width, height)
    ctx.restore()
    return
  }

  if (gradientName === 'mono') {
    drawLinearWash(ctx, width, height, [
      [0, `rgba(255, 255, 255, ${0.16 * amount})`],
      [0.5, 'rgba(128, 128, 128, 0)'],
      [1, `rgba(0, 0, 0, ${0.2 * amount})`],
    ], 'source-over')
    return
  }

  type GradientWash = { stops: readonly [number, string][]; operation: GlobalCompositeOperation }
  const washes: Record<Exclude<PresetVisualTreatment['gradient'], 'none'|'editorial'|'neon'|'mono'>, readonly GradientWash[]> = {
    golden: [{
      operation: 'soft-light',
      stops: [
        [0, `rgba(255, 183, 83, ${0.28 * amount})`],
        [0.48, 'rgba(255, 152, 74, 0)'],
        [1, `rgba(94, 46, 24, ${0.16 * amount})`],
      ],
    }],
    blue: [{
      operation: 'soft-light',
      stops: [
        [0, `rgba(77, 169, 255, ${0.34 * amount})`],
        [0.52, 'rgba(70, 120, 210, 0)'],
        [1, `rgba(8, 22, 68, ${0.28 * amount})`],
      ],
    }],
    peach: [
      {
        operation: 'screen',
        stops: [
          [0, `rgba(255, 181, 163, ${0.3 * amount})`],
          [0.55, 'rgba(255, 222, 206, 0)'],
          [1, 'rgba(255, 222, 206, 0)'],
        ],
      },
      {
        operation: 'soft-light',
        stops: [
          [0, 'rgba(244, 143, 166, 0)'],
          [0.45, 'rgba(244, 143, 166, 0)'],
          [1, `rgba(244, 143, 166, ${0.2 * amount})`],
        ],
      },
    ],
    soft: [{
      operation: 'screen',
      stops: [
        [0, `rgba(255, 218, 229, ${0.2 * amount})`],
        [0.52, `rgba(255, 249, 235, ${0.12 * amount})`],
        [1, `rgba(190, 220, 255, ${0.18 * amount})`],
      ],
    }],
    dream: [{
      operation: 'screen',
      stops: [
        [0, `rgba(221, 190, 255, ${0.26 * amount})`],
        [0.46, 'rgba(255, 224, 242, 0)'],
        [1, `rgba(164, 220, 255, ${0.24 * amount})`],
      ],
    }],
    candy: [{
      operation: 'screen',
      stops: [
        [0, `rgba(255, 100, 190, ${0.28 * amount})`],
        [0.5, 'rgba(255, 240, 180, 0)'],
        [1, `rgba(55, 224, 255, ${0.26 * amount})`],
      ],
    }],
    infrared: [{
      operation: 'soft-light',
      stops: [
        [0, `rgba(255, 55, 205, ${0.34 * amount})`],
        [0.48, 'rgba(140, 80, 255, 0)'],
        [1, `rgba(30, 235, 255, ${0.32 * amount})`],
      ],
    }],
    chrome: [
      {
        operation: 'screen',
        stops: [
          [0, `rgba(236, 254, 255, ${0.3 * amount})`],
          [0.36, 'rgba(148, 163, 184, 0)'],
          [1, 'rgba(148, 163, 184, 0)'],
        ],
      },
      {
        operation: 'soft-light',
        stops: [
          [0, 'rgba(30, 41, 59, 0)'],
          [0.48, 'rgba(30, 41, 59, 0)'],
          [0.68, `rgba(30, 41, 59, ${0.24 * amount})`],
          [1, `rgba(30, 41, 59, ${0.12 * amount})`],
        ],
      },
      {
        operation: 'screen',
        stops: [
          [0, 'rgba(207, 250, 254, 0)'],
          [0.68, 'rgba(207, 250, 254, 0)'],
          [1, `rgba(207, 250, 254, ${0.22 * amount})`],
        ],
      },
    ],
  }
  washes[gradientName].forEach(wash => {
    drawLinearWash(ctx, width, height, wash.stops, wash.operation)
  })
}

function drawPresetVisuals(
  ctx: CanvasRenderingContext2D,
  treatment: PresetVisualTreatment,
  intensity: number,
  width: number,
  height: number,
  time = 0,
  duration = 0,
) {
  const amount = clamp(finiteOr(intensity, 0), 0, 1)
  if (amount <= 0) return
  const progress = duration > 0 ? clamp(time / duration, 0, 1) : 0

  drawPresetGradient(ctx, treatment.gradient, amount, width, height)

  if (treatment.lightLeak > 0) {
    const radius = Math.max(width, height) * 0.7
    const phase = progress * Math.PI * 2
    const leakX = width * (0.9 + Math.sin(phase + 0.4) * 0.08)
    const leakY = height * (0.12 + Math.cos(phase) * 0.05)
    const leak = ctx.createRadialGradient(leakX, leakY, 0, leakX, leakY, radius)
    leak.addColorStop(0, `rgba(255, 193, 93, ${clamp(treatment.lightLeak * amount * 0.46, 0, 0.45)})`)
    leak.addColorStop(0.38, `rgba(255, 133, 62, ${treatment.lightLeak * amount * 0.12})`)
    leak.addColorStop(1, 'rgba(255, 133, 62, 0)')
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = leak
    ctx.fillRect(0, 0, width, height)
    ctx.restore()
  }

  if (treatment.glow > 0) {
    const radius = Math.max(width, height) * 0.62
    const glowX = width * (0.5 + Math.sin(progress * Math.PI * 2) * 0.025)
    const glowY = height * (0.42 + Math.cos(progress * Math.PI * 2) * 0.018)
    const glow = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, radius)
    glow.addColorStop(0, `rgba(255, 250, 238, ${clamp(treatment.glow * amount * 0.28, 0, 0.3)})`)
    glow.addColorStop(1, 'rgba(255, 250, 238, 0)')
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, width, height)
    ctx.restore()
  }

  drawVignette(ctx, treatment.vignette * amount, width, height)
  drawGrain(ctx, treatment.grain * amount, width, height, time)

  if (treatment.letterbox > 0) {
    const barHeight = height * treatment.letterbox * amount
    ctx.save()
    ctx.fillStyle = '#050609'
    ctx.fillRect(0, 0, width, barHeight)
    ctx.fillRect(0, height - barHeight, width, barHeight)
    ctx.restore()
  }

  if (treatment.gradient === 'neon') {
    drawFrame(ctx, treatment.frame * amount, width, height, '#74f5ff')
    const lineWidth = Math.max(1, Math.min(width, height) * 0.0025 * amount)
    const inset = lineWidth * 5
    ctx.save()
    ctx.globalAlpha = 0.4 * amount
    ctx.strokeStyle = '#ff47cd'
    ctx.lineWidth = lineWidth
    ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2)
    ctx.restore()
  } else {
    drawFrame(ctx, treatment.frame * amount, width, height, treatment.frameColor)
  }
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const safeRadius = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + safeRadius, y)
  ctx.lineTo(x + width - safeRadius, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + safeRadius)
  ctx.lineTo(x + width, y + height - safeRadius)
  ctx.quadraticCurveTo(x + width, y + height, x + width - safeRadius, y + height)
  ctx.lineTo(x + safeRadius, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - safeRadius)
  ctx.lineTo(x, y + safeRadius)
  ctx.quadraticCurveTo(x, y, x + safeRadius, y)
  ctx.closePath()
}

function splitLongWord(ctx: CanvasRenderingContext2D, word: string, maxWidth: number): string[] {
  const parts: string[] = []
  let current = ''
  for (const character of word) {
    if (current && ctx.measureText(current + character).width > maxWidth) {
      parts.push(current)
      current = character
    } else {
      current += character
    }
  }
  if (current) parts.push(current)
  return parts
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split(/\r?\n/)) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      lines.push('')
      continue
    }
    let line = ''
    for (const word of words) {
      const pieces = ctx.measureText(word).width > maxWidth ? splitLongWord(ctx, word, maxWidth) : [word]
      for (const piece of pieces) {
        const candidate = line ? `${line} ${piece}` : piece
        if (line && ctx.measureText(candidate).width > maxWidth) {
          lines.push(line)
          line = piece
        } else {
          line = candidate
        }
      }
    }
    if (line) lines.push(line)
  }
  if (lines.length > 10) {
    const visible = lines.slice(0, 10)
    visible[visible.length - 1] = `${visible[visible.length - 1].replace(/[.…]+$/, '')}…`
    return visible
  }
  return lines
}

function drawTextOverlay(
  ctx: CanvasRenderingContext2D,
  overlay: TextOverlay,
  outputTime: number,
  duration: number,
  width: number,
  height: number,
) {
  const safeOverlay = clampOverlay(overlay, duration)
  if (!safeOverlay.text.trim() || duration <= 0) return
  if (outputTime < safeOverlay.start || outputTime > safeOverlay.end) return

  const scale = Math.max(width, height) / 1080
  const fontSize = Math.max(8, safeOverlay.size * scale)
  const lineHeight = fontSize * 1.2
  const fontWeight = safeOverlay.style === 'caption' ? 800 : safeOverlay.style === 'outline' ? 750 : 600
  ctx.save()
  ctx.font = `${fontWeight} ${fontSize}px Inter, "Segoe UI", Arial, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const maxWidth = width * 0.82
  const lines = wrapText(ctx, safeOverlay.text, maxWidth)
  if (lines.length === 0) {
    ctx.restore()
    return
  }

  const fade = clamp(
    Math.min((outputTime - safeOverlay.start) / 0.18, (safeOverlay.end - outputTime) / 0.18),
    0,
    1,
  )
  const centerX = safeOverlay.x * width
  const centerY = safeOverlay.y * height
  const blockHeight = lines.length * lineHeight
  const firstLineY = centerY - blockHeight / 2 + lineHeight / 2

  if (safeOverlay.style === 'caption') {
    const textWidth = Math.min(maxWidth, Math.max(...lines.map(line => ctx.measureText(line).width)))
    const paddingX = fontSize * 0.42
    const paddingY = fontSize * 0.2
    roundedRect(
      ctx,
      centerX - textWidth / 2 - paddingX,
      centerY - blockHeight / 2 - paddingY,
      textWidth + paddingX * 2,
      blockHeight + paddingY * 2,
      fontSize * 0.22,
    )
    ctx.fillStyle = `rgba(8, 10, 15, ${0.72 * fade})`
    ctx.fill()
  }

  ctx.globalAlpha = fade
  ctx.fillStyle = safeOverlay.color
  lines.forEach((line, index) => {
    const y = firstLineY + index * lineHeight
    if (safeOverlay.style === 'outline') {
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)'
      ctx.lineWidth = Math.max(2, fontSize * 0.12)
      ctx.lineJoin = 'round'
      ctx.strokeText(line, centerX, y)
    } else if (safeOverlay.style === 'plain') {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.32)'
      ctx.shadowBlur = fontSize * 0.12
      ctx.shadowOffsetY = fontSize * 0.04
    }
    ctx.fillText(line, centerX, y)
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0
  })
  ctx.restore()
}

type PresetThumbnailFrame = HTMLVideoElement|HTMLCanvasElement|HTMLImageElement

function getMotionTransform(
  treatment: PresetVisualTreatment,
  amount: number,
  progress: number,
  width: number,
  height: number,
) {
  if (treatment.motion === 'none' || treatment.zoom === 0 || amount <= 0) {
    return { zoom: 0, x: 0, y: 0 }
  }
  const magnitude = clamp(Math.abs(treatment.zoom) * amount, 0, 0.08)
  const direction = Math.sign(treatment.zoom)
  const phase = progress * Math.PI * 2
  let zoom = 0
  if (treatment.motion === 'push') zoom = direction * magnitude * progress
  if (treatment.motion === 'pull') zoom = direction * magnitude * (1 - progress)
  if (treatment.motion === 'drift') zoom = direction * magnitude * (0.45 + progress * 0.55)
  const pan = Math.min(width, height) * 0.004 * amount
  return {
    zoom: zoom + 0.006 * amount,
    x: treatment.motion === 'drift' ? Math.sin(phase) * pan : 0,
    y: treatment.motion === 'drift' ? Math.cos(phase) * pan * 0.45 : 0,
  }
}

function drawCoverMedia(
  ctx: CanvasRenderingContext2D,
  media: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  width: number,
  height: number,
  motion: { zoom: number; x: number; y: number },
) {
  const scale = Math.max(width / sourceWidth, height / sourceHeight) * (1 + motion.zoom)
  ctx.save()
  ctx.translate(width / 2 + motion.x, height / 2 + motion.y)
  ctx.scale(scale, scale)
  ctx.drawImage(media, -sourceWidth / 2, -sourceHeight / 2, sourceWidth, sourceHeight)
  ctx.restore()
}

function getThumbnailFrameSize(frame: PresetThumbnailFrame) {
  if (frame instanceof HTMLVideoElement) {
    return { width: frame.videoWidth, height: frame.videoHeight, ready: frame.readyState >= 2 }
  }
  if (frame instanceof HTMLImageElement) {
    return { width: frame.naturalWidth, height: frame.naturalHeight, ready: frame.complete }
  }
  return { width: frame.width, height: frame.height, ready: frame.width > 0 && frame.height > 0 }
}

export function drawEditorFrame(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  project: EditorProject,
  outputTime: number,
  width: number,
  height: number,
) {
  const safeWidth = Math.max(1, finiteOr(width, 1))
  const safeHeight = Math.max(1, finiteOr(height, 1))
  const duration = outputDuration(project)
  const time = clamp(finiteOr(outputTime, 0), 0, duration)
  const intensity = clamp(finiteOr(project.intensity, 0), 0, 1)
  const presetStrength = clamp(finiteOr(project.presetIntensity, 1), 0, 1)
  const filter = getFilter(project.filter)
  const preset = getPreset(project.presetId)
  const presetAmount = clamp(preset.intensity * presetStrength, 0, 1)
  const progress = duration > 0 ? time / duration : 0

  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ctx.clearRect(0, 0, safeWidth, safeHeight)
  ctx.fillStyle = '#0b0d12'
  ctx.fillRect(0, 0, safeWidth, safeHeight)

  const sourceWidth = video.videoWidth || video.width
  const sourceHeight = video.videoHeight || video.height
  if (video.readyState >= 2 && sourceWidth > 0 && sourceHeight > 0) {
    const motion = getMotionTransform(preset.visualTreatment, presetAmount, progress, safeWidth, safeHeight)
    drawCoverMedia(ctx, video, sourceWidth, sourceHeight, safeWidth, safeHeight, motion)
  }

  applyFilterTreatment(ctx, filter.filter, intensity, safeWidth, safeHeight)
  applyFilterTreatment(ctx, preset.filter, presetAmount, safeWidth, safeHeight)
  drawPresetVisuals(ctx, preset.visualTreatment, presetAmount, safeWidth, safeHeight, time, duration)
  project.overlays.forEach(overlay => {
    drawTextOverlay(ctx, overlay, time, duration, safeWidth, safeHeight)
  })
  ctx.restore()
}

export function drawPresetThumbnail(
  ctx: CanvasRenderingContext2D,
  presetId: PresetId,
  width: number,
  height: number,
  frame?: PresetThumbnailFrame,
  strength = 1,
  progress = 0.35,
) {
  const preset = getPreset(presetId)
  const safeWidth = Math.max(1, width)
  const safeHeight = Math.max(1, height)
  const amount = clamp(preset.intensity * clamp(finiteOr(strength, 1), 0, 1), 0, 1)
  const frameProgress = clamp(finiteOr(progress, 0.35), 0, 1)
  const frameSize = frame ? getThumbnailFrameSize(frame) : null

  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ctx.clearRect(0, 0, safeWidth, safeHeight)

  if (frame && frameSize?.ready && frameSize.width > 0 && frameSize.height > 0) {
    const motion = getMotionTransform(preset.visualTreatment, amount, frameProgress, safeWidth, safeHeight)
    drawCoverMedia(ctx, frame, frameSize.width, frameSize.height, safeWidth, safeHeight, motion)
  } else {
    const background = ctx.createLinearGradient(0, 0, safeWidth, safeHeight)
    background.addColorStop(0, '#324759')
    background.addColorStop(0.52, '#8b6b72')
    background.addColorStop(1, '#e2a56f')
    ctx.fillStyle = background
    ctx.fillRect(0, 0, safeWidth, safeHeight)

    ctx.fillStyle = 'rgba(255, 241, 211, 0.72)'
    ctx.beginPath()
    ctx.arc(safeWidth * 0.72, safeHeight * 0.3, Math.min(safeWidth, safeHeight) * 0.13, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(21, 35, 48, 0.56)'
    ctx.beginPath()
    ctx.moveTo(0, safeHeight * 0.78)
    ctx.lineTo(safeWidth * 0.28, safeHeight * 0.42)
    ctx.lineTo(safeWidth * 0.52, safeHeight * 0.74)
    ctx.lineTo(safeWidth * 0.76, safeHeight * 0.5)
    ctx.lineTo(safeWidth, safeHeight * 0.7)
    ctx.lineTo(safeWidth, safeHeight)
    ctx.lineTo(0, safeHeight)
    ctx.closePath()
    ctx.fill()
  }

  applyFilterTreatment(ctx, preset.filter, amount, safeWidth, safeHeight)
  drawPresetVisuals(ctx, preset.visualTreatment, amount, safeWidth, safeHeight, frameProgress, 1)
  ctx.restore()
}
