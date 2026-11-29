import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SOLO_PLAYER } from '../lib/character/enums'
import { addCharacter, fighterDraft } from '../lib/server/character/test-characters'
import { tempDir } from '../testing/temp-dir'
import { startFakeDm, type FakeDm } from '../testing/fake-dm'
import { startTestGameServer, type TestGameServer } from '../testing/game-server'

vi.setConfig({ testTimeout: 20_000 })

const HOST = SOLO_PLAYER
const GUEST = 'guest-browser'

let server: TestGameServer
let dm: FakeDm
let campaignId: string
let wren: string
let ash: string

beforeEach(async () => {
  const tmp = tempDir('audience')
  const home = path.join(tmp, 'home')
  server = await startTestGameServer({ home })
  const folder = path.join(tmp, 'ember-road')
  campaignId = server.library.create({ name: 'Ember Road', folder }).id
  wren = addCharacter(server.library, campaignId, fighterDraft('Wren'))
  ash = addCharacter(server.library, campaignId, fighterDraft('Ash'))
  // The Host holds Wren, the guest holds Ash.
  server.play.letGo(campaignId, ash, HOST)
  server.play.claim(campaignId, ash, GUEST)
  dm = await startFakeDm({ folder, home })
  await server.whenListening(folder)
})

afterEach(async () => {
  await dm.kill()
  await server.stop()
})

const timeline = (browser: string) => server.play.timeline(campaignId, browser)
const texts = (browser: string) =>
  timeline(browser).entries.flatMap((e) => ('text' in e ? [e.text] : []))
const check = (character: string) => ({
  kind: 'check',
  character,
  skill: 'perception',
  tier: 'easy',
  reason: 'listening'
})

describe('Audience', () => {
  it('shows a Narration to the whole Party by default, untagged even after a Character joins', async () => {
    await dm.call('narrate', { text: 'Rain falls.' })
    addCharacter(server.library, campaignId, fighterDraft('Late'))
    await dm.call('narrate', { text: 'More rain.' })

    expect(texts(HOST)).toEqual(['Rain falls.', 'More rain.'])
    expect(texts(GUEST)).toEqual(['Rain falls.', 'More rain.'])
    // The first entry is still the whole Party as it was, so no tag narrows it.
    const [first, second] = timeline(GUEST).entries
    expect(first).not.toHaveProperty('audience')
    expect(second).not.toHaveProperty('audience')
  })

  it('narrows a passed note to the Characters named in `to`', async () => {
    const out = await dm.call('narrate', { text: 'Psst.', to: ['char:ash'] })

    expect(out.isError).toBe(false)
    expect(texts(GUEST)).toEqual(['Psst.'])
    expect(texts(HOST)).toEqual([])
  })

  it('refuses an empty `to` and a non-Party Character, writing nothing', async () => {
    expect((await dm.call('narrate', { text: 'x', to: [] })).isError).toBe(true)
    expect((await dm.call('narrate', { text: 'x', to: ['npc:nobody'] })).isError).toBe(true)
    expect(texts(HOST)).toEqual([])
    expect(texts(GUEST)).toEqual([])
  })

  it('gives a Call the Audience of its Narration, and its rolls inherit it', async () => {
    await dm.call('narrate', { text: 'Listen.', to: ['char:ash'], call: check('char:ash') })
    expect(timeline(HOST).call).toBeNull()
    const open = timeline(GUEST).call!
    server.play.roll(campaignId, open.id, open.parts[0].id, GUEST)

    const rolled = (browser: string) => timeline(browser).entries.filter((e) => e.type === 'roll')
    expect(rolled(GUEST).length).toBeGreaterThan(0)
    expect(rolled(HOST)).toEqual([])
  })

  it('refuses a Call that asks a Character its Narration leaves out, writing nothing', async () => {
    const out = await dm.call('narrate', {
      text: 'Listen.',
      to: ['char:ash'],
      call: check('char:wren')
    })

    expect(out.isError).toBe(true)
    expect(timeline(GUEST).call).toBeNull()
    expect(timeline(HOST).call).toBeNull()
    expect(texts(GUEST)).toEqual([])
  })

  it('shows the Session summary to the whole Party', async () => {
    await dm.call('narrate', { text: 'Rain falls.' })
    const out = await dm.call('close_session', { summary: 'It rained.', threads: [] })
    expect(out.isError).toBe(false)
    // Closing the Session lapses every Claim, so both browsers Claim again.
    server.play.claim(campaignId, wren, HOST)
    server.play.claim(campaignId, ash, GUEST)

    expect(server.play.sessionHistory(campaignId, HOST).sessions).toHaveLength(1)
    expect(server.play.sessionHistory(campaignId, GUEST).sessions).toHaveLength(1)
  })
})

