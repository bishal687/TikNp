import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  validateColor,
  normalizeColor,
  parseColor,
  relativeLuminance,
  contrastRatio,
  classifyContrast,
  suggestAccessibleForeground,
  computeContrastWarnings,
  resolveActiveTarget,
  presetOverrides,
  parseImportConfig,
  serializeConfig,
  emptyConfig,
  countOverrides,
  applyOverridesToDom,
  clearOverridesFromDom,
  THEME_PRESETS,
  PALETTE_TARGETS,
  type CustomizationConfig,
} from '../src/lib/color-customizer.ts'
import {
  ALL_TOKENS,
  TOKEN_IDS,
  TOKEN_BY_ID,
  TOKEN_CATEGORIES,
  cssVarForToken,
  defaultForToken,
} from '../src/lib/color-tokens.ts'

/* ------------------------------------------------------------------ */
/* Catalog integrity                                                  */
/* ------------------------------------------------------------------ */

describe('color-tokens catalog', () => {
  it('exposes ten categories with tokens', () => {
    assert.equal(TOKEN_CATEGORIES.length, 10)
    assert.ok(ALL_TOKENS.length > 50)
  })

  it('prefixes every cssVar with --tint-', () => {
    for (const token of ALL_TOKENS) {
      assert.ok(token.cssVar.startsWith('--tint-'), `${token.id} -> ${token.cssVar}`)
    }
  })

  it('has unique cssVars (engine writes by css var)', () => {
    const seen = new Set<string>()
    for (const token of ALL_TOKENS) {
      assert.ok(!seen.has(token.cssVar), `duplicate cssVar ${token.cssVar}`)
      seen.add(token.cssVar)
    }
  })

  it('has unique token ids', () => {
    assert.equal(new Set(TOKEN_IDS).size, TOKEN_IDS.length)
  })

  it('resolves css var and default lookups', () => {
    assert.equal(cssVarForToken('brand.primary'), '--tint-accent')
    assert.equal(cssVarForToken('does.not.exist'), null)
    assert.equal(defaultForToken('brand.primary', 'dark'), 'var(--ds-pink-500)')
    assert.equal(defaultForToken('brand.primary', 'light'), '#E83265')
    assert.equal(defaultForToken('nope', 'dark'), null)
    assert.ok(TOKEN_BY_ID['social.like.active'])
  })
})

/* ------------------------------------------------------------------ */
/* Validation                                                         */
/* ------------------------------------------------------------------ */

describe('validateColor', () => {
  it('accepts hex, rgb(a), hsl(a) and keyword allowlist', () => {
    for (const value of [
      '#fff', '#ffff', '#ffffff', '#ffffffff',
      'rgb(1, 2, 3)', 'rgba(1,2,3,0.5)', 'rgb(1 2 3 / 50%)',
      'hsl(10, 20%, 30%)', 'hsla(10,20%,30%,0.4)',
      'white', 'black', 'transparent', 'currentColor',
    ]) {
      assert.equal(validateColor(value).ok, true, `expected ok: ${value}`)
    }
  })

  it('rejects CSS injection and executable content', () => {
    for (const value of [
      'red; background: url(x)',
      'url(https://evil)',
      'expression(alert(1))',
      '@import "x.css"',
      'var(--ds-accent)',
      '#fff !important',
      '<script>',
      'red}',
    ]) {
      assert.equal(validateColor(value).ok, false, `expected reject: ${value}`)
    }
  })

  it('rejects empty, oversized, non-string and unknown formats', () => {
    assert.equal(validateColor('').ok, false)
    assert.equal(validateColor('   ').ok, false)
    assert.equal(validateColor('a'.repeat(65)).ok, false)
    assert.equal(validateColor(123).ok, false)
    assert.equal(validateColor(null).ok, false)
    assert.equal(validateColor('notacolor').ok, false)
  })
})

describe('normalizeColor', () => {
  it('lowercases hex and trims', () => {
    assert.equal(normalizeColor('#FFAA00'), '#ffaa00')
    assert.equal(normalizeColor('  #FFF  '), '#fff')
    assert.equal(normalizeColor('rgb(1,2,3)'), 'rgb(1,2,3)')
  })
})

