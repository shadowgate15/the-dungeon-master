import { sql } from 'drizzle-orm'
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text
} from 'drizzle-orm/sqlite-core'
import {
  GENRE_FLAVORS,
  LENGTHS,
  MAGIC_LEVELS,
  SCALES,
  TECH_LEVELS,
  TONES
} from '../../campaign/enums'
import { ABILITY_KEYS } from '../../rules/registry'
import {
  ABILITY_METHODS,
  ALIGNMENTS,
  CHARACTER_STATUSES,
  PICK_SOURCES
} from '../../character/enums'
import type { StepId } from '../../character/steps'
import {
  background,
  classTable,
  equipment,
  race,
  skill,
  spell,
  subclass,
  subrace
} from './rules-schema'

// NULL in an enum column means "unspecified". No user or auth columns yet.
const oneOf = (column: string, values: readonly string[]) =>
  sql.raw(`${column} IS NULL OR ${column} IN (${values.map((v) => `'${v}'`).join(', ')})`)

/**
 * The Campaign this database belongs to: one row, in the `.dm/campaign.db` of its Campaign
 * folder. It holds the Campaign Seed. Only the name is required to exist; the Seed is complete
 * once premise, tone and length are set too (see `#lib/campaign/seed.ts`).
 */
export const campaign = sqliteTable(
  'campaign',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text('name').notNull(),
    premise: text('premise'),
    tone: text('tone', { enum: TONES }),
    length: text('length', { enum: LENGTHS }),
    worldName: text('world_name'),
    genreFlavor: text('genre_flavor', { enum: GENRE_FLAVORS }),
    scale: text('scale', { enum: SCALES }),
    magicLevel: text('magic_level', { enum: MAGIC_LEVELS }),
    techLevel: text('tech_level', { enum: TECH_LEVELS }),
    /** The Seed's Entity version: every write to the Seed passes it and bumps it. */
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    archivedAt: integer('archived_at'),
    /** When the open turn started waiting on the DM (a closed Floor); null when nothing awaits Narration. */
    awaitingNarrationSince: integer('awaiting_narration_since'),
    /** The Seed fields the DM set last ("✎ DM" on the card); a Player edit of a field drops it. */
    dmSeedFields: text('dm_seed_fields', { mode: 'json' }).$type<string[]>().notNull().default([]),
    /** When the Player pressed Begin (#335); null while the Campaign is still being created. */
    begunAt: integer('begun_at'),
    /** The last Event the DM has heard about: change notices cover the Player's edits after it. */
    noticedThrough: integer('noticed_through').notNull().default(0),
    /** The last offline edit a Session's opening has told the DM about ("changed since last Session"). */
    offlineNoticedThrough: integer('offline_noticed_through').notNull().default(0),
    /** The Campaign clock: in-fiction minutes since the Campaign started. Never moves backwards. */
    clockMinute: integer('clock_minute').notNull().default(0),
    /** The Scene: the handle of the Place the spotlight is on, or null before it is first set. */
    scene: text('scene')
  },
  () => [
    check('campaign_tone_check', oneOf('tone', TONES)),
    check('campaign_length_check', oneOf('length', LENGTHS)),
    check('campaign_genre_flavor_check', oneOf('genre_flavor', GENRE_FLAVORS)),
    check('campaign_scale_check', oneOf('scale', SCALES)),
    check('campaign_magic_level_check', oneOf('magic_level', MAGIC_LEVELS)),
    check('campaign_tech_level_check', oneOf('tech_level', TECH_LEVELS))
  ]
)

/**
 * The Event log: append-only, one event per mutating game-tool call, written in the call's
 * transaction. The Session and in-fiction minute are stamped by code, never taken from input.
 * Corrections are new events.
 */
export const event = sqliteTable('event', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  /** The Session the event belongs to; null for offline edits (no Session yet). */
  sessionId: text('session_id'),
  /** In-fiction minutes since the Campaign started. */
  minute: integer('minute').notNull(),
  /** The game tool that logged it. */
  tool: text('tool').notNull(),
  kind: text('kind').notNull(),
  summary: text('summary').notNull(),
  data: text('data', { mode: 'json' }).$type<Record<string, unknown>>(),
  /** DM-only events (Arc and Beat changes) never reach the Player. */
  dmOnly: integer('dm_only', { mode: 'boolean' }).notNull().default(false),
  /**
   * The Characters who can see it: a list of Character ids set once, when settled, and never
   * recomputed (ADR 0008). Most entries settle as they are written, the default being the Party's
   * Characters then. Null while unsettled: dice tied to a pending Call reach no one until the
   * Call is attached (its Narration's Audience) or cancelled or dropped (the Party at that moment).
   * An empty list is distinct: written before the Party had any Character.
   */
  audience: text('audience', { mode: 'json' }).$type<string[]>(),
  /**
   * The pending Call this entry's Audience waits on: while set, the Audience is null and no
   * browser reads the entry. Settling the Call writes the Audience and clears this (ADR 0008).
   */
  audienceCall: text('audience_call'),
  createdAt: integer('created_at').notNull()
})

