import { test, expect } from '@playwright/test'

test.skip(({ viewport }) => (viewport?.width ?? 0) >= 768, 'Mobile navigation is hidden at tablet and desktop widths')

test('renders the five reference-style destinations in order with accessible touch targets', async ({ page }) => {
  await page.goto('/')

  const navigation = page.getByRole('navigation', { name: 'Primary navigation' })
  await expect(navigation).toBeVisible()

  const items = navigation.locator(':scope > a, :scope > button')
  await expect(items).toHaveCount(5)
  expect((await items.allTextContents()).map(text => text.trim())).toEqual([
    'Home',
    'Discover',
    'Create',
    'Messages',
    'Profile',
  ])

  await expect(navigation.getByRole('link', { name: 'Home', exact: true })).toHaveAttribute('aria-current', 'page')

  const undersizedTargets = await items.evaluateAll(elements => elements
    .map(element => {
      const bounds = element.getBoundingClientRect()
      return { label: element.textContent?.trim(), width: bounds.width, height: bounds.height }
    })
    .filter(target => target.width < 44 || target.height < 44))

  expect(undersizedTargets).toEqual([])
})

test('keeps route active states and the Create sheet behavior intact', async ({ page }) => {
  await page.goto('/')

  const navigation = page.getByRole('navigation', { name: 'Primary navigation' })
  await navigation.getByRole('link', { name: 'Discover', exact: true }).click()
  await expect(page).toHaveURL(/\/explore$/)
  await expect(navigation.getByRole('link', { name: 'Discover', exact: true })).toHaveAttribute('aria-current', 'page')

  const create = navigation.getByRole('button', { name: 'Create', exact: true })
  await create.click()
  const createSheet = page.getByRole('dialog', { name: 'Create', exact: true })
  await expect(createSheet).toBeVisible()
  await expect(createSheet.getByRole('button', { name: /Create short/ })).toBeVisible()
  await expect(createSheet.getByRole('button', { name: /Go LIVE/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(createSheet).toBeHidden()
  await expect(create).toBeFocused()

  await page.goto('/following')
  await expect(navigation.getByRole('link', { name: 'Home', exact: true })).toHaveAttribute('aria-current', 'page')
})

test('preserves the guest authentication redirect for protected destinations', async ({ page }) => {
  await page.goto('/explore')

  const navigation = page.getByRole('navigation', { name: 'Primary navigation' })
  await navigation.getByRole('link', { name: 'Messages', exact: true }).click()

  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page).toHaveURL(/\/explore$/)
  await page.getByRole('button', { name: 'Close authentication dialog' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('fits narrow mobile widths and hides at the desktop breakpoint', async ({ page }) => {
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')

    const navigation = page.getByRole('navigation', { name: 'Primary navigation' })
    await expect(navigation).toBeVisible()

    const bounds = await navigation.boundingBox()
    expect(bounds).not.toBeNull()
    expect(bounds!.x).toBeGreaterThanOrEqual(0)
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width)

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(overflow, `horizontal overflow at ${width}px`).toBe(false)
  }

  await page.setViewportSize({ width: 768, height: 1024 })
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeHidden()
})
