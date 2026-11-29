import {
  AUDIO_EXTENSIONS,
  COMMONS_MEDIA_HOST,
  COMMONS_PAGE_HOST,
  DEFAULT_API_PREFIX,
  LICENSE_FALLBACK_URLS,
  MAX_ARTIST_LENGTH,
  MAX_DURATION_SECONDS,
  MAX_ORIGINAL_SIZE_BYTES,
  MAX_TITLE_LENGTH,
  MIN_DURATION_SECONDS,
} from './music.constants'
import { AllowedAudioMime, MusicLicense, MusicMood, NormalizedCommonsTrack } from './music.types'

const SEARCH_OPERATORS = new Set([
  'and',
  'or',
  'not',
  'filetype',
  'filemime',
  'incategory',
  'deepcategory',
  'intitle',
  'category',
  'haswbstatement',
])

const HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function decodeHtmlEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    if (code.startsWith('#')) {
      const hexadecimal = code[1]?.toLowerCase() === 'x'
      const point = Number.parseInt(code.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10)
      if (!Number.isFinite(point) || point <= 0 || point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff)) {
        return '\ufffd'
      }
      return String.fromCodePoint(point)
    }
    return HTML_ENTITIES[code.toLowerCase()] ?? entity
  })
}

function removeHtml(value: string): string {
  return value
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/<[^>]*$/, ' ')
}

export function stripHtml(value: unknown, maxLength = Number.MAX_SAFE_INTEGER): string {
  if (typeof value !== 'string' || maxLength <= 0) return ''
  const withoutTags = removeHtml(value)
  const decoded = decodeHtmlEntities(withoutTags)
  const text = removeHtml(decoded).replace(/\s+/g, ' ').trim()
  return Array.from(text).slice(0, maxLength).join('').trim()
}

export function sanitizeSearchQuery(value: unknown): string {
  if (typeof value !== 'string') return ''
  const words = value.normalize('NFKC').match(/[\p{L}\p{N}]+/gu) ?? []
  return words
    .filter((word) => !SEARCH_OPERATORS.has(word.toLowerCase()))
    .slice(0, 12)
    .map((word) => Array.from(word).slice(0, 40).join(''))
    .filter(Boolean)
    .join(' ')
}

export function normalizeLicenseName(value: unknown): string {
  return stripHtml(value, 200)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[.,;:]+$/, '')
    .trim()
}

function exactLicense(value: unknown): MusicLicense | null {
  const normalized = normalizeLicenseName(value)
  if (
    [
      'cc0',
      'cc0 1',
      'cc0 1 0',
      'cc zero',
      'creative commons zero',
      'creative commons zero 1 0',
      'creative commons zero public domain dedication',
    ].includes(normalized)
  ) {
    return 'CC0'
  }
  if (['public domain', 'public domain mark'].includes(normalized)) {
    return 'Public domain'
  }
  return null
}

function hasForbiddenLicenseTerms(value: unknown): boolean {
  const normalized = normalizeLicenseName(value)
  return (
    /\b(noncommercial|non commercial|nc|no derivatives?|no derivative|nd|attribution|share alike|all rights reserved)\b/.test(
      normalized,
    ) || /\b(?:cc\s+by|by\s+sa)\b/.test(normalized)
  )
}

export function resolveLicense(extmetadata: unknown): MusicLicense | null {
  const metadata = asRecord(extmetadata)
  const shortName = stripHtml(asRecord(metadata?.LicenseShortName)?.value, 200)
  const usageTerms = stripHtml(asRecord(metadata?.UsageTerms)?.value, 200)
  if (!shortName && !usageTerms) return null
  if (hasForbiddenLicenseTerms(shortName) || hasForbiddenLicenseTerms(usageTerms)) return null

  if (shortName) {
    const license = exactLicense(shortName)
    if (!license) return null
    const usageLicense = exactLicense(usageTerms)
    if (usageLicense && usageLicense !== license) return null
    return license
  }
  return exactLicense(usageTerms)
}

export function metadataText(extmetadata: unknown, key: string, maxLength: number): string {
  return stripHtml(asRecord(asRecord(extmetadata)?.[key])?.value, maxLength)
}