describe('parseColor', () => {
  it('parses hex lengths and alpha', () => {
    assert.deepEqual(parseColor('#fff'), { r: 255, g: 255, b: 255, a: 1 })
    assert.deepEqual(parseColor('#ff0000'), { r: 255, g: 0, b: 0, a: 1 })
    const alpha = parseColor('#ff000080')
    assert.ok(alpha && Math.abs(alpha.a - 128 / 255) < 0.01)
  })

  it('parses keywords, transparent, rgb and rgba', () => {
    assert.deepEqual(parseColor('transparent'), { r: 0, g: 0, b: 0, a: 0 })
    assert.deepEqual(parseColor('white'), { r: 255, g: 255, b: 255, a: 1 })
    assert.deepEqual(parseColor('rgb(10, 20, 30)'), { r: 10, g: 20, b: 30, a: 1 })
    const rgba = parseColor('rgba(10,20,30,0.5)')
    assert.ok(rgba && rgba.a === 0.5)
  })

  it('returns null for unparseable input', () => {
    assert.equal(parseColor('notacolor'), null)
  })
})

/* ------------------------------------------------------------------ */
/* Contrast math                                                      */
/* ------------------------------------------------------------------ */

describe('contrast', () => {
  it('computes WCAG ratios', () => {
    assert.equal(contrastRatio('#000000', '#ffffff'), 21)
    assert.equal(contrastRatio('#ffffff', '#ffffff'), 1)
    assert.equal(contrastRatio('bogus', '#fff'), null)
  })

  it('relative luminance is 0 for black and 1 for white', () => {
    const black = parseColor('#000000')!
    const white = parseColor('#ffffff')!
    assert.equal(relativeLuminance(black), 0)
    assert.equal(relativeLuminance(white), 1)
  })

  it('classifies contrast levels', () => {
    assert.equal(classifyContrast(21), 'aa')
    assert.equal(classifyContrast(4.5), 'aa')
    assert.equal(classifyContrast(4.49), 'large')
    assert.equal(classifyContrast(3), 'large')
    assert.equal(classifyContrast(2.9), 'fail')
    assert.equal(classifyContrast(null), 'fail')
  })

  it('suggests an accessible foreground', () => {
    assert.equal(suggestAccessibleForeground('#ffffff'), '#000000')
    assert.equal(suggestAccessibleForeground('#000000'), '#ffffff')
  })
})

describe('computeContrastWarnings', () => {
  const resolveVar = () => null

  it('flags a white-on-white primary button', () => {
    const overrides = { 'button.primary.text': '#ffffff', 'button.primary.bg': '#ffffff' }
    const warnings = computeContrastWarnings(overrides, 'dark', resolveVar)
    const match = warnings.find((w) => w.tokenId === 'button.primary.text')
    assert.ok(match, 'expected a warning for the primary button')
    assert.equal(match!.level, 'fail')
    assert.equal(match!.suggestion, '#000000')
  })

  it('passes a high-contrast primary button', () => {
    const overrides = { 'button.primary.text': '#ffffff', 'button.primary.bg': '#000000' }
    const warnings = computeContrastWarnings(overrides, 'dark', resolveVar)
    assert.equal(warnings.length, 0)
  })
})

/* ------------------------------------------------------------------ */
/* Palette resolution                                                 */
/* ------------------------------------------------------------------ */

describe('resolveActiveTarget', () => {
  it('maps mode + resolved theme to a palette target', () => {
    assert.equal(resolveActiveTarget('dark', 'dark'), 'dark')
    assert.equal(resolveActiveTarget('light', 'light'), 'light')
    assert.equal(resolveActiveTarget('pink', 'pink'), 'pink')
  })
})

/* ------------------------------------------------------------------ */
/* Presets                                                            */
/* ------------------------------------------------------------------ */

