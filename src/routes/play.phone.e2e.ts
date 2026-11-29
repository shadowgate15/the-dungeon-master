import { expect, test, type Page } from '@playwright/test'
import { unique } from '../testing/unique'
import { fighterDraft } from '../lib/server/character/test-characters'
import { startFakeDm, type FakeDm } from '../testing/fake-dm'
import { E2E_HOME } from '../../playwright.config'

/** Creates a Campaign through the New Campaign dialog; returns its id and folder. */
async function createCampaign(page: Page, name: string) {
  await page.goto('/campaigns')
  await page.waitForLoadState('networkidle')
  await page.getByRole('link', { name: 'New Campaign' }).click()
  const dialog = page.getByRole('dialog', { name: 'New Campaign' })
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  const folder = await dialog.getByLabel('Folder').inputValue()
  await dialog.getByRole('button', { name: 'Create Campaign' }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  return { id: page.url().split('/').at(-1)!, folder }
}

/** Saves a finished Fighter into the Party through the Party step's draft API. */
async function addFighter(page: Page, campaign: string, name: string) {
  await page.goto(`/campaigns/${campaign}/party`)
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'New Character' }).click()
  await expect(page).toHaveURL(/\/party\?draft=/)
  const draft = new URL(page.url()).searchParams.get('draft')!
  const res = await page.request.post(`/api/campaigns/${campaign}/drafts/${draft}/save`, {
    data: { draft: fighterDraft(name), step: 'review' }
  })
  expect(res.status()).toBe(201)
}

let dm: FakeDm | undefined
test.afterEach(async () => {
  await dm?.kill()
  dm = undefined
})

test('a Player on a phone reads the Narration in a composer that does not zoom the page', async ({
  page
}) => {
  const { id: campaign, folder } = await createCampaign(page, unique('Phone Test'))
  await addFighter(page, campaign, 'Wren')
  dm = await startFakeDm({ folder, home: E2E_HOME })
  await dm.call('narrate', { text: 'Rain hammers the tavern roof.' })

  await page.goto(`/campaigns/${campaign}/play`)
  await page.waitForLoadState('networkidle')

  await expect(
    page.getByRole('list', { name: 'Timeline' }).getByText('Rain hammers the tavern roof.')
  ).toBeInViewport()

  const composer = page.getByRole('textbox', { name: 'What does Wren do?' })
  const fontSize = await composer.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  expect(fontSize).toBeGreaterThanOrEqual(16)

  const viewport = await page.locator('meta[name="viewport"]').getAttribute('content')
  expect(viewport).not.toMatch(/maximum-scale|user-scalable/)
})

test('on a phone the console shows one pane at a time through the Story, Character and Scene tabs', async ({
  page
}) => {
  const { id: campaign, folder } = await createCampaign(page, unique('Phone Tabs'))
  await addFighter(page, campaign, 'Wren')
  dm = await startFakeDm({ folder, home: E2E_HOME })
  await dm.call('narrate', { text: 'Rain hammers the tavern roof.' })

  await page.goto(`/campaigns/${campaign}/play`)
  await page.waitForLoadState('networkidle')
  const tabs = page.getByRole('tablist', { name: 'Console panes' })
  const story = tabs.getByRole('tab', { name: 'Story' })
  const character = tabs.getByRole('tab', { name: 'Character' })
  const scene = tabs.getByRole('tab', { name: 'Scene' })
  await expect(story).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('region', { name: 'Story' })).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Character sheet' })).toBeHidden()
  await expect(page.getByRole('complementary', { name: 'Scene' })).toBeHidden()
  for (const tab of [story, character, scene]) {
    expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }

  await character.click()
  await expect(page.getByRole('complementary', { name: 'Character sheet' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Wren' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Story' })).toBeHidden()
  await expect(page.getByRole('complementary', { name: 'Scene' })).toBeHidden()

  await scene.click()
  await expect(page.getByRole('complementary', { name: 'Scene' })).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Character sheet' })).toBeHidden()

  await page.reload()
  await page.waitForLoadState('networkidle')
  await expect(story).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('region', { name: 'Story' })).toBeVisible()
})