const ref = (name: string, target: () => AnySQLiteColumn) =>
  integer(name).notNull().references(target, { onDelete: 'restrict' })
const optionalRef = (name: string, target: () => AnySQLiteColumn) =>
  integer(name).references(target, { onDelete: 'restrict' })
const between = (column: string, min: number, max: number) =>
  sql.raw(`${column} BETWEEN ${min} AND ${max}`)

const campaignOwner = () =>
  text('campaign_id')
    .notNull()
    .references(() => campaign.id, { onDelete: 'cascade' })

/** Coin by denomination. */
export type Coin = { cp: number; sp: number; ep: number; gp: number; pp: number }

/** A Character's Death save tallies; reset when it regains HP or becomes stable. */
export type DeathSaves = { successes: number; failures: number; stable?: boolean }

/**
 * A Player's hero in one Campaign: the Player's choices plus play state. Everything computed from
 * the choices (max HP, AC, modifiers, slots) is derived and never stored. Rules references are
 * integer FKs (RESTRICT). Nothing references a Character except its own child rows, which cascade
 * on delete.
 */
export const character = sqliteTable(
  'character',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    campaignId: campaignOwner(),
    /** The browser that Claims this Character; null while it is unclaimed. */
    controllingPlayer: text('controlling_player'),
    status: text('status', { enum: CHARACTER_STATUSES }).notNull().default('alive'),
    /** The Character's Entity version: bumped by every edit, named in change notices. */
    version: integer('version').notNull().default(1),
    name: text('name').notNull(),
    alignment: text('alignment', { enum: ALIGNMENTS }),
    appearance: text('appearance'),
    personality: text('personality'),
    ideal: text('ideal'),
    bond: text('bond'),
    flaw: text('flaw'),
    backstory: text('backstory'),
    /** The Player's own notes on the Character; editable any time, with or without the DM. */
    notes: text('notes'),
    level: integer('level').notNull().default(1),
    raceId: ref('race_id', () => race.id),
    subraceId: optionalRef('subrace_id', () => subrace.id),
    classId: ref('class_id', () => classTable.id),
    subclassId: optionalRef('subclass_id', () => subclass.id),
    backgroundId: ref('background_id', () => background.id),
    customBackgroundName: text('custom_background_name'),
    customBackgroundFeature: text('custom_background_feature'),
    abilityMethod: text('ability_method', { enum: ABILITY_METHODS }).notNull(),
    /** Assigned base scores, before racial bonuses. */
    str: integer('str').notNull(),
    dex: integer('dex').notNull(),
    con: integer('con').notNull(),
    int: integer('int').notNull(),
    wis: integer('wis').notNull(),
    cha: integer('cha').notNull(),
    /** Raw dice of the six 4d6 rolls; only when abilityMethod is roll. */
    abilityRolls: text('ability_rolls', { mode: 'json' }).$type<number[][]>(),
    // Play state: current values only; history is the Event log.
    currentHp: integer('current_hp').notNull(),
    tempHp: integer('temp_hp').notNull().default(0),
    /** Spent spell slots by slot level 1 to 9. */
    spentSlots: text('spent_slots', { mode: 'json' })
      .$type<number[]>()
      .notNull()
      .$defaultFn(() => [0, 0, 0, 0, 0, 0, 0, 0, 0]),
    hitDiceSpent: integer('hit_dice_spent').notNull().default(0),
    /** Milestone levels the DM awarded (`award_level`) that the Player hasn't taken yet. */
    levelsAwarded: integer('levels_awarded').notNull().default(0),
    /** Spent uses by feature slug. */
    featureUses: text('feature_uses', { mode: 'json' })
      .$type<Record<string, number>>()
      .notNull()
      .$defaultFn(() => ({})),
    /** Condition slugs. */
    conditions: text('conditions', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .$defaultFn(() => []),
    coin: text('coin', { mode: 'json' })
      .$type<Coin>()
      .notNull()
      .$defaultFn(() => ({ cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 })),
    /** The spell slug being concentrated on. */
    concentration: text('concentration'),
    /** Death save tallies at 0 HP; `stable` after three successes (absent on older rows). */
    deathSaves: text('death_saves', { mode: 'json' })
      .$type<DeathSaves>()
      .notNull()
      .$defaultFn(() => ({ successes: 0, failures: 0 })),
    /** Where the Character is; presence in a Scene is computed from it. */
    whereabouts: text('whereabouts'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull()
  },
  () => [
    check('character_level_check', between('level', 1, 20)),
    check('character_status_check', oneOf('status', CHARACTER_STATUSES)),
    check('character_temp_hp_check', sql.raw('temp_hp >= 0')),
    check('character_hit_dice_spent_check', sql.raw('hit_dice_spent >= 0')),
    check('character_alignment_check', oneOf('alignment', ALIGNMENTS)),
    check('character_ability_method_check', oneOf('ability_method', ABILITY_METHODS)),
    ...ABILITY_KEYS.map((a) => check(`character_${a}_check`, between(`"${a}"`, 1, 30)))
  ]
)

const owner = () =>
  text('character_id')
    .notNull()
    .references(() => character.id, { onDelete: 'cascade' })

/** Skills the player picked. Fixed proficiencies are derived. */
export const characterSkill = sqliteTable(
  'character_skill',
  {
    characterId: owner(),
    skillId: ref('skill_id', () => skill.id),
    source: text('source', { enum: PICK_SOURCES }).notNull()
  },
  (t) => [
    primaryKey({ columns: [t.characterId, t.skillId] }),
    check('character_skill_source_check', oneOf('source', PICK_SOURCES))
  ]
)

/** Cantrips and level 1 spells picked at creation. Granted spells are derived. */
export const characterSpell = sqliteTable(
  'character_spell',
  {
    characterId: owner(),
    spellId: ref('spell_id', () => spell.id),
    source: text('source', { enum: PICK_SOURCES }).notNull()
  },
  (t) => [
    primaryKey({ columns: [t.characterId, t.spellId] }),
    check('character_spell_source_check', oneOf('source', PICK_SOURCES))
  ]
)

/** Resolved items of a class's starting-equipment choice groups; `choiceKey` is the group key. */
export const characterEquipment = sqliteTable(
  'character_equipment',
  {
    characterId: owner(),
    choiceKey: text('choice_key').notNull(),
    itemId: ref('item_id', () => equipment.id),
    quantity: integer('quantity').notNull().default(1)
  },
  (t) => [
    primaryKey({ columns: [t.characterId, t.choiceKey, t.itemId] }),
    check('character_equipment_quantity_check', sql.raw('quantity >= 1'))
  ]
)

/**
 * One row per Feature choice pick. `choiceKey` is the Rules Data choice group key
 * (`${ownerType}/${ownerSlug}/${group key}`) and `optionSlug` the picked option. Both are slugs,
 * so they survive reseeds; the service validates them against Rules Data.
 */
export const characterChoice = sqliteTable(
  'character_choice',
  {
    characterId: owner(),
    choiceKey: text('choice_key').notNull(),
    optionSlug: text('option_slug').notNull()
  },
  (t) => [
    primaryKey({ columns: [t.characterId, t.choiceKey, t.optionSlug] }),
    index('character_choice_character_idx').on(t.characterId)
  ]
)

/** What the Character carries: item and count. Starts as the starting equipment on save. */
export const characterItem = sqliteTable(
  'character_item',
  {
    characterId: owner(),
    itemId: ref('item_id', () => equipment.id),
    quantity: integer('quantity').notNull(),
    /** Worn or wielded: equipped armor and a shield set the Character's AC. */
    equipped: integer('equipped', { mode: 'boolean' }).notNull().default(false)
  },
  (t) => [
    primaryKey({ columns: [t.characterId, t.itemId] }),
    check('character_item_quantity_check', sql.raw('quantity >= 1'))
  ]
)

/**
 * A Character draft: the unsaved state of a new Character while the wizard is open, stored with
 * the Campaign so a reload loses nothing. `data` is the wizard's draft as is; it joins the Party
 * only when saved, which turns it into a `character` row and removes the draft.
 */
export const characterDraft = sqliteTable('character_draft', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  campaignId: campaignOwner(),
  controllingPlayer: text('controlling_player'),
  data: text('data', { mode: 'json' }).$type<unknown>().notNull(),
  /** The wizard step the draft was last on. */
  step: text('step').$type<StepId>().notNull(),
  /** The draft's Entity version: bumped by every write that changes it, from the wizard or the DM. */
  version: integer('version').notNull().default(1),
  /** The draft fields the DM set last ("✎ DM" in the wizard); a Player edit of a field drops it. */
  dmFields: text('dm_fields', { mode: 'json' }).$type<string[]>().notNull().default([]),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
})

