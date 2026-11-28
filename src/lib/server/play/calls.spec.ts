import { SOLO_PLAYER } from '#lib/character/enums.ts'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { tempDir } from '../../../testing/temp-dir'
import { testLibrary } from '../../../testing/library'
import type { LiveMessage } from '#lib/live/messages.ts'
import { createChannels, type ChannelEvent } from '../bridge/channels'
import type { CampaignLibrary } from '../campaign/library'
import { addCharacter, fighterDraft } from '../character/test-characters'
import { createCampaignDice } from '../dice'
import { gameTools } from '../tools'
import { createToolHost, type ToolHost } from '../tools/host'
import { CallClosedError, CallRefusedError } from './calls'
import { createPlay, type Play } from './play'

let library: CampaignLibrary
let host: ToolHost
let play: Play
let folder: string
let campaignId: string
let home: string
let heard: ChannelEvent[]
let pushed: LiveMessage[]

beforeEach(() => {
  const tmp = tempDir('calls')
  home = path.join(tmp, 'home')
  library = testLibrary({ home })
  folder = path.join(tmp, 'campaigns', 'ember-road')
  campaignId = library.create({ name: 'Ember Road', folder }).id
  const channels = createChannels()
  heard = []
  pushed = []
  // `claims` events are heard separately (play.spec.ts); these specs read the turn's events.
  channels.listen(folder, (e) => e.meta.kind !== 'claims' && heard.push(e))
  const publish = (m: LiveMessage) => pushed.push(m)
  const dice = createCampaignDice(1)
  host = createToolHost({ library, tools: gameTools, publish, dice: (id) => dice.for(id) })
  play = createPlay({ library, channels, publish, dice: (id) => dice.for(id) })
})

afterEach(() => library.close())

const addFighter = (name: string) => addCharacter(library, campaignId, fighterDraft(name))

/** The parsed payload of a tool call. */
function call(name: string, args: unknown = {}) {
  const result = host.call(folder, name, args)
  return { isError: result.isError ?? false, payload: JSON.parse(result.content[0].text) }
}

const lockCheck = {
  kind: 'check',
  character: 'Wren',
  skill: 'sleight-of-hand',
  tier: 'hard',
  reason: 'The lock is old and stiff'
}

/** The open Call as the Player's timeline shows it. */
const openCall = () => play.timeline(campaignId, SOLO_PLAYER).call

describe('a Check Call', () => {
  it('shows the Player the skill and the reason, never the DC', () => {
    addFighter('Wren')

    expect(call('narrate', { text: 'The lock is rusted.', call: lockCheck }).isError).toBe(false)

    const shown = openCall()
    expect(shown).toEqual({
      id: expect.any(String),
      kind: 'check',
      text: null,
      choices: [],
      parts: [
        {
          id: expect.any(String),
          character: 'Wren',
          own: true,
          label: 'Sleight of Hand check',
          reason: 'The lock is old and stiff',
          mode: 'normal',
          hitDice: null,
          offer: null,
          answered: false,
          next: null
        }
      ]
    })
    expect(JSON.stringify(play.timeline(campaignId, SOLO_PLAYER))).not.toMatch(
      /\b20\b|\bdc\b|tier|hard/i
    )
  })
})