test('on a phone the Timeline keeps about 40% of the Story pane under a Call and pending Declarations, and the stack below scrolls', async ({
  page
}) => {
  const { id: campaign, folder } = await createCampaign(page, unique('Phone Stack'))
  await addFighter(page, campaign, 'Wren')
  dm = await startFakeDm({ folder, home: E2E_HOME })
  await dm.call('narrate', {
    text: 'The lock is old and rusted.',
    call: {
      kind: 'check',
      character: 'Wren',
      skill: 'sleight-of-hand',
      tier: 'hard',
      reason: 'The lock is old and stiff'
    }
  })

  await page.goto(`/campaigns/${campaign}/play`)
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('region', { name: 'Call' })).toBeVisible()
  const composer = page.getByRole('textbox', { name: 'What does Wren do?' })
  for (let i = 1; i <= 5; i++) {
    await composer.fill(`Wren tries the lock a ${i}th way, slowly and with great care.`)
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.getByText(`a ${i}th way`)).toHaveCount(1)
  }

  const story = page.getByRole('region', { name: 'Story' })
  const pane = (await story.boundingBox())!
  const list = (await page.getByRole('list', { name: 'Timeline' }).boundingBox())!
  expect(list.height).toBeGreaterThanOrEqual(pane.height * 0.38)

  // The Call card and composer share one scroller under the Timeline.
  const stack = page.getByRole('region', { name: 'Call' }).locator('xpath=..')
  await expect(stack).toContainText('a 5th way')
  expect(await stack.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true)
  await page.getByRole('button', { name: 'Done', exact: true }).scrollIntoViewIfNeeded()
  await expect(page.getByRole('button', { name: 'Done', exact: true })).toBeInViewport()
})

/** Narrates enough that the Timeline overflows its pane. */
async function narrateMany(dm: FakeDm, count: number, prefix: string) {
  for (let i = 1; i <= count; i++) {
    await dm.call('narrate', {
      text: `${prefix} ${i}: the rain keeps on, and the tavern fills with travellers and talk.`
    })
  }
}

test('on a phone the Timeline still follows Narration that arrives while another pane is shown', async ({
  page
}) => {
  const { id: campaign, folder } = await createCampaign(page, unique('Phone Follow'))
  await addFighter(page, campaign, 'Wren')
  dm = await startFakeDm({ folder, home: E2E_HOME })
  await narrateMany(dm, 15, 'Before')

  await page.goto(`/campaigns/${campaign}/play`)
  await page.waitForLoadState('networkidle')
  const tabs = page.getByRole('tablist', { name: 'Console panes' })
  const timeline = page.getByRole('list', { name: 'Timeline' })
  await expect(timeline.getByText('Before 15:')).toBeInViewport()

  await tabs.getByRole('tab', { name: 'Character' }).click()
  await dm.call('narrate', { text: 'Away: a stranger walks in from the storm.' })
  await expect(tabs.getByRole('tab', { name: 'Story, new entries' })).toBeVisible()
  await tabs.getByRole('tab', { name: /^Story/ }).click()

  await expect(timeline.getByText('Away: a stranger walks in')).toBeInViewport()
})

test("on a phone the Timeline keeps the reader's place across a pane switch when they have scrolled up", async ({
  page
}) => {
  const { id: campaign, folder } = await createCampaign(page, unique('Phone Place'))
  await addFighter(page, campaign, 'Wren')
  dm = await startFakeDm({ folder, home: E2E_HOME })
  await narrateMany(dm, 20, 'Before')

  await page.goto(`/campaigns/${campaign}/play`)
  await page.waitForLoadState('networkidle')
  const tabs = page.getByRole('tablist', { name: 'Console panes' })
  const timeline = page.getByRole('list', { name: 'Timeline' })
  await expect(timeline.getByText('Before 20:')).toBeInViewport()

  // The reader scrolls up to the middle of the story.
  await timeline.getByText('Before 8:').scrollIntoViewIfNeeded()
  await expect(timeline.getByText('Before 20:')).not.toBeInViewport()
  const place = await timeline.evaluate((el) => el.scrollTop)
  expect(place).toBeGreaterThan(0)

  await tabs.getByRole('tab', { name: 'Character' }).click()
  await dm.call('narrate', { text: 'Away: a stranger walks in from the storm.' })
  await expect(tabs.getByRole('tab', { name: 'Story, new entries' })).toBeVisible()
  await tabs.getByRole('tab', { name: /^Story/ }).click()

  await expect(timeline.getByText('Before 8:')).toBeInViewport()
  expect(Math.abs((await timeline.evaluate((el) => el.scrollTop)) - place)).toBeLessThanOrEqual(4)
})