/**
 * The creation conversation in the DM pane: the Player's messages, the DM's replies and muted lines
 * for the DM's field writes. Out of fiction, so it is never part of the Event log.
 */
export const conversationMessage = sqliteTable('conversation_message', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  author: text('author', { enum: ['player', 'dm', 'dm_write'] }).notNull(),
  /** The Player who wrote it; null for the DM's lines. */
  player: text('player'),
  text: text('text').notNull(),
  createdAt: integer('created_at').notNull()
})

/**
 * A Floor: the DM waiting on the Players' Declarations. At most one is open per Campaign; until it
 * closes its Declarations can be added, edited or withdrawn and the DM hears none of them.
 */
export const floor = sqliteTable('floor', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  campaignId: campaignOwner(),
  state: text('state', { enum: ['open', 'closed'] })
    .notNull()
    .default('open'),
  /** The Players who have pressed Done on it; it closes once every Player at the table has. */
  done: text('done', { mode: 'json' }).$type<string[]>().notNull().default([]),
  createdAt: integer('created_at').notNull(),
  closedAt: integer('closed_at')
})

/**
 * A Declaration on a Floor: what a Player says one Character does. It names exactly one Character
 * and the Player who declared it. Withdrawing one deletes it; the DM never heard it.
 */
export const declaration = sqliteTable(
  'declaration',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    floorId: text('floor_id')
      .notNull()
      .references(() => floor.id, { onDelete: 'cascade' }),
    characterId: text('character_id')
      .notNull()
      .references(() => character.id, { onDelete: 'cascade' }),
    player: text('player').notNull(),
    text: text('text').notNull(),
    /** Send order on its Floor. */
    position: integer('position').notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull()
  },
  (t) => [index('declaration_floor_idx').on(t.floorId)]
)

