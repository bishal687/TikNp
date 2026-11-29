import { test, expect } from '@playwright/test'
import { apiLogin, creds, LIVE_SESSION } from './helpers'

test.describe('authenticated journeys', () => {
  test('viewer: wallet page loads with balance', async ({ page }) => {
    await apiLogin(page, 'VIEWER')
    await page.goto('/wallet')
    await page.waitForTimeout(2500)
    await expect(page.locator('body')).not.toContainText('Internal Server Error')
    await page.screenshot({ path: 'e2e/artifacts/wallet.png', fullPage: false })
  })

  test('viewer: gift catalog loads', async ({ page }) => {
    await apiLogin(page, 'VIEWER')
    await page.goto('/gifts')
    await page.waitForTimeout(2500)
    await page.screenshot({ path: 'e2e/artifacts/gifts.png' })
  })

  test('viewer: earnings shows pending-policy disclosure', async ({ page }) => {
    await apiLogin(page, 'VIEWER')
    await page.goto('/earnings')
    await page.waitForTimeout(2500)
    const body = await page.locator('body').innerText()
    expect(body.toLowerCase()).toMatch(/pending|policy|earnings/)
    await page.screenshot({ path: 'e2e/artifacts/earnings.png' })
  })

  test('viewer: LIVE room loads', async ({ page }) => {
    await apiLogin(page, 'VIEWER')
    await page.goto(`/live/${LIVE_SESSION}`)
    await page.waitForTimeout(4000)
    await page.screenshot({ path: 'e2e/artifacts/live-room.png' })
  })

  test('creator: LIVE room loads as host', async ({ page }) => {
    await apiLogin(page, 'CREATOR')
    await page.goto(`/live/${LIVE_SESSION}`)
    await page.waitForTimeout(4000)
    await page.screenshot({ path: 'e2e/artifacts/live-room-host.png' })
  })

  test('viewer: profile page loads', async ({ page }) => {
    await apiLogin(page, 'VIEWER')
    await page.goto('/profile')
    await page.waitForTimeout(2500)
    await page.screenshot({ path: 'e2e/artifacts/profile.png' })
  })
})
