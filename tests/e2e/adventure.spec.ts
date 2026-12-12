import { test, expect, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const qa = 'docs/qa'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function screenshot(p: Page, name: string) { await mkdir(qa, { recursive: true }); await p.screenshot({ path: qa + '/' + name + '.png' }) }

/** Lets each line finish its reveal (at most 2.4 s), then continues past it. */
async function readDialogue(page: Page, lines: number) {
  const box = page.locator('.story-line')
  const current = async () => (await box.isVisible()) ? await box.locator('p').getAttribute('aria-label') : null
  for (let i = 0; i < lines; i++) {
    await expect(box).toBeVisible({ timeout: 20_000 })
    const text = await current()
    await page.waitForTimeout(2_600)
    await page.keyboard.press('Enter')
    await expect.poll(current, { timeout: 5_000 }).not.toBe(text)
  }
}

/** Holds a key until the walk prompt matches. */
async function walkUntil(page: Page, key: string, prompt: RegExp) {
  await page.keyboard.down(key)
  try { await expect(page.locator('.story-prompt')).toHaveText(prompt, { timeout: 15_000 }) }
  finally { await page.keyboard.up(key) }
}

/** Background tracks currently playing through HTML audio (the menu and story music player). */
const music = (page: Page) => page.evaluate(() => (window as unknown as { playingMusic(): string[] }).playingMusic()
  .map(src => src.slice(src.lastIndexOf('/') + 1)))

test('the prologue walk, its dialogue and the tutorial fight run end to end', async ({ page }) => {
  test.setTimeout(180_000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()) })
  await page.addInitScript(() => {
    const items = new Set<HTMLMediaElement>()
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () { items.add(this); return play.call(this) }
    Object.defineProperty(window, 'playingMusic', {
      value: () => Array.from(items).filter(e => !e.paused && !e.ended && e.src.includes('/bgm/')).map(e => e.src),
    })
  })
  await page.goto('/')
  await page.locator('.mode-card.adventure').click()

  const notice = page.getByRole('dialog', { name: 'Sebelum memulai' })
  await expect(notice).toContainText('Kisah ini fiksi')
  await button(page, 'Saya mengerti').click()
  await expect(notice).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Lima Pilar', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tarung: Tutorial: Admin Judol (terkunci)' })).toBeDisabled()
  await expect(page.getByText('Segera hadir')).toHaveCount(3)
  await screenshot(page, 'adventure-map')

  await page.getByRole('button', { name: 'Lembur: Pasar malam' }).click()
  await expect(page.getByRole('dialog', { name: 'Pasar malam' })).toContainText('Hadiah pertama')
  await button(page, 'Mulai').click()

  // Opening scene: the chapter card, pop-ups and the hero walking in, then KDM's line.
  await expect(page.locator('.story-line')).toContainText('Pasar peuting rame', { timeout: 30_000 })
  await screenshot(page, 'adventure-scene')
  await readDialogue(page, 1)

  await expect(page.locator('.story-prompt')).toBeVisible({ timeout: 10_000 })
  // The market scene and its walk loop the everyday theme instead of the menu music.
  await expect.poll(() => music(page)).toEqual(['daily.mp3'])
  await walkUntil(page, 'KeyD', /Bicara dengan Ibu pedagang/)
  await screenshot(page, 'adventure-lembur')
  await page.keyboard.press('KeyJ')
  await expect(page.locator('.story-line')).toContainText('anak saya')
  await readDialogue(page, 2)
  await page.keyboard.down('KeyD')
  try { await expect(page.getByRole('heading', { name: 'Pasar malam selesai' })).toBeVisible({ timeout: 20_000 }) }
  finally { await page.keyboard.up('KeyD') }
  await expect(page.getByText('+30 Koin Pasundan')).toBeVisible()
  // The chapter continues straight into its next node instead of going back to the map.
  await button(page, 'Lanjut: Tutorial: Admin Judol').click()
  await expect(page.locator('.story-line')).toContainText('Daftar sekarang', { timeout: 30_000 })
  await screenshot(page, 'adventure-dialogue')
  await button(page, 'Lewati ⏭').click()
  await expect(page.getByRole('heading', { name: 'Dasar bertarung' })).toBeVisible({ timeout: 15_000 })
  await expect.poll(() => music(page)).toEqual(['menegangkan.mp3'])
  await button(page, 'Mulai bertarung').click()

  const status = page.getByLabel('Status pertarungan')
  await expect(status).toContainText('Prolog · Tutorial: Admin Judol', { timeout: 30_000 })
  await expect(status).toContainText('Bertarung', { timeout: 15_000 })
  await screenshot(page, 'adventure-fight')
  expect(await music(page)).toEqual([])
  await button(page, 'Ⅱ Jeda').click()
  await button(page, 'Keluar ke menu').click()
  await expect(page.getByText('Kemajuan titik ini tidak disimpan.')).toBeVisible()
  await button(page, 'Ya, keluar').click()
  await expect(page.getByRole('heading', { name: 'Lima Pilar', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Lembur: Pasar malam' })).toContainText('✓')
  await expect.poll(() => music(page)).toEqual(['menu.mp3'])
  expect(errors).toEqual([])
})
