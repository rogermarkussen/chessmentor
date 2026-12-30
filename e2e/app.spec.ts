import { expect, test } from '@playwright/test'

test('appen åpner', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'ChessMentor' })).toBeVisible()
})
