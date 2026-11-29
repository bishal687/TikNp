import { test, expect, type Page } from '@playwright/test'
import { resolve } from 'node:path'

const demoVideo = resolve('public/assets/demo.mp4')
const databaseName = 'tiknp-create-workflow'

async function installFrontendAuth(page: Page) {
  const payload = Buffer.from(JSON.stringify({ sub: 'create-test-user', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')
  const token = `eyJhbGciOiJIUzI1NiJ9.${payload}.frontend-test-signature`
  await page.addInitScript(({ token, user }) => {
    try {
      localStorage.setItem('tiknp_access_token', token)
      localStorage.setItem('tiknp_user', JSON.stringify(user))
    } catch {
      // The application document provides storage once navigation starts.
    }
  }, {
    token,
    user: {
      id: 'create-test-user',
      username: 'create_tester',
      fullName: 'Create Tester',
      avatarUrl: null,
      isVerified: false,
      isPrivate: false,
    },
  })
  await page.route('**/api/v1/**', async route => {
    const url = new URL(route.request().url())
    const data = url.pathname.endsWith('/sidebar/summary')
      ? { notificationsUnreadCount: 0, messagesUnreadCount: 0 }
      : url.pathname.endsWith('/sidebar/following')
        ? []
        : url.pathname.endsWith('/unread-count')
          ? { unreadCount: 0 }
          : {}
    const headers = {
      'Access-Control-Allow-Origin': route.request().headers().origin ?? 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    }
    await route.fulfill({
      status: route.request().method() === 'OPTIONS' ? 204 : 200,
      headers,
      contentType: 'application/json',
      body: route.request().method() === 'OPTIONS' ? '' : JSON.stringify({ data }),
    })
  })
}

async function seedCheckpoint(page: Page, record: Record<string, unknown>) {
  await page.evaluate(async ({ databaseName, record }) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains('sessions')) db.createObjectStore('sessions', { keyPath: 'id' })
        if (!db.objectStoreNames.contains('assets')) {
          const assets = db.createObjectStore('assets', { keyPath: 'id' })
          assets.createIndex('sessionId', 'sessionId', { unique: false })
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('sessions', 'readwrite')
      transaction.objectStore('sessions').put(record)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
    database.close()
  }, { databaseName, record })
}

async function expectNoHorizontalOverflow(page: Page) {
  const dimensions = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }))
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.width)
}

