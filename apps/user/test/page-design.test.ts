import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  PAGES,
  PAGE_IDS,
  PAGE_BY_ID,
  THEME_KEYS,
  RADIUS_MODES,
  DENSITY_MODES,
  RADIUS_SCALES,
  DENSITY_SCALES,
  pageIdForPath,
  emptyStore,
  defaultDesign,
  parseStore,
  serializeStore,
  designFor,
  hasPageDesign,
  countPageDesigns,
  applyDesignToElement,
  clearDesignFromElement,
  type PageDesignStore,
} from '../src/lib/page-design.ts'

/* ------------------------------------------------------------------ */
/* Catalog                                                            */
/* ------------------------------------------------------------------ */

describe('page catalog', () => {
  it('lists pages with unique ids', () => {
    assert.ok(PAGES.length >= 10)
    assert.equal(new Set(PAGE_IDS).size, PAGE_IDS.length)
    for (const page of PAGES) {
      assert.ok(PAGE_BY_ID[page.id])
    }
  })

  it('has three theme keys and radius/density modes', () => {
    assert.deepEqual(THEME_KEYS, ['dark', 'light', 'pink'])
    assert.deepEqual(RADIUS_MODES, ['sharp', 'soft', 'round'])
    assert.deepEqual(DENSITY_MODES, ['compact', 'comfy', 'relaxed'])
  })

  it('every radius scale defines the core radius vars', () => {
    for (const mode of RADIUS_MODES) {
      const scale = RADIUS_SCALES[mode]
      for (const key of ['--ds-radius-sm', '--ds-radius-md', '--ds-radius-lg', '--ds-radius-xl', '--ds-radius-2xl']) {
        assert.ok(scale[key], `${mode} missing ${key}`)
      }
    }
  })

  it('every density scale defines a multiplier + spacing tokens', () => {
    for (const mode of DENSITY_MODES) {
      const d = DENSITY_SCALES[mode]
      assert.ok(parseFloat(d.density) > 0)
      assert.ok(d.space['--ds-card-pad'])
      assert.ok(d.space['--ds-section-gap'])
    }
  })
})

/* ------------------------------------------------------------------ */
/* Route → page resolution                                            */
/* ------------------------------------------------------------------ */

describe('pageIdForPath', () => {
  it('maps common routes', () => {
    assert.equal(pageIdForPath('/'), 'home')
    assert.equal(pageIdForPath('/explore'), 'explore')
    assert.equal(pageIdForPath('/profile/someone'), 'profile')
    assert.equal(pageIdForPath('/following/me'), 'following')
    assert.equal(pageIdForPath('/followers/me'), 'followers')
    assert.equal(pageIdForPath('/post/123'), 'post')
    assert.equal(pageIdForPath('/watch/9'), 'post')
    assert.equal(pageIdForPath('/sound/aurora'), 'sound')
    assert.equal(pageIdForPath('/inbox/requests'), 'inbox')
    assert.equal(pageIdForPath('/settings/appearance'), 'settings')
    assert.equal(pageIdForPath('/wallet/transactions'), 'wallet')
    assert.equal(pageIdForPath('/auth'), 'auth')
    assert.equal(pageIdForPath('/unknown/thing'), 'home')
  })
})

/* ------------------------------------------------------------------ */
/* Store parsing / validation                                         */
/* ------------------------------------------------------------------ */

describe('parseStore', () => {
  it('rejects non-objects', () => {
    assert.equal(parseStore(null).ok, false)
    assert.equal(parseStore('nope').ok, false)
    assert.equal(parseStore(42).ok, false)
  })

  it('accepts an empty store', () => {
    const result = parseStore({})
    assert.equal(result.ok, true)
    assert.deepEqual(result.store, emptyStore())
  })

  it('sanitizes colors and drops unknown tokens / invalid values', () => {
    const result = parseStore({
      dark: {
        home: {
          colors: {
            'brand.primary': '#FF0000',
            'nope.bad': '#fff',
            'brand.hover': 'red; url(x)',
            'text.link': 'rgb(1, 2, 3)',
          },
          radius: 'round',
          density: 'compact',
        },
        ghostpage: { colors: {}, radius: 'soft', density: 'comfy' },
      },
    })
    assert.equal(result.ok, true)
    const design = result.store.dark.home
    assert.equal(design.colors['brand.primary'], '#ff0000')
    assert.equal(design.colors['nope.bad'], undefined)
    assert.equal(design.colors['brand.hover'], undefined)
    assert.equal(design.colors['text.link'], 'rgb(1, 2, 3)')
    assert.equal(design.radius, 'round')
    assert.equal(design.density, 'compact')
    // Unknown page is ignored.
    assert.equal(result.store.dark.ghostpage, undefined)
  })

  it('rejects a theme bucket that is not an object', () => {
    const result = parseStore({ dark: 'nope' })
    assert.equal(result.ok, false)
  })

  it('falls back to default radius/density for bad values', () => {
    const result = parseStore({ dark: { home: { colors: {}, radius: 'bogus', density: 'nope' } } })
    assert.equal(result.ok, true)
    assert.equal(result.store.dark.home.radius, 'soft')
    assert.equal(result.store.dark.home.density, 'comfy')
  })
})