describe('rolling a Call', () => {
  it('wakes the DM once, after every Character has rolled', () => {
    addFighter('Wren')
    addFighter('Bram')
    call('narrate', {
      text: 'The guards turn.',
      call: [
        { ...lockCheck },
        { kind: 'check', character: 'Bram', skill: 'perception', tier: 'easy', reason: 'Footsteps' }
      ]
    })
    const [wren, bram] = openCall()!.parts

    play.roll(campaignId, openCall()!.id, wren.id, SOLO_PLAYER)
    expect(heard).toEqual([])
    expect(play.timeline(campaignId, SOLO_PLAYER).awaitingSince).toBeNull()
    expect(openCall()!.parts.map((p) => p.answered)).toEqual([true, false])

    const id = openCall()!.id
    play.roll(campaignId, id, bram.id, SOLO_PLAYER)

    expect(heard).toHaveLength(1)
    expect(heard[0].meta).toEqual({
      kind: 'call_result',
      call_id: id,
      players: 'Host · Player of Wren & Bram'
    })
    const lines = heard[0].content.split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toMatch(
      /^\[Wren · Host · Player of Wren & Bram\] Sleight of Hand check: d20 \d+ [+-] \d+ = \d+ vs DC 20 \(hard\) → (success|failure)$/
    )
    expect(lines[1]).toMatch(
      /^\[Bram · Host · Player of Wren & Bram\] Perception check: .* vs DC 10 \(easy\)/
    )
    expect(play.timeline(campaignId, SOLO_PLAYER).awaitingSince).toEqual(expect.any(Number))
    expect(openCall()).toBeNull()
  })

  it('shows each roll as one timeline line: who, what, dice, total and outcome, never the DC', () => {
    addFighter('Wren')
    call('narrate', { text: 'The lock is rusted.', call: lockCheck })
    const { id, parts } = openCall()!

    play.roll(campaignId, id, parts[0].id, SOLO_PLAYER)

    const roll = play.timeline(campaignId, SOLO_PLAYER).entries.find((e) => e.type === 'roll')
    expect(roll).toEqual({
      type: 'roll',
      id: expect.any(String),
      character: 'Wren',
      what: 'Sleight of Hand check',
      dice: [expect.any(Number)],
      modifier: expect.any(Number),
      total: expect.any(Number),
      outcome: expect.stringMatching(/^(success|failure)$/),
      mode: 'normal',
      reason: null,
      target: null
    })
    expect(JSON.stringify(play.timeline(campaignId, SOLO_PLAYER))).not.toMatch(/\bdc\b|tier|hard/i)
  })

  it('on advantage rolls both d20s and shows them with the reason', () => {
    addFighter('Wren')
    call('narrate', {
      text: 'The guard is distracted.',
      call: { ...lockCheck, adv: 'advantage', reason: 'The guard is distracted' }
    })
    const { id, parts } = openCall()!
    expect(parts[0].mode).toBe('advantage')

    play.roll(campaignId, id, parts[0].id, SOLO_PLAYER)

    const roll = play.timeline(campaignId, SOLO_PLAYER).entries.find((e) => e.type === 'roll')
    expect(roll).toMatchObject({ mode: 'advantage', reason: 'The guard is distracted' })
    expect(roll && 'dice' in roll && roll.dice).toHaveLength(2)
    expect(heard[0].content).toMatch(/d20 \d+\/\d+ \(advantage\) kept \d+/)
  })

  it('refuses a second roll of the same part', () => {
    addFighter('Wren')
    addFighter('Bram')
    call('narrate', { text: 'Both of you.', call: { ...lockCheck, character: ['Wren', 'Bram'] } })
    const { id, parts } = openCall()!

    play.roll(campaignId, id, parts[0].id, SOLO_PLAYER)

    expect(() => play.roll(campaignId, id, parts[0].id, SOLO_PLAYER)).toThrow(CallClosedError)
    expect(heard).toEqual([])
  })

  it('pushes the timeline change to the browser on each roll', () => {
    addFighter('Wren')
    call('narrate', { text: 'The lock is rusted.', call: lockCheck })
    pushed = []
    const { id, parts } = openCall()!

    play.roll(campaignId, id, parts[0].id, SOLO_PLAYER)

    expect(pushed).toEqual([{ type: 'timeline', campaign: campaignId }])
  })
})

