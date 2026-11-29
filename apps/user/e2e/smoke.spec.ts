import { test, expect } from '@playwright/test'
import { readFileSync } from 'fs'
const creds = JSON.parse(readFileSync('e2e/.test-accounts.json', 'utf8'))

test('frontend loads', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/TikNP/i)
})

test('viewer login via API-backed UI', async ({ page }) => {
  await page.goto('/login')
  // fill login form if present
  const emailInput = page.locator('input[type="email"], input[name="email"], input[autocomplete="username"]').first()
  const passInput = page.locator('input[type="password"]').first()
  if (await emailInput.count()) {
    await emailInput.fill(creds.VIEWER.email)
    await passInput.fill(creds.VIEWER.password)
    await page.locator('button[type="submit"], button:has-text("Log in"), button:has-text("Sign in")').first().click()
    await page.waitForTimeout(3000)
    await page.screenshot({ path: 'e2e/artifacts/after-login.png' })
  }
})
