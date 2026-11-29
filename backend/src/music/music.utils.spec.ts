import { MAX_ORIGINAL_SIZE_BYTES } from './music.constants'
import { MusicMood } from './music.types'
import {
  audioProxyPath,
  fileTitleFallback,
  isWikimediaMediaUrl,
  normalizeAudioMime,
  normalizeCommonsPage,
  normalizeLicenseName,
  parseByteRange,
  parseContentRange,
  parsePositiveInteger,
  resolveByteRange,
  resolveLicense,
  safeLicenseUrl,
  sanitizeSearchQuery,
  stripHtml,
} from './music.utils'

const MP3_URL = 'https://upload.wikimedia.org/wikipedia/commons/transcoded/a/ab/Track.ogg/Track.ogg.mp3'
const ORIGINAL_URL = 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Track.ogg'

function metadata(shortName = 'CC0', usageTerms = 'Creative Commons Zero, Public Domain Dedication') {
  return {
    LicenseShortName: { value: shortName },
    UsageTerms: { value: usageTerms },
  }
}

function commonsPage() {
  return {
    pageid: 90117862,
    ns: 6,
    title: 'File:Track.ogg',
    imageinfo: [
      {
        size: 660128,
        mime: 'application/ogg',
        descriptionurl: 'https://commons.wikimedia.org/wiki/File:Track.ogg',
        extmetadata: {
          ...metadata(),
          Artist: {
            value: '<a href="https://example.invalid">Example <b>Artist</b></a>',
          },
          Credit: { value: 'Example credit' },
          LicenseUrl: {
            value: 'http://creativecommons.org/publicdomain/zero/1.0/deed.en',
          },
          ImageDescription: { value: 'A calm instrumental recording' },
        },
      },
    ],
    videoinfo: [
      {
        duration: 30.428934,
        size: 660128,
        mime: 'application/ogg',
        url: ORIGINAL_URL,
        descriptionurl: 'https://commons.wikimedia.org/wiki/File:Track.ogg',
        derivatives: [
          {
            src: 'https://example.invalid/not-allowed.mp3',
            type: 'audio/mpeg',
          },
          { src: MP3_URL, type: 'audio/mpeg', bandwidth: 163920 },
        ],
      },
    ],
  }
}

