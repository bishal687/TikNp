import { describe, it, mock } from 'node:test'
import assert from 'node:assert/strict'
import type { LiveLayout } from '../src/features/live/types/live.types.ts'
import {
  getSavedLayout,
  saveLayout,
  clearSavedLayout,
  SUPPORTED_LAYOUTS,
  DEFAULT_LAYOUT,
} from '../src/features/live/utils/liveLayoutPreference.ts'

// ============================================================
// Phase 2C.5 — Layout persistence tests
// liveLayoutPreference uses window.localStorage lazily (inside function
// bodies), so we install a fake localStorage on globalThis.window before
// invoking the functions. node --test has no DOM, so window is absent by
// default.
// ============================================================

function installFakeLocalStorage() {
  const store = new Map<string, string>()
  globalThis.window = {
    localStorage: {
      getItem: (key: string) => (store.has(key) ? store.get(key) : null),
      setItem: (key: string, value: string) => { store.set(key, value) },
      removeItem: (key: string) => { store.delete(key) },
    },
  } as unknown as Window
}

function storedKey(userId: string | undefined, sessionId: string | undefined): string {
  const scope = userId ? `u:${userId}` : 'anon'
  return `tiknp_live_layout:${scope}:${sessionId}`
}

describe('liveLayoutPreference — supported layouts', () => {
  it('supports exactly 2, 4, 6, 9, 16', () => {
    assert.deepStrictEqual(SUPPORTED_LAYOUTS, ['2', '4', '6', '9', '16'])
  })

  it('default layout is 16', () => {
    assert.strictEqual(DEFAULT_LAYOUT, '16')
  })
})

describe('getSavedLayout — read', () => {
  it('returns default when no value is stored', () => {
    installFakeLocalStorage()
    assert.strictEqual(getSavedLayout('user-1', 'sess-1'), DEFAULT_LAYOUT)
  })

  it('returns default when sessionId is missing', () => {
    installFakeLocalStorage()
    assert.strictEqual(getSavedLayout('user-1', undefined), DEFAULT_LAYOUT)
  })

  it('returns the saved valid layout', () => {
    installFakeLocalStorage()
    saveLayout('user-1', 'sess-1', '4')
    assert.strictEqual(getSavedLayout('user-1', 'sess-1'), '4')
  })

  it('returns default for an invalid/unsupported stored value', () => {
    installFakeLocalStorage()
    ;(globalThis.window as unknown as { localStorage: { setItem: (k: string, v: string) => void } }).localStorage.setItem(
      storedKey('user-1', 'sess-1'),
      '25',
    )
    assert.strictEqual(getSavedLayout('user-1', 'sess-1'), DEFAULT_LAYOUT)
  })

  it('returns default for a non-string stored value', () => {
    installFakeLocalStorage()
    ;(globalThis.window as unknown as { localStorage: { setItem: (k: string, v: string) => void } }).localStorage.setItem(
      storedKey('user-1', 'sess-1'),
      JSON.stringify({ layout: '4' }),
    )
    assert.strictEqual(getSavedLayout('user-1', 'sess-1'), DEFAULT_LAYOUT)
  })

  it('each supported layout round-trips', () => {
    installFakeLocalStorage()
    for (const layout of SUPPORTED_LAYOUTS) {
      saveLayout('user-1', 'sess-1', layout)
      assert.strictEqual(getSavedLayout('user-1', 'sess-1'), layout)
    }
  })
})

describe('saveLayout — write', () => {
  it('does not write an unsupported layout', () => {
    installFakeLocalStorage()
    saveLayout('user-1', 'sess-1', '25' as LiveLayout)
    assert.strictEqual(getSavedLayout('user-1', 'sess-1'), DEFAULT_LAYOUT)
  })

  it('does not write when sessionId is missing', () => {
    installFakeLocalStorage()
    saveLayout('user-1', undefined, '4')
    assert.strictEqual(getSavedLayout('user-1', undefined), DEFAULT_LAYOUT)
  })
})

describe('storage scoping — user/room isolation', () => {
  it('different users in the same session have independent preferences', () => {
    installFakeLocalStorage()
    saveLayout('user-a', 'sess-1', '2')
    saveLayout('user-b', 'sess-1', '9')
    assert.strictEqual(getSavedLayout('user-a', 'sess-1'), '2')
    assert.strictEqual(getSavedLayout('user-b', 'sess-1'), '9')
  })

  it('the same user in different sessions has independent preferences', () => {
    installFakeLocalStorage()
    saveLayout('user-1', 'sess-a', '4')
    saveLayout('user-1', 'sess-b', '16')
    assert.strictEqual(getSavedLayout('user-1', 'sess-a'), '4')
    assert.strictEqual(getSavedLayout('user-1', 'sess-b'), '16')
  })

  it('anonymous users are scoped by session under the anon key', () => {
    installFakeLocalStorage()
    saveLayout(undefined, 'sess-1', '6')
    assert.strictEqual(getSavedLayout(undefined, 'sess-1'), '6')
    assert.strictEqual(getSavedLayout('user-1', 'sess-1'), DEFAULT_LAYOUT)
  })

  it('clearing removes the persisted preference', () => {
    installFakeLocalStorage()
    saveLayout('user-1', 'sess-1', '9')
    assert.strictEqual(getSavedLayout('user-1', 'sess-1'), '9')
    clearSavedLayout('user-1', 'sess-1')
    assert.strictEqual(getSavedLayout('user-1', 'sess-1'), DEFAULT_LAYOUT)
  })
})
