import { expect, test } from '@playwright/test'

// The other specs block service workers so every run starts from the network; this one needs it.
test.use({ serviceWorkers: 'allow' })

test('the installed service worker reopens the menu and the arena without a network', async ({ page, context }) => {
  test.setTimeout(120000)
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Mulai bertarung' })).toBeVisible()
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  // Load once while controlled, so the first-use assets of a Training match are cached too.
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await page.getByRole('button', { name: /Training/ }).click()
  await page.getByRole('button', { name: 'Lanjut' }).click()
  await page.getByRole('button', { name: 'Masuk arena' }).click()
  await page.getByRole('button', { name: 'Mulai sekarang' }).click()
  await expect(page.getByLabel('Status pertarungan')).toBeVisible({ timeout: 30000 })

  await context.setOffline(true)
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Mulai bertarung' })).toBeVisible()
  await page.getByRole('button', { name: /Training/ }).click()
  await page.getByRole('button', { name: 'Lanjut' }).click()
  await page.getByRole('button', { name: 'Masuk arena' }).click()
  await page.getByRole('button', { name: 'Mulai sekarang' }).click()
  await expect(page.getByLabel('Status pertarungan')).toBeVisible({ timeout: 30000 })
  await context.setOffline(false)
})