describe('music metadata helpers', () => {
  it('strips markup, script content, comments and encoded tags safely', () => {
    const value = '  <script>alert("x")</script><b>Rock &amp; Roll</b><!-- hidden -->&lt;em&gt;Live&lt;/em&gt;  '
    expect(stripHtml(value, 40)).toBe('Rock & Roll Live')
    expect(stripHtml('<b>123456</b>', 3)).toBe('123')
    expect(stripHtml(undefined)).toBe('')
  })

  it('caps file title fallbacks and removes audio extensions', () => {
    expect(fileTitleFallback('File:My_<b>Song</b>.mp3')).toBe('My Song')
    expect(fileTitleFallback('File:   .ogg')).toBe('Untitled recording')
    expect(Array.from(fileTitleFallback(`File:${'x'.repeat(300)}.ogg`))).toHaveLength(160)
  })

  it('sanitizes search text to words without MediaWiki operators', () => {
    expect(sanitizeSearchQuery(' OR intitle:ambient "lo-fi" + drums & bass ')).toBe('ambient lo fi drums bass')
    expect(sanitizeSearchQuery('filetype:audio incategory:"CC-Zero"')).toBe('audio CC Zero')
    expect(sanitizeSearchQuery('--- :::')).toBe('')
    expect(sanitizeSearchQuery(undefined)).toBe('')
  })

  it('accepts only exact normalized CC0 or public domain licenses', () => {
    expect(resolveLicense(metadata())).toBe('CC0')
    expect(resolveLicense(metadata(' CC0 1.0 ', 'Public domain dedication'))).toBe('CC0')
    expect(resolveLicense(metadata('Public domain', 'Public domain'))).toBe('Public domain')
    expect(resolveLicense({ UsageTerms: { value: 'Public domain' } })).toBe('Public domain')
    expect(normalizeLicenseName('<b>CC0</b>.')).toBe('cc0')
  })

  it.each([
    'CC BY 4.0',
    'CC BY-SA 4.0',
    'CC BY-NC 4.0',
    'CC BY-ND 4.0',
    'Creative Commons Attribution',
    'All rights reserved',
    'CC0-ish',
    'Public domain or CC BY-SA',
  ])('rejects prohibited or unverified license %s', (license) => {
    expect(resolveLicense(metadata(license, license))).toBeNull()
  })

  it('rejects conflicting license fields and unsafe license URLs', () => {
    expect(resolveLicense(metadata('CC0', 'CC BY-SA 4.0'))).toBeNull()
    expect(resolveLicense(metadata('CC0', 'Public domain'))).toBeNull()
    expect(resolveLicense({})).toBeNull()
    expect(safeLicenseUrl('javascript:alert(1)', 'CC0')).toBe('https://creativecommons.org/publicdomain/zero/1.0/')
    expect(safeLicenseUrl('https://user:pass@example.invalid/license', 'Public domain')).toBe(
      'https://commons.wikimedia.org/wiki/Commons:Public_domain',
    )
  })

  it('validates direct media hosts and audio MIME types', () => {
    expect(isWikimediaMediaUrl(MP3_URL)).toBe(true)
    expect(isWikimediaMediaUrl('http://upload.wikimedia.org/track.mp3')).toBe(false)
    expect(isWikimediaMediaUrl('https://upload.wikimedia.org.evil.invalid/track.mp3')).toBe(false)
    expect(isWikimediaMediaUrl('https://upload.wikimedia.org@evil.invalid/track.mp3')).toBe(false)
    expect(isWikimediaMediaUrl('https://user:pass@upload.wikimedia.org/track.mp3')).toBe(false)
    expect(isWikimediaMediaUrl('https://upload.wikimedia.org:444/track.mp3')).toBe(false)
    expect(normalizeAudioMime('Audio/MPEG; charset=binary')).toBe('audio/mpeg')
    expect(normalizeAudioMime('application/ogg')).toBe('audio/ogg')
    expect(normalizeAudioMime('video/mp4')).toBeNull()
    expect(normalizeAudioMime('text/html')).toBeNull()
  })

  it('parses only positive safe integer page ids', () => {
    expect(parsePositiveInteger('90117862')).toBe(90117862)
    expect(parsePositiveInteger(12)).toBe(12)
    expect(parsePositiveInteger('0')).toBeNull()
    expect(parsePositiveInteger('-1')).toBeNull()
    expect(parsePositiveInteger('1.5')).toBeNull()
    expect(parsePositiveInteger('9007199254740992')).toBeNull()
  })

  it('builds proxy URLs using the configured API prefix', () => {
    expect(audioProxyPath(42, '/custom/v2/')).toBe('/custom/v2/music/tracks/42/audio')
    expect(audioProxyPath(42, '')).toBe('/api/v1/music/tracks/42/audio')
    expect(audioProxyPath(42, 'api?bad')).toBe('/api/v1/music/tracks/42/audio')
  })
})

