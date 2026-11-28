import { handleKind } from '#lib/world/entity-types.ts'
import { believedName, UNKNOWN_NPC } from '../knowledge/player-names'
import { and, asc, desc, eq, isNull, ne, sql } from 'drizzle-orm'
import type { HpState } from '#lib/play/hp-state.ts'
import type { RollOutcome, Timeline, TimelineEntry } from '#lib/play/timeline.ts'
import type { Queryable } from '../db/connect'
import type { Stamp } from '../tools/contract'
import { activityLine, campaign, character, event, session } from '../db/schema'
import { openCallView } from './calls'
import { currentMinute } from './scene'

export type { Stamp }

/** One Event to append to the log; the stamp comes from code, never from input. */
export type NewEvent = {
  /** The game tool (or Player action) that logged it. */
  tool: string
  kind: string
  summary: string
  data?: Record<string, unknown> | null
  dmOnly?: boolean
  /** Who can see it; defaults to the Party's Characters now (ADR 0008). */
  audience?: string[]
}

/**
 * The default Audience: the Party now, every Character that has not departed, in the order they
 * joined (ADR 0008). A departed Character who Rejoins never hears what was said meanwhile.
 */
export function partyAudience(db: Queryable): string[] {
  return db
    .select({ id: character.id })
    .from(character)
    .where(ne(character.status, 'departed'))
    .orderBy(sql`rowid`)
    .all()
    .map((c) => c.id)
}

/** The ids of the Characters `browser` holds a Claim on: what it may see (ADR 0008). */
export function claimedBy(db: Queryable, browser: string): string[] {
  return db
    .select({ id: character.id })
    .from(character)
    .where(eq(character.controllingPlayer, browser))
    .all()
    .map((c) => c.id)
}

/**
 * Whether an Audience reaches at least one of a browser's Claimed Characters. An empty Audience
 * was written before the Party had any Character, so it reaches every browser with a Claim; a
 * browser with none sees nothing.
 */
export const reaches = (audience: readonly string[], claimed: ReadonlySet<string>) =>
  claimed.size > 0 && (audience.length === 0 || audience.some((id) => claimed.has(id)))

/**
 * The Campaign's current stamp: the open Session (null offline) and the Campaign clock's minute.
 */
export function currentStamp(db: Queryable): Stamp {
  return { sessionId: currentSession(db)?.id ?? null, minute: currentMinute(db) }
}

/**
 * The current Session: the newest one still open, or undefined offline. An older open one is a
 * Session that stopped without End Session, waiting for its catch-up close.
 */
export function currentSession(db: Queryable) {
  return db
    .select()
    .from(session)
    .where(isNull(session.closedAt))
    .orderBy(desc(session.number))
    .get()
}

/** Whether any non-recap Narration was logged in the Session. */
export function hasNarration(db: Queryable, sessionId: string): boolean {
  return (
    db
      .select({ id: event.id })
      .from(event)
      .where(
        and(
          eq(event.sessionId, sessionId),
          eq(event.kind, 'narration'),
          sql`coalesce(json_extract(${event.data}, '$.recap'), 0) = 0`
        )
      )
      .get() !== undefined
  )
}

/** The id the next Event will get. The log is append-only, so ids are never reused. */
export function nextEventId(db: Queryable): number {
  const last = db.get<{ id: number | null }>(sql`SELECT max(${event.id}) AS id FROM ${event}`)
  return (last?.id ?? 0) + 1
}

/** Appends one Event, stamped with `stamp`; returns its id. */
export function logEvent(
  db: Queryable,
  entry: NewEvent,
  { stamp = currentStamp(db), at, id = nextEventId(db) }: { stamp?: Stamp; at: number; id?: number }
): number {
  db.insert(event)
    .values({
      id,
      sessionId: stamp.sessionId,
      minute: stamp.minute,
      tool: entry.tool,
      kind: entry.kind,
      summary: entry.summary,
      data: entry.data ?? null,
      dmOnly: entry.dmOnly ?? false,
      audience: entry.audience ?? partyAudience(db),
      createdAt: at
    })
    .run()
  return id
}

