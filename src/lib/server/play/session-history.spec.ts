import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { sql } from 'drizzle-orm'
import { tempDir } from '../../../testing/temp-dir'
import { testLibrary } from '../../../testing/library'
import type { CampaignLibrary } from '../campaign/library'
import { addCharacter, fighterDraft } from '../character/test-characters'
import type { Database } from '../db/connect'
import { character, session } from '../db/schema'
import { sessionHistory } from './sessions'

const HOST = 'host-browser'
const GUEST = 'guest-browser'
const STRANGER = 'no-claims-browser'

let library: CampaignLibrary
let db: Database
let wren: string
let ash: string

beforeEach(() => {
  const tmp = tempDir('session-history')
  library = testLibrary({ home: path.join(tmp, 'home') })
  const folder = path.join(tmp, 'campaigns', 'ember-road')
  const campaignId = library.create({ name: 'Ember Road', folder }).id
  wren = addCharacter(library, campaignId, fighterDraft('Wren'))
  ash = addCharacter(library, campaignId, fighterDraft('Ash'))
  db = library.databaseFor(folder)!
  db.update(character).set({ controllingPlayer: HOST }).where(eq(character.id, wren)).run()
  db.update(character).set({ controllingPlayer: GUEST }).where(eq(character.id, ash)).run()
})

afterEach(() => library.close())

const closed = (number: number, audience: string[] | null, summary: string | null = 'Rain.') =>
  db
    .insert(session)
    .values({
      number,
      startedAt: 1,
      closedAt: 2,
      summary,
      summaryAudience: audience,
      threads: []
    })
    .run()

const numbers = (browser: string) => sessionHistory(db, browser).sessions.map((s) => s.number)

/** Runs the migration under test, the way a Campaign's database gets it on open. */
const migrate = () => {
  const file = readFileSync('drizzle/0022_summary_audience.sql', 'utf8')
  for (const statement of file.split('--> statement-breakpoint')) db.run(sql.raw(statement))
}

describe('Session history', () => {
  it('shows a summary written to the Party to every browser with a Claim', () => {
    closed(1, [wren, ash])
    expect(numbers(HOST)).toEqual([1])
    expect(numbers(GUEST)).toEqual([1])
  })

  it('shows a summary addressed to one Character only to its holder', () => {
    closed(1, [ash])
    expect(numbers(HOST)).toEqual([])
    expect(numbers(GUEST)).toEqual([1])
  })

  it('shows no summaries to a browser with no Claims', () => {
    closed(1, [wren, ash])
    closed(2, [])
    expect(numbers(STRANGER)).toEqual([])
  })

  it('does not special-case a summary with no Audience: that reaches nobody', () => {
    closed(1, null)
    expect(numbers(HOST)).toEqual([])
    expect(numbers(GUEST)).toEqual([])
  })

  describe('a Campaign that predates the summary Audience migration', () => {
    it('reads the same after it as a summary written before the Party', () => {
      closed(1, null) // closed before summaries carried an Audience
      closed(2, [ash]) // already stored: must not be rewritten
      closed(3, null, null) // no summary, so nothing to show

      migrate()

      expect(numbers(HOST)).toEqual([1])
      expect(numbers(GUEST)).toEqual([2, 1])
      expect(numbers(STRANGER)).toEqual([])
    })

    it('leaves an open Session alone', () => {
      db.insert(session).values({ number: 1, startedAt: 1 }).run()
      migrate()
      // Closed later without an Audience, it reads as it would have without the migration.
      db.update(session).set({ closedAt: 2, summary: 'Rain.' }).run()
      expect(numbers(HOST)).toEqual([])
      expect(numbers(GUEST)).toEqual([])
    })
  })
})
