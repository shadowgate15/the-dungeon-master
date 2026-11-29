import { SOLO_PLAYER } from '#lib/character/enums.ts'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { tempDir } from '../../../testing/temp-dir'
import { testLibrary } from '../../../testing/library'
import type { CampaignLibrary } from '../campaign/library'
import { addCharacter, fighterDraft } from '../character/test-characters'
import type { Database } from '../db/connect'
import { call, campaign, character, event } from '../db/schema'
import { ToolError } from '../tools/contract'
import {
  audienceFor,
  audienceReader,
  inAudience,
  requireAsked,
  settleCall,
  toCall,
  toNote,
  toPendingCall,
  toTable,
  type Addressing
} from './audience'
import { cancelPendingCall, openCall, unattachedCalls } from './calls'
import { logEvent, timeline } from './log'

let library: CampaignLibrary
let db: Database
let campaignId: string
let wren: string
let ash: string

const GUEST = 'guest-browser'
const STRANGER = 'no-claims-browser'

beforeEach(() => {
  const tmp = tempDir('audience-module')
  library = testLibrary({ home: path.join(tmp, 'home') })
  const folder = path.join(tmp, 'campaigns', 'ember-road')
  campaignId = library.create({ name: 'Ember Road', folder }).id
  wren = addCharacter(library, campaignId, fighterDraft('Wren'))
  ash = addCharacter(library, campaignId, fighterDraft('Ash'))
  db = library.databaseFor(folder)!
  // The Host holds Wren; the guest holds Ash.
  db.update(character).set({ controllingPlayer: GUEST }).where(eq(character.id, ash)).run()
})

afterEach(() => library.close())

const pendingCall = () =>
  db
    .insert(call)
    .values({
      campaignId: db.select({ id: campaign.id }).from(campaign).get()!.id,
      kind: 'roll_sequence',
      state: 'pending',
      createdAt: 1
    })
    .returning({ id: call.id })
    .get().id
/** An open Call addressed to Ash alone. */
const callToAsh = () => {
  const id = pendingCall()
  settleCall(db, id, toNote(db, ['char:ash']), { state: 'open' })
  return id
}