export function fileTitleFallback(value: unknown): string {
  const title = stripHtml(value, MAX_TITLE_LENGTH + 32)
    .replace(/^file\s*:/i, '')
    .replace(/_/g, ' ')
    .replace(/\.(?:ogg|oga|opus|mp3|flac|wav|m4a|mp4|aac|webm)$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
  return Array.from(title).slice(0, MAX_TITLE_LENGTH).join('').trim() || 'Untitled recording'
}

function isHttpsUrlOnHost(value: unknown, hostname: string): value is string {
  if (typeof value !== 'string' || value.length > 4096) return false
  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      url.hostname.toLowerCase() === hostname &&
      !url.username &&
      !url.password &&
      (!url.port || url.port === '443')
    )
  } catch {
    return false
  }
}

export function isWikimediaMediaUrl(value: unknown): value is string {
  return isHttpsUrlOnHost(value, COMMONS_MEDIA_HOST)
}

function commonsPageUrl(value: unknown, fileTitle: string): string {
  if (isHttpsUrlOnHost(value, COMMONS_PAGE_HOST)) {
    const url = new URL(value)
    if (url.pathname.startsWith('/wiki/')) return url.toString()
  }
  const encodedTitle = encodeURIComponent(fileTitle.replace(/\s+/g, '_'))
  return `https://${COMMONS_PAGE_HOST}/wiki/${encodedTitle}`
}

export function safeLicenseUrl(value: unknown, license: MusicLicense): string {
  if (typeof value === 'string' && value.length <= 4096) {
    try {
      const url = new URL(stripHtml(value, 4096))
      if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) {
        url.protocol = 'https:'
        return url.toString()
      }
    } catch {
      // Use the canonical license link when provider metadata is malformed.
    }
  }
  return LICENSE_FALLBACK_URLS[license]
}

export function normalizeAudioMime(value: unknown): AllowedAudioMime | null {
  if (typeof value !== 'string') return null
  const mime = value.split(';', 1)[0].trim().toLowerCase()
  if (mime === 'application/ogg') return 'audio/ogg'
  return Object.hasOwn(AUDIO_EXTENSIONS, mime) ? (mime as AllowedAudioMime) : null
}

export function parsePositiveInteger(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value > 0 ? value : null
  }
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
}

export function normalizeApiPrefix(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_API_PREFIX
  const segments = value.trim().split('/').filter(Boolean)
  if (segments.length === 0 || segments.some((segment) => !/^[a-z0-9._~-]+$/i.test(segment))) {
    return DEFAULT_API_PREFIX
  }
  return segments.join('/')
}

export function audioProxyPath(pageId: number, apiPrefix: unknown): string {
  return `/${normalizeApiPrefix(apiPrefix)}/music/tracks/${pageId}/audio`
}

export type ByteRange = { start: number; end: number } | { suffix: number }

export function resolveByteRange(range: ByteRange, totalSize: number): { start: number; end: number } | null {
  if (!Number.isSafeInteger(totalSize) || totalSize <= 0) return null
  if ('suffix' in range) {
    if (!Number.isSafeInteger(range.suffix) || range.suffix <= 0) return null
    const length = Math.min(range.suffix, totalSize)
    return { start: totalSize - length, end: totalSize - 1 }
  }
  if (
    !Number.isSafeInteger(range.start) ||
    !Number.isSafeInteger(range.end) ||
    range.start < 0 ||
    range.end < range.start ||
    range.start >= totalSize ||
    range.end >= totalSize
  ) {
    return null
  }
  return range
}

export function parseByteRange(header: string | undefined, totalSize?: number): ByteRange | null {
  if (header === undefined) return null
  if (typeof header !== 'string') return null
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim())
  if (!match || (!match[1] && !match[2])) return null

  let range: ByteRange
  if (!match[1]) {
    const suffix = Number(match[2])
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null
    range = { suffix }
  } else {
    const start = Number(match[1])
    if (!match[2]) {
      if (totalSize === undefined) {
        if (!Number.isSafeInteger(start)) return null
        range = { start, end: Number.MAX_SAFE_INTEGER }
      } else {
        if (!Number.isSafeInteger(start) || start >= totalSize) return null
        range = { start, end: totalSize - 1 }
      }
    } else {
      const end = Number(match[2])
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end < start) return null
      range = { start, end }
    }
  }
  return totalSize === undefined || resolveByteRange(range, totalSize) ? range : null
}

export function parseContentRange(value: string | null): { start: number; end: number; total: number } | null {
  if (!value) return null
  const match = /^bytes\s+(\d+)-(\d+)\/(\d+)$/i.exec(value.trim())
  if (!match) return null
  const start = Number(match[1])
  const end = Number(match[2])
  const total = Number(match[3])
  if (![start, end, total].every(Number.isSafeInteger) || start < 0 || end < start || end >= total || total <= 0) {
    return null
  }
  return { start, end, total }
}

