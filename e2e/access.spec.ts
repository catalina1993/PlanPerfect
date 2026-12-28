import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

/** Every screen, reached by name so that none is forgotten. */
const SCREENS = [
  'home', 'notifications', 'calendar', 'meeting/m1', 'analytics', 'projects', 'all-projects', 'project/mobile', 'project/mobile/files',
  'project/mobile/activity', 'project-settings/mobile', 'new-project//1', 'new-project//2', 'new-project//3', 'new-project//4', 'project-created/mobile',
  'new-task', 'journal//notes', 'journal//diary', 'journal//lists', 'new-note', 'edit-note/doctor', 'note-saved/doctor', 'note/doctor', 'note/books', 'draw', 'map/doctor',
  'list/groceries', 'plan//routine', 'plan//timer', 'plan//reminder', 'new-routine//1', 'new-routine//2', 'new-routine//3', 'routine-saved/workout', 'routine/workout',
  'edit-routine/workout', 'new-reminder', 'reminder/r3', 'reminder-saved/r3', 'timer', 'timer-done//focus:300', 'resources', 'guide/week', 'help', 'contact', 'contact-sent',
  'profile', 'edit-profile', 'settings', 'new-password', 'password-updated//in',
]

test('every screen passes the automatic accessibility checks and fits a small phone', async ({ page }) => {
  test.setTimeout(240_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const problems: string[] = []
  const check = async (name: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    for (const v of violations) problems.push(`${name}: ${v.id} ${v.nodes.slice(0, 3).map((n) => n.html.slice(0, 120)).join(' | ')}`)
    const wide = await page.evaluate(() => {
      const w = document.documentElement.clientWidth
      return [...document.querySelectorAll('#screens *, #overlays *')]
        .filter((e) => !e.closest('.sr') && (e.getBoundingClientRect().right > w + 1 || e.getBoundingClientRect().left < -1))
        .slice(0, 3).map((e) => e.outerHTML.slice(0, 100))
    })
    if (wide.length) problems.push(`${name}: wider than the phone ${wide.join(' | ')}`)
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name.replace(/[/:]/g, '_')}.png` })
  }
  await check('welcome')
  for (const b of ['Create account', 'Log in']) {
    await page.getByRole('button', { name: b }).click()
    await check(b)
    await page.reload()
  }
  await page.getByRole('button', { name: 'Look around with sample content' }).click()
  await page.setViewportSize({ width: 360, height: 740 })
  for (const s of SCREENS) {
    const [name, id, view] = s.split('/')
    await page.evaluate(([n, i, v]) => sessionStorage.setItem('planperfect.nav', JSON.stringify([{ name: 'home', key: 1 }, { name: n, id: i || undefined, view: v || undefined, key: 2 }])), [name, id, view])
    await page.reload()
    await expect(page.locator('.screen')).toBeVisible()
    await expect(page.getByText('This was removed'), s).toHaveCount(0)
    await check(s)
    if (s !== 'plan//timer') continue
    await page.getByRole('button', { name: /^Custom/ }).click()
    await page.locator('#length-Minutes').fill('0')
    await page.getByRole('button', { name: 'Start timer' }).click()
    await page.waitForTimeout(400)
    await check('custom timer')
  }
  expect(problems).toEqual([])
})