describe('Commons page normalization', () => {
  it('prefers a trusted MP3 derivative and returns the public track contract', () => {
    const normalized = normalizeCommonsPage(commonsPage(), MusicMood.CHILL, 'api/v2', 90117862)
    expect(normalized).not.toBeNull()
    expect(normalized?.mediaUrl).toBe(MP3_URL)
    expect(normalized?.mimeType).toBe('audio/mpeg')
    expect(normalized?.track).toEqual({
      id: '90117862',
      title: 'Track',
      artist: 'Example Artist',
      duration: 30.429,
      license: 'CC0',
      licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Track.ogg',
      audioUrl: '/api/v2/music/tracks/90117862/audio',
      mood: MusicMood.CHILL,
      provider: 'Wikimedia Commons',
    })
  })

  it('falls back to the trusted original when no MP3 derivative exists', () => {
    const page = commonsPage()
    page.videoinfo[0].derivatives = []
    page.videoinfo[0].mime = 'audio/flac'
    const normalized = normalizeCommonsPage(page, MusicMood.ALL, 'api/v1')
    expect(normalized?.mediaUrl).toBe(ORIGINAL_URL)
    expect(normalized?.mimeType).toBe('audio/flac')
  })

  it('rejects out-of-range duration and original size', () => {
    const short = commonsPage()
    short.videoinfo[0].duration = 14.9
    expect(normalizeCommonsPage(short, MusicMood.ALL, 'api/v1')).toBeNull()

    const long = commonsPage()
    long.videoinfo[0].duration = 300.1
    expect(normalizeCommonsPage(long, MusicMood.ALL, 'api/v1')).toBeNull()

    const oversized = commonsPage()
    oversized.videoinfo[0].size = MAX_ORIGINAL_SIZE_BYTES + 1
    expect(normalizeCommonsPage(oversized, MusicMood.ALL, 'api/v1')).toBeNull()
  })

  it('rejects unlicensed, speech, wrong-id and untrusted-source pages', () => {
    const unlicensed = commonsPage()
    unlicensed.imageinfo[0].extmetadata.LicenseShortName.value = 'CC BY-NC 4.0'
    expect(normalizeCommonsPage(unlicensed, MusicMood.ALL, 'api/v1')).toBeNull()

    const speech = commonsPage()
    speech.imageinfo[0].extmetadata.ImageDescription.value = 'Audio pronunciation of a French word'
    expect(normalizeCommonsPage(speech, MusicMood.ALL, 'api/v1')).toBeNull()

    const untrusted = commonsPage()
    untrusted.videoinfo[0].derivatives = []
    untrusted.videoinfo[0].url = 'https://evil.invalid/track.ogg'
    expect(normalizeCommonsPage(untrusted, MusicMood.ALL, 'api/v1')).toBeNull()

    expect(normalizeCommonsPage(commonsPage(), MusicMood.ALL, 'api/v1', 1)).toBeNull()
  })
})

describe('byte range helpers', () => {
  it('parses bounded, open-ended and suffix ranges', () => {
    expect(parseByteRange(undefined)).toBeNull()
    expect(parseByteRange('bytes=0-99')).toEqual({ start: 0, end: 99 })
    expect(parseByteRange('bytes=500-', 1000)).toEqual({
      start: 500,
      end: 999,
    })
    expect(parseByteRange('bytes=-500')).toEqual({ suffix: 500 })
    expect(resolveByteRange({ suffix: 500 }, 1000)).toEqual({
      start: 500,
      end: 999,
    })
    expect(resolveByteRange({ suffix: 500 }, 100)).toEqual({
      start: 0,
      end: 99,
    })
  })

  it('rejects malformed, multiple and unsatisfiable ranges', () => {
    expect(parseByteRange('bytes=-')).toBeNull()
    expect(parseByteRange('bytes=10-5')).toBeNull()
    expect(parseByteRange('bytes=0-1,4-5')).toBeNull()
    expect(parseByteRange('items=0-1')).toBeNull()
    expect(parseByteRange('bytes=-0')).toBeNull()
    expect(parseByteRange('bytes=100-', 100)).toBeNull()
    expect(parseByteRange('bytes=0-100', 100)).toBeNull()
  })

  it('validates Content-Range values', () => {
    expect(parseContentRange('bytes 0-99/100')).toEqual({
      start: 0,
      end: 99,
      total: 100,
    })
    expect(parseContentRange('bytes 99-0/100')).toBeNull()
    expect(parseContentRange('bytes 0-100/100')).toBeNull()
    expect(parseContentRange('bytes 0-99/*')).toBeNull()
    expect(parseContentRange(null)).toBeNull()
  })
})
