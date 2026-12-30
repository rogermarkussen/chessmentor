import { expect, type Page, test } from '@playwright/test'
import { lagParti } from './data.ts'

const førTabbe = 'e2e4 e7e5 f1c4 b8c6 d1f3'
const panel = (page: Page) => page.getByRole('region', { name: 'Veiledning' })
const status = (page: Page) => page.getByRole('status')

async function flytt(page: Page, fra: string, til: string) {
  for (const f of [fra, til]) {
    const b = await page.locator(`[data-felt="${f}"]`).boundingBox()
    if (!b) throw new Error('Ikke synlig')
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  }
}

test('en tabbe stopper partiet, forklares og kan prøves på nytt', async ({ page }) => {
  lagParti('b', førTabbe)
  await page.goto('/')
  await flytt(page, 'c6', 'd4')
  await expect(panel(page)).toContainText('Nd4 svekker stillingen')
  await expect(panel(page)).toContainText('til 0 %')
  await expect(panel(page)).toContainText('Motstanderen svarer Qxf7#')
  await expect(panel(page)).toContainText('Forklart av Claude')
  await expect(page.locator('[data-pil]')).toHaveCount(0)
  await panel(page).getByRole('button', { name: 'Prøv igjen' }).click()
  await expect(panel(page)).toHaveCount(0)
  await expect(page.locator('[data-pa="c6"]')).toHaveAttribute('data-brikke', 'bN')
  await expect(status(page)).toHaveText('Din tur')
  await flytt(page, 'g8', 'f6')
  await expect(page.getByRole('list', { name: 'Trekk' }).getByRole('button')).toHaveCount(7)
  await expect(panel(page)).toHaveCount(0)
})

test('det beste trekket vises først når Roger ber om det, og partiet kan gå videre', async ({ page }) => {
  lagParti('b', førTabbe)
  await page.goto('/')
  await flytt(page, 'c6', 'd4')
  await panel(page).getByRole('button', { name: 'Vis det beste trekket' }).click()
  await expect(panel(page)).toContainText('Best var')
  await expect(page.locator('[data-pil]')).toHaveCount(1)
  await expect(page.locator('[data-pa="c6"]')).toHaveCount(1)
  await panel(page).getByRole('button', { name: 'Spill videre' }).click()
  await expect(panel(page)).toHaveCount(0)
  await expect(page.getByRole('list', { name: 'Trekk' }).getByRole('button')).toHaveCount(7)
})

test('varselet står der etter ny lasting', async ({ page }) => {
  lagParti('b', `${førTabbe} c6d4`)
  await page.goto('/')
  await expect(panel(page)).toContainText('Nd4 svekker stillingen')
})

test('varselet forsvinner når Roger gir opp', async ({ page }) => {
  lagParti('b', `${førTabbe} c6d4`)
  await page.goto('/')
  await expect(panel(page)).toBeVisible()
  await page.getByRole('button', { name: 'Gi opp' }).click()
  await page.getByRole('button', { name: 'Ja, gi opp' }).click()
  await expect(status(page)).toContainText('Du ga opp')
  await expect(panel(page)).toHaveCount(0)
})

test('forklaringen forkastes når modellen foreslår egne trekk', async ({ page }) => {
  lagParti('w', 'e2e4 e7e5 g1h3 g8f6')
  await page.addInitScript(() => localStorage.setItem('veiledning', '{"varsel":"små"}'))
  await page.goto('/')
  await flytt(page, 'd1', 'h5')
  await expect(panel(page)).toContainText('Fra Stockfish')
  await expect(panel(page)).toContainText('Nxh5')
  await expect(panel(page)).not.toContainText('Nf3')
})

test('ingen stopp når varselet er av, og valget huskes', async ({ page }) => {
  lagParti('b', førTabbe)
  await page.goto('/')
  await page.getByRole('button', { name: 'Veiledning' }).click()
  await page.getByRole('radio', { name: /Aldri/ }).check()
  await page.getByRole('button', { name: 'Ferdig' }).click()
  await page.reload()
  await flytt(page, 'c6', 'd4')
  await expect(page.getByRole('list', { name: 'Trekk' }).getByRole('button')).toHaveCount(7)
  await expect(panel(page)).toHaveCount(0)
})

test('partiet går videre med beskjed når vurderingen svikter', async ({ page }) => {
  lagParti('b', førTabbe)
  await page.route('**/vurder', (r) => r.fulfill({ status: 500, json: { feil: 'Motoren stoppet' } }))
  await page.goto('/')
  await flytt(page, 'c6', 'd4')
  await expect(page.getByRole('list', { name: 'Trekk' }).getByRole('button')).toHaveCount(7)
  await expect(page.getByRole('alert')).toContainText('Trekket ble ikke vurdert')
})

test('hint viser først brikken og så trekket', async ({ page }) => {
  lagParti('w', 'e2e4 e7e5 f1c4 b8c6 d1f3 c6d4')
  await page.goto('/')
  await page.getByRole('button', { name: 'Hint' }).click()
  await expect(page.getByRole('note')).toHaveText('Se på brikken på f3.')
  await expect(page.locator('[data-pil]')).toHaveAttribute('data-pil', 'f3')
  await page.getByRole('button', { name: 'Vis trekket' }).click()
  await expect(page.getByRole('note')).toHaveText('Stockfish ville spilt Qxf7#.')
  await expect(page.locator('[data-pil]')).toHaveAttribute('data-pil', 'f3f7')
})
