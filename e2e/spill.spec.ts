import { expect, type Locator, type Page, test } from '@playwright/test'
import { spillAv } from '../src/felles/parti.ts'
import { lagParti, medLager, spillUt } from './data.ts'

const felt = (page: Page, navn: string) =>
  page.getByRole('group', { name: 'Sjakkbrett' }).getByRole('button', { name: new RegExp(`^${navn}\\b`) })
const brikke = (page: Page, sted: string) => page.locator(`[data-pa="${sted}"]`)
const status = (page: Page) => page.getByRole('status')

async function midt(l: Locator): Promise<{ x: number; y: number }> {
  const b = await l.boundingBox()
  if (!b) throw new Error('Ikke synlig')
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}

async function klikkTrekk(page: Page, fra: string, til: string) {
  for (const navn of [fra, til]) {
    const p = await midt(felt(page, navn))
    await page.mouse.click(p.x, p.y)
  }
}

async function dra(page: Page, fra: string, til: string) {
  const a = await midt(felt(page, fra))
  const b = await midt(felt(page, til))
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(b.x, b.y, { steps: 6 })
  await page.mouse.up()
}

test('nytt parti mot Stockfish, med klikk og dra', async ({ page }) => {
  lagParti('w', '')
  await page.goto('/')
  await page.getByRole('button', { name: 'Nytt parti' }).click()
  await page.getByRole('button', { name: 'Start partiet' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await klikkTrekk(page, 'e2', 'e4')
  await expect(brikke(page, 'e4')).toHaveAttribute('data-brikke', 'wP')
  await expect(status(page)).toHaveText('Din tur')
  await expect(page.getByRole('list', { name: 'Trekk' }).getByRole('button')).toHaveCount(2)
  await dra(page, 'g1', 'f3')
  await expect(brikke(page, 'f3')).toHaveAttribute('data-brikke', 'wN')
  await expect(status(page)).toHaveText('Din tur')
  await expect(page.getByRole('list', { name: 'Trekk' }).getByRole('button')).toHaveCount(4)
})

test('Stockfish begynner når Roger er svart, og brettet er snudd', async ({ page }) => {
  lagParti('w', '')
  await page.goto('/')
  await page.getByRole('button', { name: 'Nytt parti' }).click()
  await page.getByText('Svart', { exact: true }).click()
  await page.getByRole('button', { name: 'Start partiet' }).click()
  await expect(page.getByRole('list', { name: 'Trekk' }).getByRole('button')).toHaveCount(1)
  expect((await midt(felt(page, 'e8'))).y).toBeGreaterThan((await midt(felt(page, 'e1'))).y)
})

test('ulovlig trekk går tilbake', async ({ page }) => {
  lagParti('w', '')
  await page.goto('/')
  await dra(page, 'e2', 'e5')
  await expect(brikke(page, 'e2')).toHaveAttribute('data-brikke', 'wP')
  await expect(brikke(page, 'e5')).toHaveCount(0)
  await expect(status(page)).toHaveText('Din tur')
})

test('rokade flytter både konge og tårn', async ({ page }) => {
  lagParti('w', 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5')
  await page.goto('/')
  await klikkTrekk(page, 'e1', 'g1')
  await expect(brikke(page, 'g1')).toHaveAttribute('data-brikke', 'wK')
  await expect(brikke(page, 'f1')).toHaveAttribute('data-brikke', 'wR')
})

test('bonden blir til springer når Roger velger det', async ({ page }) => {
  lagParti('w', 'a2a4 b7b5 a4b5 a7a6 b5a6 c8b7 a6b7 b8c6')
  await page.goto('/')
  await dra(page, 'b7', 'a8')
  await page.getByRole('dialog', { name: 'Velg offiser' }).getByRole('button', { name: 'springer' }).click()
  await expect(brikke(page, 'a8')).toHaveAttribute('data-brikke', 'wN')
  await expect(page.getByRole('button', { name: 'bxa8=N' })).toBeVisible()
})

test('matt avslutter partiet, og resultatet står der etter ny lasting', async ({ page }) => {
  lagParti('b', 'f2f3 e7e5 g2g4')
  await page.goto('/')
  await klikkTrekk(page, 'd8', 'h4')
  await expect(status(page)).toHaveText('Du vant. Sjakk matt.')
  await page.reload()
  await expect(status(page)).toHaveText('Du vant. Sjakk matt.')
})

test('gi opp krever bekreftelse', async ({ page }) => {
  lagParti('w', 'e2e4 e7e5')
  await page.goto('/')
  await page.getByRole('button', { name: 'Gi opp' }).click()
  await expect(status(page)).toHaveText('Din tur')
  await page.getByRole('button', { name: 'Ja, gi opp' }).click()
  await expect(status(page)).toHaveText('Du tapte. Du ga opp.')
})

test('man kan bla tilbake, men ikke flytte i gamle stillinger', async ({ page }) => {
  lagParti('w', 'e2e4 e7e5')
  await page.goto('/')
  await expect(brikke(page, 'e5')).toHaveCount(1)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(brikke(page, 'e2')).toHaveCount(1)
  await klikkTrekk(page, 'd2', 'd4')
  await expect(brikke(page, 'd2')).toHaveCount(1)
  await page.keyboard.press('End')
  await expect(brikke(page, 'e4')).toHaveCount(1)
})

test('trekket går tilbake med beskjed når det ikke blir lagret', async ({ page }) => {
  lagParti('w', '')
  await page.route('**/trekk', (r) => r.fulfill({ status: 500, json: { feil: 'Disken er full' } }))
  await page.goto('/')
  await klikkTrekk(page, 'e2', 'e4')
  await expect(page.getByRole('alert')).toContainText('Disken er full')
  await expect(brikke(page, 'e2')).toHaveCount(1)
})

test('partiet fortsetter når svaret fra Stockfish alt er lagret', async ({ page }) => {
  const { id } = lagParti('w', 'e2e4')
  await page.route('**/motortrekk', async (r) => {
    medLager((l) => {
      if (l.hent(id)?.trekk.length === 1) spillUt(l, id, 'e7e5')
    })
    await r.continue()
  })
  await page.goto('/')
  await expect(status(page)).toHaveText('Din tur')
  await expect(brikke(page, 'e5')).toHaveAttribute('data-brikke', 'bP')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('et gammelt vindu kan ikke gi opp, men får den nye stillingen', async ({ page }) => {
  const { id } = lagParti('w', 'e2e4 e7e5')
  await page.goto('/')
  await expect(status(page)).toHaveText('Din tur')
  medLager((l) => {
    spillUt(l, id, 'g1f3')
    spillUt(l, id, 'b8c6')
  })
  await page.getByRole('button', { name: 'Gi opp' }).click()
  await page.getByRole('button', { name: 'Ja, gi opp' }).click()
  await expect(page.getByRole('alert')).toContainText('annet vindu')
  await expect(brikke(page, 'c6')).toHaveCount(1)
  await expect(status(page)).toHaveText('Din tur')
})

test('brikken begynner å flytte seg innen grensen i 95 av 100 trekk', async ({ page }) => {
  test.setTimeout(90_000)
  const grense = process.env.CI ? 150 : 50
  await page.route('**/motortrekk', async (r) => {
    const id = Number(/partier\/(\d+)/.exec(r.request().url())?.[1])
    const svar = medLager((l) => {
      const sjakk = spillAv(l.hent(id)?.trekk ?? [])
      const valg = sjakk.moves({ verbose: true }).filter((t) => !t.isPromotion())
      return spillUt(l, id, valg[(sjakk.moveNumber() * 7) % valg.length]?.lan ?? '')
    })
    await r.fulfill({ json: svar })
  })
  await page.addInitScript(() => localStorage.setItem('veiledning', '{"varsel":"av"}'))
  await page.addInitScript(() => {
    const w = window as unknown as { tider: number[]; følg: string | null }
    w.tider = []
    w.følg = null
    addEventListener(
      'pointerdown',
      (e) => {
        const el = w.følg && document.querySelector(`[data-pa="${w.følg}"]`)
        w.følg = null
        if (!el) return
        const før = el.getBoundingClientRect()
        const se = () => {
          const nå = el.getBoundingClientRect()
          if (Math.hypot(nå.x - før.x, nå.y - før.y) > 0.5) w.tider.push(performance.now() - e.timeStamp)
          else requestAnimationFrame(se)
        }
        requestAnimationFrame(se)
      },
      true,
    )
  })
  const alle: number[] = []
  for (let parti = 0; parti < 10; parti++) {
    const { id } = lagParti('w', '')
    await page.goto('/')
    for (let i = 0; i < 10; i++) {
      await expect(status(page)).toHaveText('Din tur')
      const sjakk = spillAv(medLager((l) => l.hent(id))?.trekk ?? [])
      const valg = sjakk.moves({ verbose: true }).filter((t) => !t.isPromotion())
      const t = valg[(i * 11 + parti * 5) % valg.length]
      if (!t) throw new Error('Ingen lovlige trekk')
      const fra = await midt(felt(page, t.from))
      const til = await midt(felt(page, t.to))
      await page.mouse.click(fra.x, fra.y)
      await page.evaluate((f) => {
        ;(window as unknown as { følg: string }).følg = f
      }, t.from)
      await page.mouse.click(til.x, til.y)
      await expect(page.getByRole('list', { name: 'Trekk' }).getByRole('button')).toHaveCount(i * 2 + 2)
    }
    const tider = await page.evaluate(() => (window as unknown as { tider: number[] }).tider)
    expect(tider).toHaveLength(10)
    alle.push(...tider)
  }
  alle.sort((a, b) => a - b)
  const p95 = alle[94] ?? Number.POSITIVE_INFINITY
  console.log(
    `Fra klikk til bevegelse: median ${alle[49]?.toFixed(0)} ms, 95 av 100 under ${p95.toFixed(0)} ms`,
  )
  expect(p95).toBeLessThan(grense)
})