describe('a question Call', () => {
  it('offers its choices, and the answer arrives as the call result', () => {
    addFighter('Wren')
    call('narrate', {
      text: 'Two doors stand before you.',
      call: { kind: 'question', text: 'Which door?', choices: ['Left', 'Right'] }
    })
    const open = openCall()!
    expect(open).toMatchObject({
      kind: 'question',
      text: 'Which door?',
      choices: ['Left', 'Right']
    })
    expect(open.parts).toEqual([expect.objectContaining({ own: true, character: null })])

    expect(() => play.answer(campaignId, open.id, open.parts[0].id, 'Up', SOLO_PLAYER)).toThrow(
      CallRefusedError
    )
    play.answer(campaignId, open.id, open.parts[0].id, 'Left', SOLO_PLAYER)

    expect(heard).toEqual([
      {
        content: '[Host · Player of Wren] Left',
        meta: { kind: 'call_result', call_id: open.id, players: 'Host · Player of Wren' }
      }
    ])
    expect(play.timeline(campaignId, SOLO_PLAYER).entries.at(-1)).toEqual({
      type: 'answer',
      id: expect.any(String),
      own: true,
      question: 'Which door?',
      text: 'Left'
    })
    expect(play.timeline(campaignId, SOLO_PLAYER).awaitingSince).toEqual(expect.any(Number))
  })

  it('without choices takes free text', () => {
    addFighter('Wren')
    call('narrate', { text: 'The sphinx waits.', call: { kind: 'question', text: 'Your answer?' } })
    const open = openCall()!

    play.answer(campaignId, open.id, open.parts[0].id, 'A shadow', SOLO_PLAYER)

    expect(heard[0].content).toBe('[Host · Player of Wren] A shadow')
  })
})

describe('an open Call', () => {
  it('is withdrawn by a Floor closed with Declarations', () => {
    const wren = addFighter('Wren')
    call('narrate', { text: 'The lock is rusted.', call: lockCheck })
    const { id, parts } = openCall()!

    library
      .floor(campaignId)
      .send({ character: wren, text: 'I kick the door instead.', player: SOLO_PLAYER })
    play.done(campaignId, SOLO_PLAYER)

    expect(openCall()).toBeNull()
    expect(() => play.roll(campaignId, id, parts[0].id, SOLO_PLAYER)).toThrow(CallClosedError)
    expect(heard.map((e) => e.meta)).toEqual([
      expect.objectContaining({ kind: 'floor', withdrawn_call: id })
    ])
  })

  it('stays open through an empty Floor closing', () => {
    addFighter('Wren')
    call('narrate', { text: 'The lock is rusted.', call: lockCheck })

    play.done(campaignId, SOLO_PLAYER)

    expect(openCall()).not.toBeNull()
  })

  it('survives a reload: a fresh library reads it back', () => {
    addFighter('Wren')
    call('narrate', { text: 'The lock is rusted.', call: lockCheck })
    const before = openCall()
    library.close()

    library = testLibrary({ home })
    expect(library.record(campaignId).timeline('player').call).toEqual(before)
  })

  it('refuses a second Call while one is open', () => {
    addFighter('Wren')
    call('narrate', { text: 'The lock is rusted.', call: lockCheck })

    expect(call('narrate', { text: 'And again.', call: lockCheck })).toEqual({
      isError: true,
      payload: expect.objectContaining({ code: 'call_open' })
    })
  })

  it('refuses a Check naming no Character in the Party', () => {
    addFighter('Wren')

    expect(call('narrate', { text: 'Hm.', call: { ...lockCheck, character: 'Nobody' } })).toEqual({
      isError: true,
      payload: expect.objectContaining({ code: 'unknown_character' })
    })
    expect(openCall()).toBeNull()
  })

  it('accepts a char: handle for the Character', () => {
    addFighter('Wren')

    expect(
      call('narrate', { text: 'Hm.', call: { ...lockCheck, character: 'char:wren' } }).isError
    ).toBe(false)
    expect(openCall()?.parts[0].character).toBe('Wren')
  })

  it('names a saving throw by its ability', () => {
    addFighter('Wren')
    call('narrate', {
      text: 'The floor gives way.',
      call: { kind: 'check', character: 'Wren', save: 'dex', tier: 'medium', reason: 'A trapdoor' }
    })

    expect(openCall()?.parts[0].label).toBe('Dexterity save')
  })
})