describe('the Audience module', () => {
  describe('addressing', () => {
    it('addresses the table to the Party, in join order', () => {
      expect(audienceFor(db, toTable)).toEqual([wren, ash])
    })

    it('leaves a departed Character out of the table', () => {
      db.update(character).set({ status: 'departed' }).where(eq(character.id, wren)).run()
      expect(audienceFor(db, toTable)).toEqual([ash])
    })

    it('addresses a passed note to only the Characters named', () => {
      expect(audienceFor(db, toNote(db, ['char:ash']))).toEqual([ash])
    })

    it('refuses a passed note to nobody or to a non-Party handle', () => {
      expect(() => toNote(db, [])).toThrow(ToolError)
      expect(() => toNote(db, ['npc:nobody'])).toThrow(
        expect.objectContaining({ code: 'not_in_party' })
      )
    })

    it('addresses part of a Call to the Call’s own Audience', () => {
      expect(audienceFor(db, toCall(callToAsh()))).toEqual([ash])
    })

    it('leaves a pending Call, and anything part of it, unsettled until it settles', () => {
      const id = pendingCall()
      expect(audienceFor(db, toCall(id))).toBeNull()
      expect(audienceFor(db, toPendingCall(id))).toBeNull()
    })
  })

  describe('asking a Character', () => {
    it('refuses one the Audience leaves out, the same for every context', () => {
      const who = { id: wren, name: 'Wren' }
      expect(() => requireAsked(audienceFor(db, toNote(db, ['char:ash'])), who)).toThrow(
        expect.objectContaining({ code: 'not_in_audience' })
      )
      expect(() => requireAsked(audienceFor(db, toCall(callToAsh())), who)).toThrow(
        expect.objectContaining({ code: 'not_in_audience' })
      )
      expect(() => requireAsked(audienceFor(db, toTable), who)).not.toThrow()
    })

    it('counts a Character in an Audience, and nobody in an unsettled one', () => {
      expect(inAudience([ash], ash)).toBe(true)
      expect(inAudience([ash], wren)).toBe(false)
      expect(inAudience(null, ash)).toBe(false)
    })
  })

  describe('reading as a browser', () => {
    it('reaches a browser that Claims a Character in the Audience', () => {
      expect(audienceReader(db, GUEST).reaches([ash])).toBe(true)
      expect(audienceReader(db, SOLO_PLAYER).reaches([ash])).toBe(false)
    })

    it('reaches every browser with a Claim from an empty Audience, and none without', () => {
      expect(audienceReader(db, GUEST).reaches([])).toBe(true)
      expect(audienceReader(db, SOLO_PLAYER).reaches([])).toBe(true)
      expect(audienceReader(db, STRANGER).reaches([])).toBe(false)
      expect(audienceReader(db, STRANGER).reaches([ash])).toBe(false)
    })

    it('reads a missing Audience as reaching nobody', () => {
      expect(audienceReader(db, GUEST).reaches(null)).toBe(false)
      expect(audienceReader(db, STRANGER).reaches(null)).toBe(false)
    })
  })

  describe('the tag', () => {
    it('names the Characters of an Audience narrower than the Party', () => {
      const later = Number.MAX_SAFE_INTEGER
      expect(audienceReader(db, GUEST).tag([ash], later)).toEqual(['Ash'])
      expect(audienceReader(db, GUEST).tag([wren, ash], later)).toBeUndefined()
    })

    it('does not narrow an entry for a Character who joined after it was written', () => {
      const [{ createdAt }] = db.select().from(character).where(eq(character.id, ash)).all()
      // Written just before Ash was created: Wren alone was the Party.
      expect(audienceReader(db, GUEST).tag([wren], createdAt - 1)).toBeUndefined()
      expect(audienceReader(db, GUEST).tag([wren], createdAt)).toEqual(['Wren'])
    })
  })

  describe('unsettled entries', () => {
    const dice = (id: string) =>
      logEvent(
        db,
        { tool: 'attack', kind: 'rolls', summary: 'dice', addressing: toPendingCall(id) },
        { at: 1 }
      )
    const stored = (id: number) =>
      db
        .select({ audience: event.audience, call: event.audienceCall })
        .from(event)
        .where(eq(event.id, id))
        .get()

    it('reaches no browser, however its placeholder reads', () => {
      const id = dice(pendingCall())
      const row = db.select().from(event).where(eq(event.id, id)).get()!
      expect(audienceReader(db, GUEST).reaches(row.audience)).toBe(false)
    })

    it('settles once, to the Audience given, and refuses a second attempt', () => {
      const callId = pendingCall()
      const entry = dice(callId)

      expect(settleCall(db, callId, toNote(db, ['char:ash']), { state: 'open' })).toBe(true)
      expect(stored(entry)).toEqual({ audience: [ash], call: null })

      expect(settleCall(db, callId, toTable, { state: 'cancelled' })).toBe(false)
      expect(stored(entry)).toEqual({ audience: [ash], call: null })
      expect(db.select().from(call).where(eq(call.id, callId)).get()).toMatchObject({
        state: 'open',
        audience: [ash]
      })
    })

    it('takes the Party default as it is at that moment', () => {
      const callId = pendingCall()
      const entry = dice(callId)
      const late = addCharacter(library, campaignId, fighterDraft('Late'))

      settleCall(db, callId, toTable, { state: 'cancelled' })
      expect(stored(entry)!.audience).toEqual([wren, ash, late])
    })

    it('keeps a Call that waits across turns unsettled until it is attached', () => {
      const newCall = (kind: 'check' | 'concentration', state: 'open' | 'pending') =>
        db
          .insert(call)
          .values({
            campaignId: db.select({ id: campaign.id }).from(campaign).get()!.id,
            kind,
            state,
            createdAt: 1
          })
          .returning({ id: call.id })
          .get().id
      const open = newCall('check', 'open')
      const queued = newCall('concentration', 'pending')
      const roll = { characterName: 'Ash', what: 'Constitution save', dice: [12], modifier: 2 }
      logEvent(
        db,
        {
          tool: 'damage',
          kind: 'rolls',
          summary: 'dice',
          data: { rolls: [{ ...roll, total: 14, outcome: 'success' }] },
          addressing: toPendingCall(queued)
        },
        { at: 1 }
      )
      const rolls = (browser: string) =>
        timeline(db, browser).entries.filter((e) => e.type === 'roll')

      // The turn ends while another Call is open: the queued one is not dropped.
      unattachedCalls(db).forEach((id) => cancelPendingCall(db, id, 2))
      expect(rolls(GUEST)).toEqual([])
      expect(rolls(SOLO_PLAYER)).toEqual([])

      // A later turn attaches it once the open Call is answered.
      db.update(call).set({ state: 'answered' }).where(eq(call.id, open)).run()
      openCall(db, queued, { at: 3, openedBy: null, addressing: toNote(db, ['char:ash']) })
      expect(rolls(GUEST)).toHaveLength(1)
      expect(rolls(SOLO_PLAYER)).toEqual([])
    })

    it('keeps an empty Audience distinct: it still reaches every browser with a Claim', () => {
      expect(audienceReader(db, GUEST).reaches([])).toBe(true)
    })
  })
  describe('a Campaign that predates the unsettled Audience migration', () => {
    /** Runs the migration under test, the way a Campaign's database gets it on open. */
    const migrate = () => {
      const file = readFileSync('drizzle/0024_pending_audience.sql', 'utf8')
      for (const statement of file.split('--> statement-breakpoint')) db.run(sql.raw(statement))
    }
    const roll = (what: string) => ({
      characterName: 'Grik',
      what,
      dice: [12],
      modifier: 0,
      total: 12,
      outcome: 'success'
    })
    const rolled = (what: string, addressing: Addressing) =>
      logEvent(
        db,
        { tool: 'attack', kind: 'rolls', summary: what, data: { rolls: [roll(what)] }, addressing },
        { at: 1 }
      )
    const seen = (browser: string) =>
      timeline(db, browser).entries.flatMap((e) => (e.type === 'roll' ? [e.what] : []))

    it('keeps stored Audiences and leaves pending dice unsettled until their Call settles', () => {
      const pending = pendingCall()
      rolled('Whisper', toNote(db, ['char:ash']))
      rolled('Waiting', toPendingCall(pending))
      // Before the migration, a pending Call and its dice held the '[]' placeholder.
      db.run(
        sql`UPDATE ${call} SET ${sql.identifier('audience')} = '[]' WHERE ${call.id} = ${pending}`
      )
      db.run(
        sql`UPDATE ${event} SET ${sql.identifier('audience')} = '[]' WHERE ${event.audienceCall} = ${pending}`
      )

      migrate()

      expect(seen(GUEST)).toEqual(['Whisper'])
      expect(seen(SOLO_PLAYER)).toEqual([])
      expect(audienceFor(db, toCall(pending))).toBeNull()
      cancelPendingCall(db, pending, 2)
      expect(seen(GUEST)).toEqual(['Whisper', 'Waiting'])
      expect(seen(SOLO_PLAYER)).toEqual(['Waiting'])
    })
  })
})