async function savedDetails(page: Page): Promise<{ caption: string | null; visibility: string | null }> {
  return page.evaluate(async databaseName => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const records = await new Promise<Array<{ updatedAt: string; details?: { caption?: string; visibility?: string } }>>((resolve, reject) => {
      const request = database.transaction('sessions', 'readonly').objectStore('sessions').getAll()
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    database.close()
    records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    return {
      caption: records[0]?.details?.caption ?? null,
      visibility: records[0]?.details?.visibility ?? null,
    }
  }, databaseName)
}

test.beforeEach(async ({ page }) => {
  await installFrontendAuth(page)
})

test('redirects invalid stages and opens the recorder directly from 320px to large mobile', async ({ page }) => {
  await page.goto('/create?stage=timeline')
  await expect(page).toHaveURL(/\/create\?stage=source/)
  await expect(page.getByRole('heading', { name: 'Record video' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Share a video' })).toHaveCount(0)
  await expect(page.locator('.spatial-experience')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Add sound' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Filters', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Effects', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Upload from device' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start recording' })).toBeVisible()
  await expect.poll(() => page.locator('canvas[aria-label="Live camera preview"]').evaluate(canvas => (canvas as HTMLCanvasElement).width)).toBeGreaterThan(300)
  const speed = page.getByRole('button', { name: 'Speed, coming soon' })
  await expect(speed).toHaveAttribute('aria-disabled', 'true')
  await speed.click({ force: true })
  await expect(page.getByText('Playback speed is coming in a later update.')).toBeVisible()
  await page.getByRole('button', { name: '3m recording, coming soon' }).click({ force: true })
  await expect(page.getByText('3m recording is coming in a later update.')).toBeVisible()
  for (const viewport of [{ width: 320, height: 568 }, { width: 320, height: 844 }, { width: 375, height: 844 }, { width: 390, height: 844 }, { width: 430, height: 932 }]) {
    await page.setViewportSize(viewport)
    const dimensions = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }))
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.width)
    const undersizedTargets = await page.locator('button:visible').evaluateAll(buttons => buttons
      .map(button => button.getBoundingClientRect())
      .filter(rect => rect.width > 0 && rect.height > 0 && (rect.width < 44 || rect.height < 44))
      .length)
    expect(undersizedTargets).toBe(0)
    const rail = await page.getByLabel('Recorder tools').boundingBox()
    const recordButton = await page.getByRole('button', { name: 'Start recording' }).boundingBox()
    expect(rail).not.toBeNull()
    expect(recordButton).not.toBeNull()
    expect(rail!.y + rail!.height).toBeLessThan(recordButton!.y)
  }
  await page.goto('/create?stage=result')
  await expect(page).toHaveURL(/\/create\?stage=source/)
})

test('redirects the retired upload page to the recorder', async ({ page }) => {
  await page.goto('/upload')
  await expect(page).toHaveURL(/\/create\?stage=source/)
  await expect(page.getByRole('heading', { name: 'Record video' })).toBeVisible()
})

test('records a fake-camera clip and opens it in the publish editor', async ({ page }) => {
  test.setTimeout(60000)
  await page.goto('/create?stage=source')
  await expect(page.getByRole('heading', { name: 'Record video' })).toBeVisible()
  await expect.poll(() => page.locator('canvas[aria-label="Live camera preview"]').evaluate(canvas => (canvas as HTMLCanvasElement).width)).toBeGreaterThan(300)
  await page.getByRole('button', { name: 'Start recording' }).click()
  await expect(page.getByRole('button', { name: 'Stop recording' })).toBeVisible()
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'Stop recording' }).click()
  await expect(page.getByRole('button', { name: 'Use video' })).toBeVisible({ timeout: 15000 })
  await page.getByRole('button', { name: 'Use video' }).click()
  await expect(page).toHaveURL(/\/create\?stage=editor/, { timeout: 20000 })
  await expect(page.getByRole('heading', { name: 'Edit video' })).toBeVisible()
})