/**
 * A Session: one stretch of play, begun when a DM attaches. At most one is open. Summary and threads are
 * written when it closes.
 */
export const session = sqliteTable('session', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  number: integer('number').notNull().unique(),
  /** The bridge (one per Claude Code session) whose attach opened it; a reconnect reuses it. */
  bridge: text('bridge'),
  startedAt: integer('started_at').notNull(),
  closedAt: integer('closed_at'),
  summary: text('summary'),
  /** Who can read the summary (ADR 0008); null until it is written. */
  summaryAudience: text('summary_audience', { mode: 'json' }).$type<string[]>(),
  threads: text('threads', { mode: 'json' }).$type<string[]>()
})

/**
 * A Player-safe `⚙ DM …` line in the timeline: what the DM did with one tool call, written by the
 * server from the call (never the raw result). It sits after the Event `afterEvent` in the timeline.
 */
export const activityLine = sqliteTable('activity_line', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sessionId: text('session_id'),
  afterEvent: integer('after_event').notNull(),
  text: text('text').notNull(),
  /**
   * The Characters who can see it: a list of Character ids written once and never recomputed
   * (ADR 0008). The default is the Party's Characters when it was written.
   */
  audience: text('audience', { mode: 'json' })
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'`),
  createdAt: integer('created_at').notNull()
})

/**
 * What a Call asks for: a Check, a question, an action's roll sequences, Combat initiative (one
 * roll per Character, recorded in the Combat's order), a short rest's Hit Dice, a downed Character's Death
 * save, a concentrating Character's Constitution save to keep their spell, or a reaction a
 * Character can take or pass.
 */
export const CALL_KINDS = [
  'check',
  'question',
  'roll_sequence',
  'initiative',
  'hit_dice',
  'death_save',
  'concentration',
  'reaction'
] as const

/**
 * A Call: the DM's open request to the Players, a Check to roll or a question to answer. At most
 * one is open per Campaign; it is kept with the Scene until every part is answered or a closed
 * Floor with Declarations withdraws it. `pending` (an action tool's Call not yet attached by
 * `narrate`) and `cancelled` are for the action tools.
 */