/** Writes a Player-safe DM activity line after the Event `afterEvent` (the latest one by default). */
export function logActivity(
  db: Queryable,
  text: string,
  { at, afterEvent = nextEventId(db) - 1 }: { at: number; afterEvent?: number }
) {
  db.insert(activityLine)
    .values({
      text,
      afterEvent,
      sessionId: currentStamp(db).sessionId,
      audience: partyAudience(db),
      createdAt: at
    })
    .run()
}

/**
 * Every Character Claim lapses when a Session closes, the Host's and departed Characters'
 * included. Claims on drafts are not Character Claims and survive.
 */
export function lapseClaims(db: Queryable) {
  db.update(character).set({ controllingPlayer: null }).run()
}

/**
 * The Session for a DM attaching through `bridge` (one per Claude Code session). A reconnect of
 * the same bridge keeps its Session, even one End Session closed. A new bridge opens the next
 * Session; an older open one stays open for its catch-up close, unless it has no Narration, in
 * which case it closes now with no summary. Either way its Claims lapse. With no bridge, the
 * current Session is reused.
 */
export function openSession(
  db: Queryable,
  at: number,
  bridge?: string
): { id: string; number: number } {
  const pick = { id: session.id, number: session.number }
  if (bridge !== undefined) {
    const own = db.select(pick).from(session).where(eq(session.bridge, bridge)).get()
    if (own) return own
  } else {
    const current = currentSession(db)
    if (current) return { id: current.id, number: current.number }
  }
  const stale = db.select().from(session).where(isNull(session.closedAt)).all()
  for (const s of stale) {
    if (!hasNarration(db, s.id)) {
      db.update(session).set({ closedAt: at }).where(eq(session.id, s.id)).run()
    }
  }
  // The stopped Sessions are over, even one still waiting for its catch-up close: their Claims
  // lapse now, so the catch-up close leaves the new Session's Claims alone.
  if (stale.length > 0) lapseClaims(db)
  const last = db
    .select({ number: session.number })
    .from(session)
    .orderBy(desc(session.number))
    .get()
  return db
    .insert(session)
    .values({ number: (last?.number ?? 0) + 1, bridge: bridge ?? null, startedAt: at })
    .returning(pick)
    .get()
}

/** When the open turn started waiting on the DM, or null when nothing awaits Narration. */
export function awaitingNarrationSince(db: Queryable): number | null {
  return db.select({ at: campaign.awaitingNarrationSince }).from(campaign).get()?.at ?? null
}

/** Sets (a timestamp) or clears (null) the Campaign's awaiting Narration flag. */
export function setAwaitingNarration(db: Queryable, since: number | null) {
  db.update(campaign).set({ awaitingNarrationSince: since }).run()
}

/** Event kinds the Player's timeline shows. */
const SHOWN = new Set(['declaration', 'narration', 'turn_error', 'roll', 'rolls', 'answer'])

/** The name the Player sees for a roller or target: an NPC's as the Characters know it. */
type Shown = (handle: unknown, name: string) => string

/** One roll in the dice log: a Player's click on a Call, or one of an NPC's rolls. */
function rollEntry(id: string, data: Record<string, unknown>, shown: Shown): TimelineEntry {
  const target = data.target as { handle?: string; name: string; state: HpState } | null | undefined
  const mode = data.mode === 'advantage' || data.mode === 'disadvantage' ? data.mode : 'normal'
  return {
    type: 'roll',
    id,
    character: shown(data.characterHandle, String(data.characterName)),
    what: String(data.what),
    dice: (data.dice as number[]).map(Number),
    modifier: Number(data.modifier),
    total: Number(data.total),
    outcome:
      'outcome' in data
        ? (data.outcome as RollOutcome | null)
        : data.success
          ? 'success'
          : 'failure',
    mode,
    reason: mode === 'normal' ? null : String(data.reason ?? ''),
    target: target ? { name: shown(target.handle, target.name), state: target.state } : null
  }
}

