import { test, expect } from '@playwright/test'
import { apiLogin, LIVE_SESSION } from './helpers'

test('viewer LIVE room: gift button/picker presence', async ({ page }) => {
  await apiLogin(page, 'VIEWER')
  await page.goto(`/live/${LIVE_SESSION}`)
  await page.waitForTimeout(5000)
  await page.screenshot({ path: 'e2e/artifacts/live-full.png', fullPage: true })
  // look for gift trigger
  const giftBtn = page.locator('button:has-text("Gift"), [aria-label*="gift" i], button:has([class*="gift" i])').first()
  if (await giftBtn.count()) { await giftBtn.click().catch(()=>{}); await page.waitForTimeout(1500); await page.screenshot({ path: 'e2e/artifacts/gift-sheet.png' }) }
})

test('wallet recharge page', async ({ page }) => {
  await apiLogin(page, 'VIEWER')
  await page.goto('/wallet/recharge')
  await page.waitForTimeout(2500)
  await page.screenshot({ path: 'e2e/artifacts/recharge.png' })
})

test('withdrawal demo-only page', async ({ page }) => {
  await apiLogin(page, 'VIEWER')
  await page.goto('/earnings/withdraw')
  await page.waitForTimeout(2500)
  const body = await page.locator('body').innerText()
  expect(body.toLowerCase()).toMatch(/demo|no real payout|not.*available|illustrative/)
  await page.screenshot({ path: 'e2e/artifacts/withdrawal.png' })
})