test('a Player on a phone Claims a Character from a TakeASeat dialog that fits the viewport', async ({
  page
}) => {
  const { id: campaign, folder } = await createCampaign(page, unique('Phone Seat'))
  const names = Array.from({ length: 14 }, (_, i) => `Fighter ${String.fromCharCode(65 + i)}`)
  for (const name of names) await addFighter(page, campaign, name)
  // Every Host Claim lapses, so this browser arrives holding nothing.
  const claims = (await (await page.request.get(`/api/campaigns/${campaign}/claims`)).json()) as {
    id: string
  }[]
  for (const claim of claims) {
    await page.request.delete(`/api/campaigns/${campaign}/claims/${claim.id}`, {
      headers: { 'content-type': 'application/json' }
    })
  }
  dm = await startFakeDm({ folder, home: E2E_HOME })

  await page.goto(`/campaigns/${campaign}/play`)
  await page.waitForLoadState('networkidle')
  const seat = page.getByRole('dialog', { name: 'Take a seat' })
  await expect(seat).toBeVisible()

  // The box is fully inside the viewport, Sit down stays in view, and the rows scroll inside it.
  const box = (await seat.boundingBox())!
  const view = page.viewportSize()!
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height).toBeLessThanOrEqual(view.height)
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(view.width)
  await expect(seat.getByRole('button', { name: 'Sit down' })).toBeInViewport({ ratio: 1 })
  const rows = seat.getByRole('list', { name: 'Party' })
  await expect(rows.getByText('Fighter A', { exact: true })).toBeInViewport()
  await expect(rows.getByText('Fighter N', { exact: true })).not.toBeInViewport()

  // Scrolling the rows moves them, not the page behind the dialog.
  const pageBefore = await page.evaluate(() => window.scrollY)
  await rows.getByText('Fighter N', { exact: true }).scrollIntoViewIfNeeded()
  await expect(rows.getByText('Fighter N', { exact: true })).toBeInViewport()
  expect(await rows.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  expect(await page.evaluate(() => window.scrollY)).toBe(pageBefore)
  await expect(seat.getByRole('button', { name: 'Sit down' })).toBeInViewport({ ratio: 1 })

  dm.script({ on: 'claims' })
  const last = seat.getByRole('button', { name: 'Claim' }).last()
  await last.scrollIntoViewIfNeeded()
  await last.click()
  await seat.getByRole('button', { name: 'Sit down' }).click()
  await expect(seat).toBeHidden()
  await expect(page.getByRole('main', { name: 'Play console' })).not.toHaveAttribute('inert')
})