describe('NPC dice follow their Call', () => {
  const npcSave = async () => {
    const grik = (
      await dm.call('establish', {
        type: 'npc',
        name: 'Grik',
        fields: { stat_block: 'monster:goblin' }
      })
    ).payload.handle as string
    await dm.call('reveal', { of: grik })
    const forced = await dm.call('force_save', {
      targets: ['char:ash', grik],
      ability: 'dex',
      dc: 13,
      on_fail: { damage: '2d6', type: 'fire' },
      on_success: 'half',
      source: 'Fire trap'
    })
    expect(forced.isError).toBe(false)
    return forced.payload.pending_call as string
  }
  const npcDice = (browser: string) =>
    timeline(browser).entries.filter((e) => e.type === 'roll' && e.what === 'Dexterity save')

  it('keeps them from every browser while the Call is pending', async () => {
    await npcSave()
    expect(npcDice(GUEST)).toEqual([])
    expect(npcDice(HOST)).toEqual([])
  })

  it('shows them only to the attaching Narration’s Audience', async () => {
    const id = await npcSave()
    const out = await dm.call('narrate', { text: 'Flames!', to: ['char:ash'], call: id })
    expect(out.isError).toBe(false)

    expect(npcDice(GUEST).length).toBeGreaterThan(0)
    expect(npcDice(HOST)).toEqual([])
  })

  it('shows them to every browser when the Call is cancelled', async () => {
    const id = await npcSave()
    expect((await dm.call('cancel_call', { id })).isError).toBe(false)

    expect(npcDice(GUEST).length).toBeGreaterThan(0)
    expect(npcDice(HOST).length).toBeGreaterThan(0)
  })

  it('shows them to every browser when the turn drops the Call', async () => {
    await npcSave()
    server.play.stopCheck(campaignId, true)

    expect(npcDice(GUEST).length).toBeGreaterThan(0)
    expect(npcDice(HOST).length).toBeGreaterThan(0)
  })

  it('shows NPC initiative to every browser when the Combat ends before its Call is attached', async () => {
    const started = await dm.call('start_combat', {
      combatants: ['char:wren', 'char:ash', { monster: 'monster:goblin', count: 1 }]
    })
    expect(started.isError, JSON.stringify(started.payload)).toBe(false)
    expect((await dm.call('end_combat', {})).isError).toBe(false)

    const initiative = (browser: string) =>
      timeline(browser).entries.filter((e) => e.type === 'roll' && /initiative/i.test(e.what))
    expect(initiative(GUEST).length).toBeGreaterThan(0)
    expect(initiative(HOST).length).toBeGreaterThan(0)
  })

  it('shows NPC dice that leave no pending Call to every browser', async () => {
    await dm.call('establish', {
      type: 'npc',
      name: 'Grik',
      fields: { stat_block: 'monster:goblin' }
    })
    const out = await dm.call('force_save', {
      targets: ['npc:grik'],
      ability: 'dex',
      dc: 13,
      on_fail: { damage: '2d6', type: 'fire' },
      source: 'Fire trap'
    })
    expect(out.isError, JSON.stringify(out.payload)).toBe(false)
    expect(npcDice(GUEST).length).toBeGreaterThan(0)
    expect(npcDice(HOST).length).toBeGreaterThan(0)
  })

  it('refuses a pending Call asking a Character outside the Narration, settling nothing', async () => {
    const id = await npcSave()
    const out = await dm.call('narrate', { text: 'Flames!', to: ['char:wren'], call: id })
    const inline = await dm.call('narrate', {
      text: 'Flames!',
      to: ['char:wren'],
      call: check('char:ash')
    })
    expect(out.isError).toBe(true)
    expect(out.payload).toMatchObject({ code: 'not_in_audience' })
    // The same error and instruction as asking them inline.
    expect(out.payload).toEqual(inline.payload)
    expect(npcDice(GUEST)).toEqual([])
    expect(npcDice(HOST)).toEqual([])
  })
})