export const call = sqliteTable('call', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  campaignId: campaignOwner(),
  /** `roll_sequence`: an action tool's Call, each part a chain of rolls code resolves click by click. */
  kind: text('kind', { enum: CALL_KINDS }).notNull(),
  state: text('state', { enum: ['pending', 'open', 'answered', 'withdrawn', 'cancelled'] })
    .notNull()
    .default('open'),
  /** A question's text; null for a Check. */
  text: text('text'),
  /** A question's choices; empty for free text (and for a Check). */
  choices: text('choices', { mode: 'json' }).$type<string[]>().notNull().default([]),
  /** The Event (a Narration) that opened it. */
  openedBy: integer('opened_by'),
  /**
   * The Characters who can see it: a list of Character ids set once, when settled, and never
   * recomputed (ADR 0008). An inline Call settles as it opens, to its Narration's Audience. Null
   * while `state = 'pending'`: attaching settles it to the Narration's Audience, cancelling or
   * dropping it to the Party at that moment.
   */
  audience: text('audience', { mode: 'json' }).$type<string[]>(),
  createdAt: integer('created_at').notNull(),
  closedAt: integer('closed_at')
})

/** One roll of a Check, after the dice: both d20s on advantage, the one kept and the total. */
export type CheckResult = {
  dice: number[]
  kept: number
  modifier: number
  total: number
  success: boolean
}

/** One step of a roll sequence, with the hidden numbers it is rolled against. */
export type SequenceStep =
  /** A d20 attack roll against the target's AC: a miss ends the sequence, a 20 is a critical hit. */
  | { kind: 'to_hit'; bonus: number; ac: number }
  /** A damage roll applied to the target; dice doubled after a critical hit. */
  | { kind: 'damage'; dice: string; damageType: string }
  /**
   * A saving throw against a DC. On a failure the effect applies in full (damage already rolled by
   * code, a condition); on a success, half the damage or nothing.
   */
  | {
      kind: 'save'
      ability: string
      bonus: number
      dc: number
      damage: number | null
      damageType: string | null
      condition: string | null
      onSuccess: 'half' | 'none'
    }

/** One rolled step of a sequence: the dice, the total and what came of it. */
export type SequenceRoll = {
  dice: number[]
  kept: number | null
  modifier: number
  total: number
  /** `hit`, `miss`, `critical hit`, `success` or `failure`; null for damage. */
  outcome: string | null
  /** For damage, and a save's effect: what the target took and where it was left. */
  applied: { dealt: number; damageType: string | null; condition: string | null } | null
  /** The target's HP after the step, for the DM: `{hp, max}`. */
  after: { hp: number; max: number } | null
  /** The DM's notes on what the damage did: falling Unconscious, death, a concentration save. */
  notes?: string[]
  /** Pending concentration save Calls the damage made. */
  calls?: string[]
}

/** A short rest's Hit Dice for one Character: the die, how many are left, and what was spent. */
export type HitDiceSpend = {
  die: number
  available: number
  conModifier: number
  /** Once answered: each die's face, the HP regained and where HP ended. */
  rolls: number[] | null
  healed: number | null
  after: { hp: number; max: number } | null
}

/**
 * A roll sequence: what is rolled (the label the Player reads), by whom against whom, the steps
 * in order and the rolls so far. Finished when every step is rolled or a miss ends it early.
 */
export type Sequence = {
  label: string
  /** The thing rolled, as the Player reads it per step: `Crossbow, light` → "… attack", "… damage". */
  source: string
  target: { handle: string; name: string }
  steps: SequenceStep[]
  rolls: SequenceRoll[]
  done: boolean
}

/**
 * One part of a Call, addressed to one Player: a Check for one Character (its skill or save, the
 * hidden DC from the tier), or a question's answer. It holds the result once answered.
 */