const GUEST = 'guest-browser'
const bramCheck = {
  kind: 'check',
  character: 'Bram',
  skill: 'perception',
  tier: 'easy',
  reason: 'Footsteps'
}

/** The id of a Character, from the Party's Claim listing. */
const idOf = (name: string) => play.claims(campaignId, SOLO_PLAYER).find((r) => r.name === name)!.id

describe('an unclaimed Character in a Call', () => {
  it('has its part rolled by code when the Call opens, marked in the one call_result', () => {
    addFighter('Wren')
    addFighter('Bram')
    play.letGo(campaignId, idOf('Bram'), SOLO_PLAYER)

    call('narrate', { text: 'The guards turn.', call: [lockCheck, bramCheck] })

    const { id, parts } = openCall()!
    expect(parts.map((p) => p.answered)).toEqual([false, true])
    expect(heard).toEqual([])

    play.roll(campaignId, id, parts[0].id, SOLO_PLAYER)

    expect(heard).toHaveLength(1)
    expect(heard[0].meta).toEqual({
      kind: 'call_result',
      call_id: id,
      players: 'Host · Player of Wren'
    })
    const lines = heard[0].content.split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toMatch(/^\[Wren · Host · Player of Wren\] /)
    expect(lines[0]).not.toContain('unclaimed')
    expect(lines[1]).toMatch(
      /^\[Bram\] Perception check: .* vs DC 10 \(easy\).* \(unclaimed: rolled by code\)$/
    )
  })

  it('tells the DM at once when every part was rolled by code', () => {
    addFighter('Wren')
    play.letGo(campaignId, idOf('Wren'), SOLO_PLAYER)

    const { isError, payload } = call('narrate', { text: 'The lock is rusted.', call: lockCheck })

    expect(isError).toBe(false)
    expect(payload.call_result).toMatch(
      /^\[Wren\] Sleight of Hand check: .*\(unclaimed: rolled by code\)$/
    )
    expect(openCall()).toBeNull()
    expect(play.timeline(campaignId, SOLO_PLAYER).awaitingSince).toEqual(expect.any(Number))
  })

  it('waits when its Claim lapses mid-Call, unless it is the last part outstanding', () => {
    addFighter('Wren')
    addFighter('Bram')
    call('narrate', { text: 'The guards turn.', call: [lockCheck, bramCheck] })
    const { id, parts } = openCall()!

    play.letGo(campaignId, idOf('Bram'), SOLO_PLAYER)
    expect(openCall()!.parts.map((p) => p.answered)).toEqual([false, false])
    expect(heard).toEqual([])

    play.roll(campaignId, id, parts[0].id, SOLO_PLAYER)

    expect(openCall()).toBeNull()
    expect(heard).toHaveLength(1)
    expect(heard[0].content.split('\n')[1]).toMatch(/\(unclaimed: rolled by code\)$/)
  })

  it('is rolled by code when the last other part is in and its Claim then lapses', () => {
    addFighter('Wren')
    addFighter('Bram')
    call('narrate', { text: 'The guards turn.', call: [lockCheck, bramCheck] })
    const { id, parts } = openCall()!
    play.roll(campaignId, id, parts[0].id, SOLO_PLAYER)

    play.letGo(campaignId, idOf('Bram'), SOLO_PLAYER)

    expect(openCall()).toBeNull()
    expect(heard).toHaveLength(1)
  })

  it('is rolled by code when the Host Releases it as the last part outstanding', () => {
    addFighter('Wren')
    addFighter('Bram')
    play.letGo(campaignId, idOf('Bram'), SOLO_PLAYER)
    play.claim(campaignId, idOf('Bram'), GUEST)
    call('narrate', { text: 'The guards turn.', call: [lockCheck, bramCheck] })
    const { id, parts } = openCall()!
    play.roll(campaignId, id, parts[0].id, SOLO_PLAYER)

    play.release(campaignId, idOf('Bram'), SOLO_PLAYER)

    expect(openCall()).toBeNull()
    expect(heard).toHaveLength(1)
    expect(heard[0].content.split('\n')[1]).toMatch(/\(unclaimed: rolled by code\)$/)
  })

  it('is rolled by code when it departs as the last part outstanding', () => {
    addFighter('Wren')
    addFighter('Bram')
    call('narrate', { text: 'The guards turn.', call: [lockCheck, bramCheck] })
    const { id, parts } = openCall()!
    play.roll(campaignId, id, parts[0].id, SOLO_PLAYER)

    play.depart(campaignId, idOf('Bram'), SOLO_PLAYER)

    expect(openCall()).toBeNull()
    expect(heard).toHaveLength(1)
  })
})

