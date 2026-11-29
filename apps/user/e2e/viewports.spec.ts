import { test, expect } from '@playwright/test'
import { apiLogin, LIVE_SESSION } from './helpers'

const sizes = [
  ['360x800', 360, 800], ['390x844', 390, 844], ['430x932', 430, 932],
  ['768x1024', 768, 1024], ['1024x1366', 1024, 1366], ['1280x800', 1280, 800],
  ['1440x900', 1440, 900], ['1920x1080', 1920, 1080],
] as const

for (const [name, w, h] of sizes) {
  test(`wallet @ ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h })
    await apiLogin(page, 'VIEWER')
    await page.goto('/wallet')
    await page.waitForTimeout(2000)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(overflow, `horizontal overflow at ${name}`).toBe(false)
    await page.screenshot({ path: `e2e/artifacts/wallet-${name}.png` })
  })
}

test('live room @ 360x800', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await apiLogin(page, 'VIEWER')
  await page.goto(`/live/${LIVE_SESSION}`)
  await page.waitForTimeout(5000)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  expect(overflow, 'horizontal overflow at 360px').toBe(false)
  await page.screenshot({ path: 'e2e/artifacts/live-360.png', fullPage: true })
})