/** One logged Event as timeline entries: none, one, or one per roll of an NPC's `rolls`. */
function entriesFor(e: typeof event.$inferSelect, shown: Shown, browser: string): TimelineEntry[] {
  if (e.kind === 'rolls' && !e.dmOnly) {
    const rolls = (e.data?.rolls ?? []) as Record<string, unknown>[]
    return rolls.map((r, i) => rollEntry(`e${e.id}-${i}`, r, shown))
  }
  const entry = entryFor(e, shown, browser)
  return entry ? [entry] : []
}

type PartyMember = { id: string; name: string; createdAt: number }

/**
 * The names of an Audience narrower than the Party it was written to, for the "🔒 to" tag;
 * undefined otherwise. The Party then is every Character created by `at`, the rule migration 0019
 * uses, so a Character who joins later doesn't narrow older entries.
 */
function tagFor(
  audience: readonly string[],
  at: number,
  party: readonly PartyMember[]
): string[] | undefined {
  if (party.every((c) => c.createdAt > at || audience.includes(c.id))) return undefined
  return party.filter((c) => audience.includes(c.id)).map((c) => c.name)
}

/**
 * One logged Event as a timeline entry, or null for one the timeline does not show. A Declaration
 * or answer says only whether `browser` made it, never which browser did.
 */
function entryFor(
  e: typeof event.$inferSelect,
  shown: Shown,
  browser: string
): TimelineEntry | null {
  if (e.dmOnly || !SHOWN.has(e.kind)) return null
  const data = e.data ?? {}
  const id = `e${e.id}`
  if (e.kind === 'declaration') {
    return {
      type: 'declaration',
      id,
      character: String(data.characterName),
      own: data.player === browser,
      text: String(data.text)
    }
  }
  if (e.kind === 'turn_error') return { type: 'error', id, text: String(data.text) }
  if (e.kind === 'roll') return rollEntry(id, data, shown)
  if (e.kind === 'answer') {
    return {
      type: 'answer',
      id,
      own: data.player === browser,
      question: String(data.question ?? ''),
      text: String(data.text)
    }
  }
  return {
    type: 'narration',
    id,
    text: String(data.text),
    voice: typeof data.voiceName === 'string' ? data.voiceName : null,
    ...(data.recap === true ? { recap: true as const } : {})
  }
}

/**
 * The Player's timeline: Declarations and Narrations from the Event log (never DM-only Events),
 * with each DM activity line after the Event it follows, plus the awaiting Narration flag. Every
 * entry is built here from Player-safe fields; nothing raw passes through.
 */
export function timeline(db: Queryable, browser: string): Timeline {
  const claimed = new Set(claimedBy(db, browser))
  const party = db
    .select({ id: character.id, name: character.name, createdAt: character.createdAt })
    .from(character)
    .orderBy(sql`rowid`)
    .all()
  const lines = db.select().from(activityLine).orderBy(asc(activityLine.id)).all()
  // NPCs by the name the Characters know, never the World's (ADR 0007).
  const shown: Shown = (handle, name) =>
    typeof handle === 'string' && handleKind(handle) === 'npc'
      ? (believedName(db, handle) ?? UNKNOWN_NPC)
      : name
  const entries: TimelineEntry[] = []
  let next = 0
  const flushUntil = (eventId: number) => {
    while (next < lines.length && lines[next].afterEvent < eventId) {
      const line = lines[next++]
      if (!reaches(line.audience, claimed)) continue
      entries.push({ type: 'activity', id: `a${line.id}`, text: line.text })
    }
  }
  for (const e of db.select().from(event).orderBy(asc(event.id)).all()) {
    flushUntil(e.id)
    if (!reaches(e.audience, claimed)) continue
    const tag = tagFor(e.audience, e.createdAt, party)
    for (const entry of entriesFor(e, shown, browser))
      entries.push(tag ? { ...entry, audience: tag } : entry)
  }
  flushUntil(Infinity)
  return {
    entries,
    awaitingSince: awaitingNarrationSince(db),
    call: openCallView(db, browser)
  }
}
