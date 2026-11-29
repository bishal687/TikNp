import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  TOKEN_KEY,
  USER_KEY,
  clearAuthValues,
  readAuthValue,
  subscribeAuthState,
  updateAuthValue,
  writeAuthValues,
} from '../src/lib/authStorage.ts'

class MemoryStorage implements Storage {
  private values = new Map<string, string>()

  get length(): number {
    return this.values.size
  }

  clear(): void {
    this.values.clear()
  }

  getItem(key: string): string | null {
    return this.values.get(String(key)) ?? null
  }

  key(index: number): string | null {
    return Array.from(this.values.keys())[index] ?? null
  }

  removeItem(key: string): void {
    this.values.delete(String(key))
  }

  setItem(key: string, value: string): void {
    this.values.set(String(key), String(value))
  }
}

const originalWindow = globalThis.window
let sessionStorage: MemoryStorage
let localStorage: MemoryStorage

beforeEach(() => {
  sessionStorage = new MemoryStorage()
  localStorage = new MemoryStorage()
  globalThis.window = { sessionStorage, localStorage } as unknown as Window & typeof globalThis
})

afterEach(() => {
  if (originalWindow === undefined) {
    delete (globalThis as { window?: Window & typeof globalThis }).window
  } else {
    globalThis.window = originalWindow
  }
})

describe('shared auth storage reactivity', () => {
  it('reads sessionStorage first and supports non-remember-me sessions', () => {
    localStorage.setItem(TOKEN_KEY, 'persistent-token')
    assert.equal(readAuthValue(TOKEN_KEY), 'persistent-token')

    writeAuthValues({ [TOKEN_KEY]: 'session-token', [USER_KEY]: '{"id":"user-1"}' }, false)

    assert.equal(readAuthValue(TOKEN_KEY), 'session-token')
    assert.equal(readAuthValue(USER_KEY), '{"id":"user-1"}')
    assert.equal(localStorage.getItem(TOKEN_KEY), null)
    assert.equal(localStorage.getItem(USER_KEY), null)
  })

  it('notifies subscribers on silent refresh, account switch, and logout', () => {
    const snapshots: Array<string | null> = []
    const unsubscribe = subscribeAuthState(() => {
      snapshots.push(readAuthValue(TOKEN_KEY))
    })

    writeAuthValues({ [TOKEN_KEY]: 'first-token' }, true)
    updateAuthValue(TOKEN_KEY, 'refreshed-token')
    writeAuthValues({ [TOKEN_KEY]: 'second-account-token' }, false)
    clearAuthValues()

    assert.deepEqual(snapshots, [
      'first-token',
      'refreshed-token',
      'second-account-token',
      null,
    ])
    assert.equal(readAuthValue(TOKEN_KEY), null)

    unsubscribe()
    unsubscribe()
    updateAuthValue(TOKEN_KEY, 'after-unsubscribe')
    assert.equal(snapshots.length, 4)
  })

  it('keeps a silent refresh in the existing sessionStorage owner', () => {
    writeAuthValues({ [TOKEN_KEY]: 'session-token' }, false)
    updateAuthValue(TOKEN_KEY, 'session-refreshed-token')

    assert.equal(sessionStorage.getItem(TOKEN_KEY), 'session-refreshed-token')
    assert.equal(localStorage.getItem(TOKEN_KEY), null)
    assert.equal(readAuthValue(TOKEN_KEY), 'session-refreshed-token')
  })

  it('does not notify when clearing an already empty auth store', () => {
    let notifications = 0
    const unsubscribe = subscribeAuthState(() => { notifications += 1 })

    clearAuthValues()
    assert.equal(notifications, 0)

    writeAuthValues({ [TOKEN_KEY]: 'token' }, true)
    assert.equal(notifications, 1)
    clearAuthValues()
    assert.equal(notifications, 2)
    unsubscribe()
  })
})
