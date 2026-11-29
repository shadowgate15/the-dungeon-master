import { and, eq, ne, sql } from 'drizzle-orm'
import type { Queryable } from '../db/connect'
import { call, character, event } from '../db/schema'
import { characterRefs } from '../knowledge/holders'
import { ToolError } from '../tools/contract'

/**
 * The one home of the Audience rule (ADR 0008): who an entry is written to, whether a browser's
 * Claims reach it, the "🔒 to" tag, and the refusal to ask a Character outside it.
 *
 * Writers never compute an Audience. They say what the entry belongs to, and the module works out
 * the Characters.
 */
export type Addressing =
  /** The table: the whole Party now, the default. */
  | { to: 'table' }
  /** A passed note to some Characters (ids), replacing the default outright. */
  | { to: 'note'; characters: readonly string[] }
  /** Part of a Call: it takes the Audience the Call already has. */
  | { to: 'call'; audience: readonly string[] }
  /**
   * Dice tied to a pending Call (by id): unsettled, read by no browser, until the Call is attached,
   * cancelled or dropped and `settleCall` gives them an Audience.
   */
  | { to: 'pending'; call: string }

export const toTable: Addressing = { to: 'table' }

/** Part of `call`, which carries the Audience it was addressed with. */
export const toCall = (call: { audience: readonly string[] }): Addressing => ({
  to: 'call',
  audience: call.audience
})

/** Tied to the pending Call `id`, whose settling decides who reads it. */
export const toPendingCall = (id: string): Addressing => ({ to: 'pending', call: id })

/** The pending Call an entry addressed this way waits on; null when its Audience is settled now. */
export const awaitedCall = (addressing: Addressing): string | null =>
  addressing.to === 'pending' ? addressing.call : null

/**
 * How a tool's Event is addressed when it leaves no `addressing` of its own: dice tied to a Call
 * that is still pending follow that Call; anything else is for the table.
 */
export function followPending(
  db: Queryable,
  logged: { kind: string; data?: Record<string, unknown> }
): Addressing {
  const id = logged.data?.call
  if (logged.kind !== 'rolls' || typeof id !== 'string') return toTable
  const pending = db
    .select({ id: call.id })
    .from(call)
    .where(and(eq(call.id, id), eq(call.state, 'pending')))
    .get()
  return pending ? toPendingCall(id) : toTable
}

/**
 * A passed note to the Characters `handles` names. An empty list or a handle that is not a Party
 * Character is refused.
 */
export function toNote(db: Queryable, handles: readonly string[]): Addressing {
  if (handles.length === 0) {
    throw new ToolError(
      'invalid_input',
      '`to` names nobody, so no Character would read it',
      'Name at least one Party Character, or leave `to` out to narrate to the whole Party'
    )
  }
  const party = characterRefs(db)
  const ids = handles.map((handle) => {
    const found = party.find((c) => c.handle === handle)
    if (!found) {
      throw new ToolError(
        'not_in_party',
        `${handle} is not a Party Character`,
        'Pass Party Character handles (char:<name>) in `to`'
      )
    }
    return found.row.id
  })
  return { to: 'note', characters: [...new Set(ids)] }
}

/** The Characters an entry addressed this way is written to. */
export function audienceFor(db: Queryable, addressing: Addressing): string[] {
  if (addressing.to === 'note') return [...addressing.characters]
  if (addressing.to === 'call') return [...addressing.audience]
  // Unsettled: the placeholder is never read while the entry waits on its Call.
  if (addressing.to === 'pending') return []
  // The Party now: every Character that has not departed, in join order. A departed Character
  // who Rejoins never hears what was said meanwhile.
  return db
    .select({ id: character.id })
    .from(character)
    .where(ne(character.status, 'departed'))
    .orderBy(sql`rowid`)
    .all()
    .map((c) => c.id)
}

/** Refuses a Call that asks a Character its addressing leaves out. */
export function requireAsked(
  db: Queryable,
  addressing: Addressing,
  who: { id: string; name: string }
) {
  if (audienceFor(db, addressing).includes(who.id)) return
  throw new ToolError(
    'not_in_audience',
    `${who.name} is not in this Narration's Audience, so it cannot ask them for a roll`,
    'Add them to `to`, or narrate without `to`, or call on a Character the Narration reaches'
  )
}

/**
 * Settles a pending Call once, as it is attached, cancelled or dropped: the Call and every entry
 * waiting on it take the Audience `addressing` gives, together with `changes` (its new state).
 * Returns false and changes nothing when the Call is not pending, so an Audience is never
 * settled twice.
 */
export function settleCall(
  db: Queryable,
  id: string,
  addressing: Addressing,
  changes: Partial<typeof call.$inferInsert>
): boolean {
  const audience = audienceFor(db, addressing)
  const settled = db
    .update(call)
    .set({ ...changes, audience })
    .where(and(eq(call.id, id), eq(call.state, 'pending')))
    .returning({ id: call.id })
    .get()
  if (!settled) return false
  db.update(event).set({ audience, audienceCall: null }).where(eq(event.audienceCall, id)).run()
  return true
}

/** What one browser may read: its Claims decide, and the Party decides the tag. */
export type AudienceReader = {
  /**
   * Whether an Audience reaches at least one of the browser's Claimed Characters. An empty
   * Audience was written before the Party had any Character, so it reaches every browser with a
   * Claim; a missing (unsettled) Audience reaches nobody, and neither does an entry still awaiting
   * its pending Call (`awaitingCall`). A browser with no Claim sees nothing.
   */
  reaches(audience: readonly string[] | null, awaitingCall?: string | null): boolean
  /**
   * The names of an Audience narrower than the Party it was written to, for the "🔒 to" tag;
   * undefined otherwise. The Party then is every Character created by `at`, so a Character who
   * joins later doesn't narrow older entries.
   */
  tag(audience: readonly string[], at: number): string[] | undefined
}

export function audienceReader(db: Queryable, browser: string): AudienceReader {
  const claimed = new Set(
    db
      .select({ id: character.id })
      .from(character)
      .where(eq(character.controllingPlayer, browser))
      .all()
      .map((c) => c.id)
  )
  const party = db
    .select({ id: character.id, name: character.name, createdAt: character.createdAt })
    .from(character)
    .orderBy(sql`rowid`)
    .all()
  return {
    reaches: (audience, awaitingCall = null) =>
      awaitingCall === null &&
      claimed.size > 0 &&
      audience !== null &&
      (audience.length === 0 || audience.some((id) => claimed.has(id))),
    tag(audience, at) {
      if (party.every((c) => c.createdAt > at || audience.includes(c.id))) return undefined
      return party.filter((c) => audience.includes(c.id)).map((c) => c.name)
    }
  }
}