test('on a phone the header fits one row and the ⋯ menu holds Journal, Your Characters and End Session', async ({
  page
}) => {
  const { id: campaign, folder } = await createCampaign(page, unique('Phone Menu'))
  await addFighter(page, campaign, 'Wren')
  dm = await startFakeDm({ folder, home: E2E_HOME })

  await page.goto(`/campaigns/${campaign}/play`)
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('region', { name: 'Story' })).toBeVisible()

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  )
  expect(overflow).toBeLessThanOrEqual(0)
  await expect(page.getByRole('link', { name: 'Journal and Session history' })).toBeHidden()

  const more = page.getByRole('button', { name: 'More' })
  const menu = page.getByRole('group', { name: 'More actions' })
  expect((await more.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await more.click()
  const items = menu.locator('a, button')
  await expect(items).toHaveCount(3)
  for (const item of await items.all()) {
    expect((await item.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
  await expect(menu.getByRole('link', { name: 'Journal and Session history' })).toBeVisible()
  await expect(menu.getByRole('button', { name: 'Your Characters' })).toBeVisible()
  await expect(menu.getByRole('button', { name: 'End Session' })).toBeEnabled()

  // Escape and a tap outside both close it.
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(more).toBeFocused()
  await more.click()
  await page.getByRole('list', { name: 'Timeline' }).click()
  await expect(menu).toBeHidden()

  await more.click()
  await menu.getByRole('button', { name: 'Your Characters' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()

  // With no DM at the table, End Session waits.
  await dm.kill()
  dm = undefined
  await more.click()
  await expect(menu.getByRole('button', { name: 'End Session' })).toBeDisabled()

  await menu.getByRole('link', { name: 'Journal and Session history' }).click()
  await expect(page).toHaveURL(new RegExp(`/campaigns/${campaign}/journal`))
})

test('on a phone the Story tab shows an unread dot for new entries and a Call waiting marker, and never switches tabs', async ({
  page
}) => {
  const { id: campaign, folder } = await createCampaign(page, unique('Phone Badges'))
  await addFighter(page, campaign, 'Wren')
  dm = await startFakeDm({ folder, home: E2E_HOME })

  await page.goto(`/campaigns/${campaign}/play`)
  await page.waitForLoadState('networkidle')
  const tabs = page.getByRole('tablist', { name: 'Console panes' })
  const storyTab = tabs.getByRole('tab', { name: /^Story/ })
  await expect(storyTab).toHaveAccessibleName('Story')

  // Narration on the Story tab itself marks nothing.
  await dm.call('narrate', { text: 'The fire pops.' })
  await expect(page.getByText('The fire pops.')).toBeVisible()
  await expect(storyTab).toHaveAccessibleName('Story')

  await tabs.getByRole('tab', { name: 'Character' }).click()
  await dm.call('narrate', { text: 'A door creaks open.' })
  await expect(tabs.getByRole('tab', { name: 'Story, new entries' })).toBeVisible()
  await expect(tabs.getByRole('tab', { name: 'Character' })).toHaveAttribute(
    'aria-selected',
    'true'
  )

  await tabs.getByRole('tab', { name: 'Story, new entries' }).click()
  await expect(storyTab).toHaveAccessibleName('Story')

  // An open Call this browser answers stays marked while the Player is elsewhere.
  await tabs.getByRole('tab', { name: 'Scene' }).click()
  await dm.call('narrate', {
    text: 'The lock is old and rusted.',
    call: {
      kind: 'check',
      character: 'Wren',
      skill: 'sleight-of-hand',
      tier: 'hard',
      reason: 'The lock is old and stiff'
    }
  })
  await expect(tabs.getByRole('tab', { name: /Story, Call waiting/ })).toBeVisible()
  await expect(tabs.getByRole('tab', { name: 'Scene' })).toHaveAttribute('aria-selected', 'true')
  await tabs.getByRole('tab', { name: 'Character' }).click()
  await expect(tabs.getByRole('tab', { name: /Story, Call waiting/ })).toBeVisible()

  await tabs.getByRole('tab', { name: /Story, Call waiting/ }).click()
  await expect(page.getByRole('region', { name: 'Call' })).toBeVisible()
  await expect(tabs.getByRole('tab', { name: /^Story/ })).toHaveAccessibleName('Story')
})

test('on a phone, the page clears the notch and the controls used every turn are easy to tap', async ({
  page
}) => {
  const { id: campaign, folder } = await createCampaign(page, unique('Phone Tap'))
  await addFighter(page, campaign, 'Wren')
  dm = await startFakeDm({ folder, home: E2E_HOME })

  await page.goto(`/campaigns/${campaign}/play`)
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('region', { name: 'Story' })).toBeVisible()

  const viewport = await page.locator('meta[name="viewport"]').getAttribute('content')
  expect(viewport).toContain('viewport-fit=cover')

  const height = async (name: string) =>
    (await page.getByRole('button', { name, exact: true }).boundingBox())!.height
  expect(await height('Send')).toBeGreaterThanOrEqual(44)
  expect(await height('Done')).toBeGreaterThanOrEqual(44)

  await dm.call('narrate', {
    text: 'A guard blocks the door.',
    call: { kind: 'question', text: 'What do you do?', choices: ['Fight', 'Talk'] }
  })
  const fight = page.getByRole('button', { name: 'Fight', exact: true })
  await expect(fight).toBeVisible()
  expect((await fight.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await fight.click()

  await dm.call('narrate', {
    text: 'The lock is old and rusted.',
    call: {
      kind: 'check',
      character: 'Wren',
      skill: 'sleight-of-hand',
      tier: 'hard',
      reason: 'The lock is old and stiff'
    }
  })
  const roll = page.getByRole('button', { name: 'Roll Sleight of Hand check for Wren' })
  await expect(roll).toBeVisible()
  expect((await roll.boundingBox())!.height).toBeGreaterThanOrEqual(44)
})