describe('a question Call narrowed with `to`', () => {
  const which = { kind: 'question', text: 'Which door?', choices: ['Left', 'Right'] }

  it('asks only the browsers whose Characters it reaches, and completes on their answers', () => {
    addFighter('Wren')
    addFighter('Bram')
    play.letGo(campaignId, idOf('Bram'), SOLO_PLAYER)
    play.claim(campaignId, idOf('Bram'), GUEST)

    call('narrate', { text: 'Psst, Bram.', to: ['char:bram'], call: which })

    const asked = play.timeline(campaignId, GUEST).call!
    expect(asked.parts.map((p) => p.own)).toEqual([true])
    play.answer(campaignId, asked.id, asked.parts[0].id, 'Left', GUEST)

    expect(heard).toHaveLength(1)
    expect(heard[0].content).toBe('[Player of Bram] Left')
  })

  it('is passed by code when no browser Claims a Character it reaches', () => {
    addFighter('Wren')
    addFighter('Bram')
    play.letGo(campaignId, idOf('Bram'), SOLO_PLAYER)

    const { payload } = call('narrate', { text: 'Psst, Bram.', to: ['char:bram'], call: which })

    expect(payload.call_result).toBe('[no one to answer] passed')
    expect(play.timeline(campaignId, SOLO_PLAYER).awaitingSince).toEqual(expect.any(Number))
  })
})

describe('a Call across browsers', () => {
  it('lets a browser roll only the parts of the Characters it holds', () => {
    addFighter('Wren')
    addFighter('Bram')
    play.letGo(campaignId, idOf('Bram'), SOLO_PLAYER)
    play.claim(campaignId, idOf('Bram'), GUEST)
    call('narrate', { text: 'The guards turn.', call: [lockCheck, bramCheck] })
    const { id, parts } = openCall()!

    expect(() => play.roll(campaignId, id, parts[1].id, SOLO_PLAYER)).toThrow(CallRefusedError)
    expect(() => play.roll(campaignId, id, parts[0].id, GUEST)).toThrow(CallRefusedError)

    play.roll(campaignId, id, parts[0].id, SOLO_PLAYER)
    expect(heard).toEqual([])
    play.roll(campaignId, id, parts[1].id, GUEST)

    expect(heard).toHaveLength(1)
    expect(heard[0].meta?.players).toBe('Host · Player of Wren,Player of Bram')
    expect(heard[0].content).not.toContain('unclaimed')
  })

  it("hands a part to the Character's new Claimant", () => {
    addFighter('Wren')
    addFighter('Bram')
    call('narrate', { text: 'Footsteps.', call: [lockCheck, bramCheck] })
    const { id, parts } = openCall()!
    play.letGo(campaignId, idOf('Bram'), SOLO_PLAYER)
    play.claim(campaignId, idOf('Bram'), GUEST)

    expect(() => play.roll(campaignId, id, parts[1].id, SOLO_PLAYER)).toThrow(CallRefusedError)
    play.roll(campaignId, id, parts[1].id, GUEST)
    play.roll(campaignId, id, parts[0].id, SOLO_PLAYER)

    expect(heard).toHaveLength(1)
    expect(heard[0].content).not.toContain('unclaimed')
    // The result names the browser that rolled, not the one holding Bram when the Call opened.
    expect(heard[0].meta?.players).toBe('Host · Player of Wren,Player of Bram')
  })
})
