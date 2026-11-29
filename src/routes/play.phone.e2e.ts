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

  // The Timeline keeps at least ~40% of the Story pane.
  const pane = (await page.getByRole('region', { name: 'Story' }).boundingBox())!
  const list = (await page.getByRole('list', { name: 'Timeline' }).boundingBox())!
  expect(list.height).toBeGreaterThanOrEqual(pane.height * 0.38)
})