function isSpeechLike(title: string, description: string): boolean {
  const text = `${title} ${description}`
  return (
    /\b(?:speech|pronunciation|spoken word|spoken words|text to speech|audiobook|podcast|interview|monologue|dialogue|voiceover|voice over|language lesson|sermon|lecture)\b/i.test(
      text,
    ) || /\b(?:audio|recording) of (?:the )?(?:word|words|phrase|name|names)\b/i.test(text)
  )
}

function selectAudioSource(
  videoInfo: Record<string, unknown>,
): { mediaUrl: string; mimeType: AllowedAudioMime } | null {
  const derivatives = Array.isArray(videoInfo.derivatives) ? videoInfo.derivatives : []
  const mp3Derivatives = derivatives
    .map(asRecord)
    .filter((derivative): derivative is Record<string, unknown> => derivative !== null)
    .filter((derivative) => normalizeAudioMime(derivative.type) === 'audio/mpeg' && isWikimediaMediaUrl(derivative.src))
    .sort((left, right) => {
      const leftBandwidth = typeof left.bandwidth === 'number' ? left.bandwidth : Number.MAX_SAFE_INTEGER
      const rightBandwidth = typeof right.bandwidth === 'number' ? right.bandwidth : Number.MAX_SAFE_INTEGER
      return leftBandwidth - rightBandwidth
    })
  const mp3 = mp3Derivatives[0]
  if (mp3 && typeof mp3.src === 'string') {
    return { mediaUrl: mp3.src, mimeType: 'audio/mpeg' }
  }

  const mimeType = normalizeAudioMime(videoInfo.mime)
  if (mimeType && isWikimediaMediaUrl(videoInfo.url)) {
    return { mediaUrl: videoInfo.url, mimeType }
  }
  return null
}

export function normalizeCommonsPage(
  page: unknown,
  mood: MusicMood,
  apiPrefix: unknown,
  expectedPageId?: number,
): NormalizedCommonsTrack | null {
  const record = asRecord(page)
  if (!record) return null
  const pageId = parsePositiveInteger(record.pageid)
  if (!pageId || (expectedPageId !== undefined && pageId !== expectedPageId)) return null
  if (record.ns !== undefined && record.ns !== 6) return null
  if (typeof record.title !== 'string' || !/^file\s*:/i.test(record.title)) return null

  const imageInfo = asRecord(Array.isArray(record.imageinfo) ? record.imageinfo[0] : null)
  const videoInfo = asRecord(Array.isArray(record.videoinfo) ? record.videoinfo[0] : null)
  if (!imageInfo || !videoInfo) return null

  const extmetadata = imageInfo.extmetadata
  const license = resolveLicense(extmetadata)
  if (!license) return null

  const duration = videoInfo.duration
  if (
    typeof duration !== 'number' ||
    !Number.isFinite(duration) ||
    duration < MIN_DURATION_SECONDS ||
    duration > MAX_DURATION_SECONDS
  ) {
    return null
  }

  const size = typeof videoInfo.size === 'number' ? videoInfo.size : imageInfo.size
  if (typeof size !== 'number' || !Number.isSafeInteger(size) || size <= 0 || size > MAX_ORIGINAL_SIZE_BYTES) {
    return null
  }

  const source = selectAudioSource(videoInfo)
  if (!source) return null

  const title = fileTitleFallback(record.title)
  const description = metadataText(extmetadata, 'ImageDescription', 1000)
  if (isSpeechLike(title, description)) return null

  const artist =
    metadataText(extmetadata, 'Artist', MAX_ARTIST_LENGTH) ||
    metadataText(extmetadata, 'Credit', MAX_ARTIST_LENGTH) ||
    'Unknown artist'

  return {
    mediaUrl: source.mediaUrl,
    mimeType: source.mimeType,
    track: {
      id: String(pageId),
      title,
      artist,
      duration: Math.round(duration * 1000) / 1000,
      license,
      licenseUrl: safeLicenseUrl(metadataText(extmetadata, 'LicenseUrl', 4096), license),
      sourceUrl: commonsPageUrl(videoInfo.descriptionurl ?? imageInfo.descriptionurl, record.title),
      audioUrl: audioProxyPath(pageId, apiPrefix),
      mood,
      provider: 'Wikimedia Commons',
    },
  }
}