/* ------------------------------------------------------------------ */
/* Design helpers                                                     */
/* ------------------------------------------------------------------ */

describe('design helpers', () => {
  it('defaultDesign is soft/comfy with no colors', () => {
    const d = defaultDesign()
    assert.equal(d.radius, 'soft')
    assert.equal(d.density, 'comfy')
    assert.deepEqual(d.colors, {})
  })

  it('designFor returns the stored design or defaults', () => {
    const store = emptyStore()
    store.dark.home = { colors: { 'brand.primary': '#123456' }, radius: 'round', density: 'compact' }
    const d = designFor(store, 'dark', 'home')
    assert.equal(d.colors['brand.primary'], '#123456')
    assert.equal(d.radius, 'round')
    // Missing page → defaults.
    const missing = designFor(store, 'dark', 'explore')
    assert.equal(missing.radius, 'soft')
  })

  it('hasPageDesign detects non-default designs', () => {
    assert.equal(hasPageDesign(defaultDesign()), false)
    assert.equal(hasPageDesign({ colors: {}, radius: 'round', density: 'comfy' }), true)
    assert.equal(hasPageDesign({ colors: {}, radius: 'soft', density: 'relaxed' }), true)
    assert.equal(hasPageDesign({ colors: { 'brand.primary': '#fff' }, radius: 'soft', density: 'comfy' }), true)
  })

  it('countPageDesigns counts non-default page+theme pairs', () => {
    const store = emptyStore()
    store.dark.home = { colors: {}, radius: 'round', density: 'comfy' }
    store.light.explore = { colors: { 'brand.primary': '#fff' }, radius: 'soft', density: 'comfy' }
    store.dark.explore = defaultDesign() // default → not counted
    assert.equal(countPageDesigns(store), 2)
  })
})

/* ------------------------------------------------------------------ */
/* Export shape                                                       */
/* ------------------------------------------------------------------ */

describe('serializeStore', () => {
  it('wraps the store in an export payload and round-trips', () => {
    const store = emptyStore()
    store.pink.profile = { colors: { 'brand.primary': '#e83265' }, radius: 'round', density: 'relaxed' }
    const json = serializeStore(store)
    const parsed = JSON.parse(json)
    assert.equal(parsed.kind, 'page-design')
    assert.equal(parsed.version, 1)
    const round = parseStore(parsed.pages)
    assert.equal(round.ok, true)
    assert.equal(round.store.pink.profile.radius, 'round')
    assert.equal(round.store.pink.profile.colors['brand.primary'], '#e83265')
  })
})

/* ------------------------------------------------------------------ */
/* DOM application                                                    */
/* ------------------------------------------------------------------ */

describe('applyDesignToElement', () => {
  it('writes color, radius and density vars, then clears them', () => {
    const props: Record<string, string> = {}
    const fakeEl = {
      style: {
        setProperty: (k: string, v: string) => {
          props[k] = v
        },
        removeProperty: (k: string) => {
          delete props[k]
        },
      },
    }
    const design = {
      colors: { 'brand.primary': '#ABCDEF', 'social.like.active': '#ff0000' },
      radius: 'round' as const,
      density: 'compact' as const,
    }
    applyDesignToElement(fakeEl as unknown as HTMLElement, design)
    // Colors normalized to lowercase hex.
    assert.equal(props['--tint-accent'], '#abcdef')
    assert.equal(props['--tint-like-active'], '#ff0000')
    // Radius scale applied.
    assert.equal(props['--ds-radius-lg'], RADIUS_SCALES.round['--ds-radius-lg'])
    // Density applied.
    assert.equal(props['--ds-density'], DENSITY_SCALES.compact.density)
    assert.equal(props['--ds-card-pad'], DENSITY_SCALES.compact.space['--ds-card-pad'])

    clearDesignFromElement(fakeEl as unknown as HTMLElement)
    assert.equal(props['--tint-accent'], undefined)
    assert.equal(props['--tint-like-active'], undefined)
    assert.equal(props['--ds-radius-lg'], undefined)
    assert.equal(props['--ds-density'], undefined)
    assert.equal(props['--ds-card-pad'], undefined)
  })

  it('ignores invalid colors and unknown tokens', () => {
    const props: Record<string, string> = {}
    const fakeEl = {
      style: {
        setProperty: (k: string, v: string) => {
          props[k] = v
        },
        removeProperty: (k: string) => {
          delete props[k]
        },
      },
    }
    applyDesignToElement(fakeEl as unknown as HTMLElement, {
      colors: { 'brand.primary': 'red; url(x)', 'nope.bad': '#fff' },
      radius: 'soft',
      density: 'comfy',
    })
    assert.equal(props['--tint-accent'], undefined)
  })
})