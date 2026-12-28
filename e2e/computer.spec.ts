import { expect, test } from '@playwright/test'

test('a computer shows the app in a phone, and the keyboard can use it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Look around with sample content' }).click()
  await expect(page.getByRole('heading', { name: 'Three things to try' })).toBeVisible()
  expect((await page.locator('.phone').boundingBox())!.width).toBe(402)
  await page.getByRole('button', { name: 'Create', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  for (let i = 0; i < 12; i++) await page.keyboard.press('Tab')
  expect(await page.evaluate(() => !!document.activeElement?.closest('.sheet'))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Create', exact: true })).toBeFocused()
})
