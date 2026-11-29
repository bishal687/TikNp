import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { routeChromeForPath, showsMobileNavigation } from '../src/lib/route-chrome.ts'

describe('route chrome', () => {
  it('keeps standard browsing pages on the shared mobile navigation', () => {
    for (const path of ['/', '/explore', '/profile/creator', '/wallet', '/settings', '/live', '/live/studio']) {
      assert.equal(routeChromeForPath(path), 'standard', path)
      assert.equal(showsMobileNavigation(routeChromeForPath(path)), true, path)
    }
  })

  it('hides navigation for immersive media and live participant rooms', () => {
    for (const path of ['/watch/video-id', '/live/session-id']) {
      assert.equal(routeChromeForPath(path), 'immersive', path)
      assert.equal(showsMobileNavigation(routeChromeForPath(path)), false, path)
    }
  })

  it('hides navigation for focused creation, editing, comments, and payment flows', () => {
    for (const path of ['/create', '/upload', '/upload/edit', '/profile/edit', '/post/post-id', '/sound/track-id', '/wallet/payment', '/wallet/payment/result']) {
      assert.equal(routeChromeForPath(path), 'focus', path)
      assert.equal(showsMobileNavigation(routeChromeForPath(path)), false, path)
    }
  })

  it('keeps the navigation available in the split inbox experience', () => {
    for (const path of ['/inbox', '/inbox/requests']) {
      assert.equal(routeChromeForPath(path), 'split', path)
      assert.equal(showsMobileNavigation(routeChromeForPath(path)), true, path)
    }
  })

  it('normalizes trailing slashes', () => {
    assert.equal(routeChromeForPath('/watch/video-id/'), 'immersive')
    assert.equal(routeChromeForPath('/inbox/'), 'split')
  })
})
