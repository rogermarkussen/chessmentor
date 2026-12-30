import { expect, type Page, test } from '@playwright/test'
import { lagParti, medLager, spillUt } from './data.ts'

const antall = (page: Page) => page.evaluate(() => (window as unknown as { lyder: number }).lyder)

async function flytt(page: Page, fra: string, til: string) {
  for (const f of [fra, til]) {
    const b = await page.locator(`[data-felt="${f}"]`).boundingBox()
    if (!b) throw new Error('Ikke synlig')
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  }
}

test('lyd ved begges trekk, og valget om å slå den av huskes', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { lyder: number }
    w.lyder = 0
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...a) {
      w.lyder++
      return start.apply(this, a)
    }
  })
  const { id } = lagParti('w', '')
  await page.route('**/motortrekk', (r) =>
    r.fulfill({
      json: medLager((l) => spillUt(l, id, (l.hent(id)?.trekk.length ?? 0) === 1 ? 'e7e5' : 'b8c6')),
    }),
  )
  await page.goto('/')
  await expect(page.getByRole('status')).toHaveText('Din tur')
  expect(await antall(page)).toBe(0)
  await flytt(page, 'e2', 'e4')
  await expect(page.locator('[data-pa="e5"]')).toHaveCount(1)
  expect(await antall(page)).toBe(2)

  await page.getByRole('button', { name: 'Lyd' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Lyd' })).toHaveAttribute('aria-pressed', 'false')
  await flytt(page, 'g1', 'f3')
  await expect(page.locator('[data-pa="c6"]')).toHaveCount(1)
  expect(await antall(page)).toBe(0)
})