test('restores editor history without adding entries for tool tabs', async ({ page }) => {
  await page.goto('/create?stage=source')
  await expect(page.getByRole('heading', { name: 'Record video' })).toBeVisible()
  await page.locator('input[type="file"]').setInputFiles(demoVideo)
  await expect(page).toHaveURL(/\/create\?stage=editor/, { timeout: 20000 })
  await expect(page.getByRole('heading', { name: 'Edit video' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Templates', exact: true })).toBeInViewport()
  for (const tool of ['Trim', 'Filters', 'Text', 'Audio', 'Cover', 'Details']) {
    await expect(page.getByRole('tab', { name: tool, exact: true })).toBeInViewport()
  }
  const historyLength = await page.evaluate(() => history.length)
  await page.getByRole('tab', { name: 'Text' }).click()
  expect(await page.evaluate(() => history.length)).toBe(historyLength)
  await expect(page).toHaveURL(/\/create\?stage=editor/)
  await page.goBack()
  await expect(page).toHaveURL(/\/create\?stage=source/)
  await expect(page.getByRole('heading', { name: 'Record video' })).toBeVisible()
  await page.goForward()
  await expect(page).toHaveURL(/\/create\?stage=editor/)
})

test('provides a functional filmstrip timeline and responsive editor tools', async ({ page }) => {
  test.setTimeout(60000)
  await page.goto('/create?stage=source')
  await expect(page.getByRole('heading', { name: 'Record video' })).toBeVisible()
  await page.locator('input[type="file"]').setInputFiles(demoVideo)
  await expect(page).toHaveURL(/\/create\?stage=editor/, { timeout: 20000 })
  await expect(page.getByRole('heading', { name: 'Edit video' })).toBeVisible()

  const timeline = page.getByLabel('Video timeline', { exact: true })
  const track = page.getByLabel('Trim and playhead controls')
  const trimEnd = page.getByRole('slider', { name: 'Trim end' })
  const trimStart = page.getByRole('slider', { name: 'Trim start' })
  const playhead = page.getByRole('slider', { name: 'Timeline playhead' })
  await expect(timeline).toBeInViewport()
  await expect(timeline.locator('img')).toHaveCount(10, { timeout: 20000 })
  await expect.poll(async () => Number(await trimEnd.getAttribute('aria-valuenow'))).toBeGreaterThan(1)
  const initialTrimEnd = Number(await trimEnd.getAttribute('aria-valuenow'))
  await trimEnd.focus()
  await trimEnd.press('ArrowLeft')
  await expect.poll(async () => Number(await trimEnd.getAttribute('aria-valuenow'))).toBeCloseTo(initialTrimEnd - 0.1, 2)
  await trimEnd.press('Shift+ArrowLeft')
  await expect.poll(async () => Number(await trimEnd.getAttribute('aria-valuenow'))).toBeCloseTo(initialTrimEnd - 1.1, 2)

  const trackBounds = await track.boundingBox()
  expect(trackBounds).not.toBeNull()
  const endHandle = await trimEnd.boundingBox()
  expect(endHandle).not.toBeNull()
  await page.mouse.move(endHandle!.x + endHandle!.width / 2, endHandle!.y + endHandle!.height / 2)
  await page.mouse.down()
  await page.mouse.move(trackBounds!.x + trackBounds!.width * 0.9, trackBounds!.y + trackBounds!.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect.poll(async () => Number(await trimEnd.getAttribute('aria-valuenow'))).toBeCloseTo(initialTrimEnd * 0.9, 1)

  const startHandle = await trimStart.boundingBox()
  expect(startHandle).not.toBeNull()
  await page.mouse.move(startHandle!.x + startHandle!.width / 2, startHandle!.y + startHandle!.height / 2)
  await page.mouse.down()
  await page.mouse.move(trackBounds!.x + trackBounds!.width * 0.12, trackBounds!.y + trackBounds!.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect.poll(async () => Number(await trimStart.getAttribute('aria-valuenow'))).toBeCloseTo(initialTrimEnd * 0.12, 1)

  const outputDuration = Number(await playhead.getAttribute('aria-valuemax'))
  await page.mouse.click(trackBounds!.x + trackBounds!.width * 0.65, trackBounds!.y + trackBounds!.height / 2)
  await expect.poll(async () => Number(await playhead.getAttribute('aria-valuenow'))).toBeCloseTo(outputDuration * 0.65, 1)
  await playhead.focus()
  await playhead.press('End')
  await expect.poll(async () => Number(await playhead.getAttribute('aria-valuenow'))).toBeCloseTo(outputDuration, 2)
  await playhead.press('Home')
  await expect(playhead).toHaveAttribute('aria-valuenow', '0')

  await page.getByRole('button', { name: 'Add audio', exact: true }).click()
  await expect(page.getByRole('tab', { name: 'Audio', exact: true })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('button', { name: /Sunset Drive/ }).click()
  const audioTrack = page.getByRole('button', { name: 'Audio track: Sunset Drive' })
  await expect(audioTrack).toBeVisible()
  if (await page.getByRole('button', { name: 'Close tool panel' }).isVisible()) {
    await page.getByRole('button', { name: 'Close tool panel' }).click()
    await expect(page.getByRole('tab', { name: 'Audio', exact: true })).toBeFocused()
  } else {
    await page.getByRole('tab', { name: 'Audio', exact: true }).click()
  }

  const viewports = [
    { width: 320, height: 568 },
    { width: 320, height: 844 },
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
  ]
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    await expectNoHorizontalOverflow(page)
    await expect(timeline).toBeInViewport()
    await expect(page.locator('[aria-label^="Output resolution"]')).toBeInViewport()
    for (const tool of ['Trim', 'Filters', 'Text', 'Audio', 'Cover', 'Details']) {
      await expect(page.getByRole('tab', { name: tool, exact: true })).toBeInViewport()
    }
    const undersizedTargets = await page.locator('.video-editor-scope button:visible').evaluateAll(buttons => buttons
      .map(button => ({
        label: button.getAttribute('aria-label') ?? button.textContent?.trim() ?? button.className,
        width: button.getBoundingClientRect().width,
        height: button.getBoundingClientRect().height,
      }))
      .filter(target => target.width > 0 && target.height > 0 && (target.width < 44 || target.height < 44)))
    expect(undersizedTargets, JSON.stringify({ viewport, undersizedTargets })).toHaveLength(0)
    const timelineBounds = await timeline.boundingBox()
    const dockBounds = await page.getByRole('navigation', { name: 'Editing tools', exact: true }).boundingBox()
    expect(timelineBounds).not.toBeNull()
    expect(dockBounds).not.toBeNull()
    expect(timelineBounds!.y + timelineBounds!.height).toBeLessThanOrEqual(dockBounds!.y + 1)

    await page.getByRole('tab', { name: 'Text', exact: true }).click()
    const toolPanel = page.locator('.editor-tool-panel')
    await expect(toolPanel).toBeVisible()
    if (viewport.width < 768) {
      await expect.poll(async () => {
        const panelBounds = await toolPanel.boundingBox()
        if (!panelBounds || !dockBounds) return Number.POSITIVE_INFINITY
        return panelBounds.y + panelBounds.height - dockBounds.y
      }).toBeLessThanOrEqual(1)
    } else {
      expect((await toolPanel.boundingBox())!.width).toBeGreaterThanOrEqual(340)
    }
    await page.keyboard.press('Escape')
    await expect(page.getByRole('tab', { name: 'Text', exact: true })).toBeFocused()
    await expect(toolPanel).toHaveAttribute('data-open', 'false')
  }
})

test('persists publish details through back, forward, and reload', async ({ page }) => {
  test.setTimeout(60000)
  await page.goto('/create?stage=source')
  await expect(page.getByRole('heading', { name: 'Record video' })).toBeVisible()
  await page.locator('input[type="file"]').setInputFiles(demoVideo)
  await expect(page).toHaveURL(/\/create\?stage=editor/, { timeout: 20000 })
  await expect(page.getByLabel('Video edit preview', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Video timeline', { exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Details', exact: true }).click()
  const editorCaption = page.getByPlaceholder(/Describe your video/)
  await editorCaption.pressSequentially('Saved from the Create workflow')
  await expect(editorCaption).toBeFocused()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page).toHaveURL(/\/create\?stage=details/, { timeout: 45000 })
  await expect(page.getByRole('heading', { name: 'Publish', exact: true })).toBeVisible()
  if (test.info().project.name === 'mobile-360') await page.setViewportSize({ width: 320, height: 844 })
  await expectNoHorizontalOverflow(page)
  const caption = page.getByPlaceholder(/Describe your video/)
  await expect(caption).toBeVisible({ timeout: 20000 })
  await expectNoHorizontalOverflow(page)
  await caption.fill('')
  await caption.pressSequentially('Saved from the Create workflow')
  await expect(caption).toBeFocused()
  await page.getByRole('button', { name: 'Privacy', exact: true }).click()
  await page.getByRole('radio', { name: /Followers/ }).click()
  await expect(page.getByRole('button', { name: 'Followers', exact: true })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/create\?stage=editor/)
  await page.goForward()
  await expect(page).toHaveURL(/\/create\?stage=details/)
  await expect(caption).toHaveValue('Saved from the Create workflow')
  await expect(page.getByRole('button', { name: 'Followers', exact: true })).toBeVisible()
  await expect.poll(() => savedDetails(page)).toEqual({
    caption: 'Saved from the Create workflow',
    visibility: 'followers_only',
  })
  await page.reload()
  await expect(page).toHaveURL(/\/create\?stage=details/)
  await expect(page.getByPlaceholder(/Describe your video/)).toHaveValue('Saved from the Create workflow', { timeout: 20000 })
  await expect(page.getByRole('button', { name: 'Followers', exact: true })).toBeVisible()
})

test('confirms dirty source exits for hardware back and explicit close', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/help')
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await page.getByRole('button', { name: /Create short/ }).click()
  await expect(page).toHaveURL(/\/create\?stage=source/)
  await expect(page.getByRole('heading', { name: 'Record video' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Share a video' })).toHaveCount(0)
  await page.locator('input[type="file"]').setInputFiles(demoVideo)
  await expect(page).toHaveURL(/\/create\?stage=editor/, { timeout: 20000 })
  await expect(page.getByRole('heading', { name: 'Edit video' })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/create\?stage=source/)
  await expect(page.getByRole('heading', { name: 'Record video' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog', { name: 'Discard this Short?' })).toBeVisible()
  await expect(page).toHaveURL(/\/create\?stage=source/)
  await page.getByRole('button', { name: 'Keep editing' }).last().click()
  await expect(page.getByRole('dialog', { name: 'Discard this Short?' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Close recorder', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Discard this Short?' })).toBeVisible()
  await page.getByRole('button', { name: 'Discard', exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('restores missing-media checkpoints honestly and accepts only confirmed results', async ({ page }) => {
  await page.goto('/create?stage=source')
  const timestamp = new Date().toISOString()
  const project = {
    trimStart: 0,
    trimEnd: 4,
    filter: 'original',
    intensity: 0.65,
    overlays: [],
    music: null,
    originalVolume: 1,
    coverTime: 0,
    presetId: 'clean',
    presetIntensity: 1,
  }
  await seedCheckpoint(page, {
    id: 'missing-media-session',
    version: 1,
    stage: 'details',
    createdAt: timestamp,
    updatedAt: timestamp,
    source: { name: 'source.mp4', type: 'video/mp4', size: 100, lastModified: 1, duration: 4, width: 1080, height: 1920 },
    editorProject: project,
    export: { name: 'export.mp4', type: 'video/mp4', size: 120, lastModified: 2, duration: 4, width: 1080, height: 1920, cover: null },
    details: { caption: 'Metadata only', visibility: 'public' },
    upload: { step: 'error', postId: null, mediaId: null, error: 'Interrupted', updatedAt: timestamp },
    result: null,
    mediaStatus: 'missing',
    mediaError: 'Quota exceeded',
  })
  await page.goto('/create?stage=details')
  await expect(page).toHaveURL(/\/create\?stage=source/)
  await expect(page.getByText(/did not retain the media files/i)).toBeVisible()

  await seedCheckpoint(page, {
    id: 'published-result-session',
    version: 1,
    stage: 'result',
    createdAt: timestamp,
    updatedAt: new Date(Date.parse(timestamp) + 1000).toISOString(),
    source: null,
    editorProject: null,
    export: null,
    details: { caption: '', visibility: 'public' },
    upload: null,
    result: { kind: 'published', postId: 'published-post', completedAt: timestamp },
    mediaStatus: 'none',
    mediaError: null,
  })
  await page.goto('/create?stage=result')
  await expect(page.getByRole('heading', { name: 'Your Short is published' })).toBeVisible()
  await expect(page.locator('[data-post-id="published-post"]')).toBeVisible()
})