describe('presetOverrides', () => {
  it('expands a known preset into concrete overrides', () => {
    const overrides = presetOverrides('ocean', 'dark')
    assert.ok(overrides)
    assert.equal(overrides!['brand.primary'], '#2563EB')
    assert.equal(overrides!['button.primary.bg'], '#2563EB')
  })

  it('returns null for an unknown preset', () => {
    assert.equal(presetOverrides('nope', 'dark'), null)
  })

  it('ships several presets with swatches', () => {
    assert.ok(THEME_PRESETS.length >= 5)
    for (const preset of THEME_PRESETS) {
      assert.equal(preset.swatches.length, 3)
    }
  })
})

/* ------------------------------------------------------------------ */
/* Import / export                                                    */
/* ------------------------------------------------------------------ */

describe('import / export', () => {
  it('accepts a raw config object', () => {
    const result = parseImportConfig({ dark: { 'brand.primary': '#ff0000' } })
    assert.equal(result.ok, true)
    assert.equal(result.accepted, 1)
    assert.equal(result.config!.dark['brand.primary'], '#ff0000')
  })

  it('accepts an export payload and normalizes colors', () => {
    const result = parseImportConfig({
      version: 1,
      app: 'tiknp',
      kind: 'theme-customization',
      config: { light: { 'brand.primary': '#FFAA00' } },
    })
    assert.equal(result.ok, true)
    assert.equal(result.config!.light['brand.primary'], '#ffaa00')
  })

  it('rejects unknown tokens and invalid colors without failing the import', () => {
    const result = parseImportConfig({
      dark: { 'brand.primary': '#fff', 'nope.bad': '#fff', 'brand.hover': 'red; url(x)' },
    })
    assert.equal(result.ok, true)
    assert.equal(result.accepted, 1)
    assert.equal(result.rejected, 2)
    assert.equal(result.config!.dark['brand.hover'], undefined)
  })

  it('rejects non-object bodies and wrong kinds', () => {
    assert.equal(parseImportConfig(null).ok, false)
    assert.equal(parseImportConfig('nope').ok, false)
    const wrongKind = parseImportConfig({ kind: 'other', config: {} })
    assert.equal(wrongKind.ok, false)
    assert.match(wrongKind.error ?? '', /kind/i)
  })

  it('round-trips through serializeConfig', () => {
    const config: CustomizationConfig = {
      ...emptyConfig(),
      dark: { 'brand.primary': '#123456' },
    }
    const json = serializeConfig(config, 'ocean')
    const parsed = parseImportConfig(JSON.parse(json))
    assert.equal(parsed.ok, true)
    assert.deepEqual(parsed.config, config)
  })
})

/* ------------------------------------------------------------------ */
/* Config helpers                                                     */
/* ------------------------------------------------------------------ */

describe('config helpers', () => {
  it('emptyConfig has an empty bucket for every palette target', () => {
    const config = emptyConfig()
    for (const target of PALETTE_TARGETS) {
      assert.deepEqual(config[target], {})
    }
    assert.equal(PALETTE_TARGETS.length, 3)
  })

  it('countOverrides sums overrides across palettes', () => {
    const config: CustomizationConfig = {
      ...emptyConfig(),
      dark: { 'brand.primary': '#fff', 'brand.hover': '#000' },
      pink: { 'brand.primary': '#e83265' },
    }
    assert.equal(countOverrides(config), 3)
  })
})

/* ------------------------------------------------------------------ */
/* DOM application                                                    */
/* ------------------------------------------------------------------ */

describe('applyOverridesToDom', () => {
  it('writes --tint-* vars and clears them', () => {
    const props: Record<string, string> = {}
    const fakeRoot = {
      style: {
        setProperty: (k: string, v: string) => {
          props[k] = v
        },
        removeProperty: (k: string) => {
          delete props[k]
        },
      },
    }
    const g = globalThis as unknown as { document?: unknown }
    const previous = g.document
    g.document = { documentElement: fakeRoot }

    try {
      applyOverridesToDom({ 'brand.primary': '#ABCDEF', 'social.like.active': '#ff0000' })
      assert.equal(props['--tint-accent'], '#abcdef') // normalized lowercase
      assert.equal(props['--tint-like-active'], '#ff0000')

      clearOverridesFromDom()
      assert.equal(props['--tint-accent'], undefined)
      assert.equal(props['--tint-like-active'], undefined)
    } finally {
      g.document = previous
    }
  })
})