export const callPart = sqliteTable(
  'call_part',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    callId: text('call_id')
      .notNull()
      .references(() => call.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    /** The Character rolling; null for a question, which goes to the Player. */
    characterId: text('character_id').references(() => character.id, { onDelete: 'cascade' }),
    /** The Controlling Player the part is addressed to. */
    player: text('player').notNull(),
    /** Skill slug, for a skill Check. */
    skill: text('skill'),
    /** Ability key, for a saving throw. */
    save: text('save', { enum: ABILITY_KEYS }),
    tier: text('tier'),
    /** The DM-only DC; never in a Player payload. */
    dc: integer('dc'),
    mode: text('mode', { enum: ['normal', 'advantage', 'disadvantage'] })
      .notNull()
      .default('normal'),
    reason: text('reason'),
    result: text('result', { mode: 'json' }).$type<CheckResult>(),
    /** A roll sequence's steps (with the hidden AC or DC) and its rolls so far. */
    sequence: text('sequence', { mode: 'json' }).$type<Sequence>(),
    /** A short rest's Hit Dice: what the Character can spend and, once answered, what it rolled. */
    hitDice: text('hit_dice', { mode: 'json' }).$type<HitDiceSpend>(),
    /** A reaction's name, such as `Opportunity attack`; the Call's choices take it or pass. */
    reaction: text('reaction'),
    answer: text('answer'),
    answeredAt: integer('answered_at'),
    /** Rolled by code because its Character was unclaimed; the DM hears it marked so. */
    rolledByCode: integer('rolled_by_code', { mode: 'boolean' }).notNull().default(false)
  },
  (t) => [index('call_part_call_idx').on(t.callId)]
)

/**
 * An NPC's own combat state, once its stat block is first used: current HP (starting at the stat
 * block's average), the stat block's max and conditions. Never shown to the Player as numbers.
 */
export const npcCombat = sqliteTable('npc_combat', {
  handle: text('handle').primaryKey(),
  hp: integer('hp').notNull(),
  maxHp: integer('max_hp').notNull(),
  conditions: text('conditions', { mode: 'json' })
    .$type<string[]>()
    .notNull()
    .$defaultFn(() => []),
  /** The spell slug the NPC is concentrating on. */
  concentration: text('concentration')
})

/**
 * A fight in the Scene, run in initiative order. At most one is live (`endedAt` null). `round` is 0
 * until every combatant has initiative, then counts from 1; `current` is the combatant whose turn
 * it is (null until the order is known).
 */
export const combat = sqliteTable('combat', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  round: integer('round').notNull().default(0),
  current: text('current'),
  startedAt: integer('started_at').notNull(),
  endedAt: integer('ended_at')
})

/** The per-turn resources a combatant spends: a reminder for the DM, never a refusal. */
export type TurnResources = { action: boolean; bonusAction: boolean; reaction: boolean }

/**
 * One combatant in a Combat: a Character, an NPC (both by handle), or a Creature — a faceless foe
 * spawned for this Combat from a stat block (`creature:goblin-2`), which keeps its HP and
 * conditions here and vanishes with the Combat. `initiative` is null until rolled.
 */
export const combatant = sqliteTable(
  'combatant',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    combatId: text('combat_id')
      .notNull()
      .references(() => combat.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['character', 'npc', 'creature'] }).notNull(),
    handle: text('handle').notNull(),
    name: text('name').notNull(),
    /** The order combatants joined in, the last tie-break. */
    joined: integer('joined').notNull(),
    initiative: integer('initiative'),
    /** The Dexterity score, the first tie-break. */
    dex: integer('dex').notNull(),
    /** Surprised: loses its first turn. */
    surprised: integer('surprised', { mode: 'boolean' }).notNull().default(false),
    /** What it has spent this turn. */
    used: text('used', { mode: 'json' })
      .$type<TurnResources>()
      .notNull()
      .$defaultFn(() => ({ action: false, bonusAction: false, reaction: false })),
    /** A Creature's stat block (`monster:goblin`); null for a Character or NPC. */
    statBlock: text('stat_block'),
    /** A Creature's HP (starting at the stat block's average), max and conditions. */
    hp: integer('hp'),
    maxHp: integer('max_hp'),
    conditions: text('conditions', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .$defaultFn(() => []),
    /** The spell slug a Creature is concentrating on. */
    concentration: text('concentration')
  },
  (t) => [index('combatant_combat_idx').on(t.combatId)]
)

/**
 * A Declaration sent back to its Player's composer as unsent text: its Character left the Scene
 * when the spotlight cut away before the Floor closed. The console loads it, then clears it.
 */
export const returnedDraft = sqliteTable('returned_draft', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  characterId: text('character_id')
    .notNull()
    .references(() => character.id, { onDelete: 'cascade' }),
  player: text('player').notNull(),
  text: text('text').notNull(),
  createdAt: integer('created_at').notNull()
})

export * from './rules-schema'
export * from './world-schema'
export * from './knowledge-schema'
export * from './arc-schema'
