# Research: campaign creation in claude-dnd-skill

Ticket: #431, on the map #430 "Map: Lessons from claude-dnd-skill".

Reference: [`neuralinitiative/claude-dnd-skill`](https://github.com/neuralinitiative/claude-dnd-skill) at commit `3561c2b3150bdfbfd85dd8a0db79d9ac074b936e` (v2.8.0). The reference is AGPL-3.0-or-later, so everything below is paraphrased; nothing from its prompts, templates or tables is copied. Paths are at that commit.

## Question

What does the reference gather when a campaign is created, and what does it generate from that? Against our Campaign Seed, its form, `builder` with the `world-building` skill and the World layer schema, what are the gaps, and what candidate changes follow?

## What the reference does

Campaign creation is one long prompted procedure, `/dm:dnd new`, in `skills/dnd/SKILL-commands.md` (lines 9–67). Everything it generates is written as Markdown into the campaign's `world.md`, `npcs.md` and `state.md`, laid out by `skills/dnd/templates/world.md`, `templates/npcs.md` and `templates/state.md`. There is no form and no database: the model asks questions in chat and fills the files.

### What it gathers from the player

1. Table setup: display mode and who rolls the dice (steps 1–2), and the ruleset (2014 or 2024).
2. **Party size and starting level** (step 5).
3. A **tone/genre wizard** of four picks asked together (step 6): Tone (a seven-value list that mixes mood and genre, such as grimdark, political, swashbuckling, cosmic), Magic level (none to high), Setting type (medieval, renaissance, ancient, nautical, underground) and **Danger level** (lethal, gritty, standard, heroic). An optional `[theme]` argument pre-fills Tone. Any pick left blank is randomised by a die roll and the roll is recorded in `world.md`.
4. A one-sentence premise appears in `templates/world.md` ("Campaign Tone & Genre"), but the procedure never asks for it; the model writes it.

Characters are made separately (`/dm:dnd character new`, lines 529–580), after the world exists. Its last step ties each new character into the world: the model picks one thread from the adventure nodes, factions or NPCs that fits the character's background and records it as an active hook (line 571).

### What it generates, in order

- **World Foundations** (step 7; `templates/world.md` "World Foundations"): geography (biome, climate, landmarks), a magic system (availability, source, limits, aberrations), a pantheon (type and two or three active deities with domain, symbol and disposition), and a **calendar** (year length, seasons, moons, upcoming observances). The current in-world date is seeded into `state.md`.
- **Three Truths** (step 8): three anchor elements (one **Settlement**, one **nearby Threat** and one **Mystery**), each described with three layers of truth: what is obvious, what is discoverable with effort, and the secret. The Settlement also gets scale, population, wealth, a law-and-order rating and notable districts.
- **Threat escalation** (step 9): a five-stage track for the Threat, from the starting state to a point of no return. Each stage has a trigger, the visible changes in the world and a reversal condition; the track also lists accelerants and the levers the party can pull. The current stage starts at 1 and is mirrored into `state.md`'s World State. At each session end the model checks whether events moved the stage (`SKILL-commands.md` line 440).
- **Clue trail** for the Mystery: a surface clue findable with no roll, an investigation clue that needs deliberate inquiry or a check, a deep clue reachable only after progress, one red herring, a resolution condition and the hidden answer.
- **Two factions** (step 10), each with an archetype, goals, methods, resources, opposition, a secret, **current activity** and attitude toward the party. One-line faction states go into `state.md`. `SKILL.md` (line 123) turns this into a standing rule: at every session end, record what each active faction did while the party was busy ("Faction Moves", `SKILL-commands.md` line 373), and let undisturbed moves surface as visible changes. `SKILL.md` line 131 uses those moves as raw material for scene-opening "bangs".
- **Three NPCs with a relationship web** (step 11; `templates/npcs.md`): role, stats, demeanor, motivation, secret, speech quirk, faction, a current goal, a schedule (where and when to find them), and four **personality axes**, each a spectrum with a short qualifier (trustworthy/deceptive, ambitious/content, loyal/opportunistic, brave/cowardly). All three are generated first, then linked: every NPC needs at least two typed relationships to the others (knows, owes, hates, fears, allied with), each with its context. Attitude toward the party starts neutral on a five-step scale. Any NPC created later in play gets the same full entry (line 630).
- **Adventure Nodes** (`templates/world.md` "Adventure Nodes", `SKILL.md` line 120): three to five _situations, not plots_, each with what is at stake, the ways in, **what changes if the party never arrives**, and connections to other nodes. A skipped node is not lost: its content moves to another NPC or place. The "never arrives" answer feeds the Faction Moves.
- **Quest Seed Bank** (step 12): three to five seeds drawn from the threat, factions, mystery and NPC motives, each a hook, a complication, a possible resolution and a reward.
- **The campaign arc** (step 13, optional, sandbox if declined): a theme sentence, a committed resolution shape, and three Acts of two fixed Beats each (inciting incident, complication, midpoint shift, all-is-lost, final confrontation, resolution). Each Beat carries a `what_changes` written as a consequence ("a state of the world after the beat", not an event) and a `world_pressure` naming the faction or NPC move that drives it, plus `steering_notes` for how to reach the first Beat without forcing it. The Arc itself is the subject of a sibling ticket; it is listed here because creation generates it from all of the above.

## What we have now

### The Campaign Seed and its form

- `src/lib/campaign/seed.ts` and `src/lib/campaign/enums.ts`: the Seed is **name, premise, Tone, Length** (required) and **world name, genre flavor, scale, magic level, tech level** (optional). Tone is mood only (heroic, lighthearted, tense, dark, mysterious, epic); genre lives in genre flavor (eight values). Length paces Arcs. There is no danger/lethality setting, no setting type beyond tech level, and nothing about the table (party size or starting level come from the Party itself).
- `src/lib/campaign/CampaignSeedCard.svelte`: one hand-edited card. Blank optional fields stay unset; nothing randomises them, and `builder` is told to "stay inside the Seed" but given no rule for blanks.
- `campaign` table in `src/lib/server/db/schema.ts` (lines 47–90): one column per Seed field with CHECK constraints, plus `clockMinute` (the Campaign clock, in minutes since the start) and `scene`. There is no calendar: the clock has no year, months, seasons or observances.
- ADR 0001 (per-field AI on forms) is superseded by ADR 0006: the DM writes Seed fields through tools only when a Player asks.

### `builder` and the `world-building` skill

- `plugin/agents/builder.md`: at Begin, read the Seed and the Party, load `world-building`, then `arc-building`, give a spoiler-free pitch with `reveal`, and place the Party and the Scene. Rule: "Keep the World small and alive: enough for the first Arc and a few threads, not an encyclopedia."
- `plugin/skills/world-building/SKILL.md`: seven steps. Hooks from each Character's backstory, bond or flaw; a "spine" (what is wrong and who profits); two Places (start and first destination); a key cast (patron or ally, antagonist, one or two NPCs tied to hooks), each with "a want, a voice and a secret if the story needs one", the secret as a Fact; NPC knowledge seeded as Beliefs through `establish`'s `knows`; **at most one Faction** unless the scale calls for more; search before establishing.
- `plugin/skills/arc-building/SKILL.md`: premise and stakes written as "what happens if the Party does nothing"; Beats as situations, not outcomes; at least one Beat on a Character's backstory.

Our build is already Party-first, which the reference is not: it builds the world before any character exists and ties characters in afterwards.

### The World layer

- `src/lib/server/db/world-schema.ts`: `entity` (handle, type, name, JSON `fields`), `page_revision` (one prose Page per Entity, every revision kept), `fact` (append-only, bi-temporal claims about one subject) and `world_link` (indexed `[[links]]` from a Page or a Fact). Beliefs live in the Knowledge layer (ADR 0007).
- `src/lib/server/world/fields.ts` and `src/lib/world/entity-types.ts`: four Entity types. An NPC's typed fields are description, role, status, whereabouts and stat block. A Place has description and exits. A **Faction has only a description**. A Topic has none. Everything else (goals, secrets, relationships, personality) is Page prose or Facts.
- There is no typed relationship between Entities: a `world_link` says only that one mentions the other. There is no NPC attitude toward the Party, no faction state, no threat track and no clue structure. `src/lib/server/db/arc-schema.ts` has Arc (title, premise, stakes, resolution), Act (name, purpose) and Beat (title, description, state).
- Nothing in `plugin/agents` or `plugin/skills` asks the DM to advance Factions between Sessions: `ending-a-session` reviews the Arc and lints the World, and no skill mentions off-screen moves, threats or clues.

## Gaps

1. **No layered secrets for anchor places.** We have "a secret if the story needs one" per NPC. The reference gives every anchor (settlement, threat, mystery) an obvious, a discoverable and a secret layer. Our Knowledge layer could express the layers directly: the obvious truth revealed in the pitch, the discoverable one held by NPCs as Beliefs, the secret held by few or none.
2. **No threat clock.** The World has nothing that moves on its own. The reference's staged track (trigger, visible change, reversal) gives the DM a reason to change the world between Sessions and a check at session end.
3. **No clue structure.** Mysteries rely on the Arc's Beats. Nothing guarantees a findable-without-a-roll clue or several routes to the answer.
4. **Factions are thin and static.** One Faction at most, a description field, no goals, methods, current activity or attitude, and no between-Session move.
5. **NPCs have no relationship web or personality.** A want, a voice and maybe a secret; no typed links between NPCs, no personality axes, no current goal or schedule, no attitude toward the Party.
6. **No situations with "if the party never arrives".** The Arc's stakes say what happens if the Party does nothing, but only at Arc level; no Place or NPC carries its own consequence of being ignored.
7. **No quest seed bank.** `builder` returns "a few threads" in a brief that is not stored; the DM has no saved list of hooks to pull from.
8. **World foundations are not prompted.** Nothing asks for geography, a magic system's limits, a pantheon or a calendar. The Seed's magic and tech levels shape them, but `builder` writes none unless the story needs it. Our clock has no calendar to place festivals or seasons on.
9. **No danger level in the Seed.** The reference asks how lethal the table wants play to be; we have Tone (mood) only. Lethality affects encounter building and death rulings in play.
10. **No rule for blank optional Seed fields.** The reference randomises blanks with a recorded roll. We leave them to `builder`'s judgment silently.

Things we already do better or that do not apply: we build from the Party's backstories first (the reference ties characters in afterwards); our secrecy is data, not file sections marked "DM only"; Tone and genre are separate fields; table setup (display, dice, ruleset) belongs to the launcher, the UI and SRD 5.1 only.

## Candidate changes

Each candidate is open: the area's grilling ticket decides which to adopt.

1. **Three Truths for anchor Entities.** Teach `world-building` to give each anchor (the starting Place, the main threat, a mystery) an obvious, a discoverable and a secret layer, written as Facts, with Beliefs carrying them: the obvious layer goes into the pitch `reveal`, the discoverable layer is held by one or more NPCs, the secret by at most one.
   - Kind: prompt. Breaking: no. ADR: none (fits ADR 0007).
   - **Multiplayer:** layers are revealed per Holder, so one Character can learn the discoverable truth while the others hold only the obvious one; nothing changes at the table level.
   - Cost: S.

2. **A threat clock in the prompts only.** `world-building` establishes the threat as a Faction or Topic whose Page lists staged changes with triggers and reversals; `ending-a-session` checks whether play moved it and records the new stage as a superseding Fact.
   - Kind: prompt. Breaking: no. ADR: none.
   - **Multiplayer:** shared by the whole table; it moves on what any Character did. Visible changes are revealed to the Characters present (or all, if public).
   - Cost: S.

3. **A typed threat clock (model + tool).** A new record type (for example a `clock` on a Faction or the Campaign: stages with trigger, visible change and reversal, and a current stage) with a tool to advance or reverse it and an Event for each change. Code owns the stage, the DM rules on the trigger. Builds on 2.
   - Kind: model + tool. Breaking: no (additive tables). ADR: extends ADR 0007's typed rows ("everything code enforces"); a new ADR would record clocks as World state.
   - **Multiplayer:** one clock per threat for the whole table; the Event log shows each step, filtered by audience (ADR 0008) for any Player-visible change.
   - Cost: M.

4. **Clue trails for mysteries.** Teach `world-building` (or `arc-building`) that each mystery gets at least three clues reachable by different routes, one findable without a roll, plus an optional red herring; each clue is a Fact held as a Belief by an NPC, or written into a Place's Page.
   - Kind: prompt. Breaking: no. ADR: none.
   - **Multiplayer:** clues reach only the Characters who find them (`reveal` to those Holders), so Players have to share what they learned in character; the DM can route a clue to a Character with a related hook.
   - Cost: S.

5. **Richer Factions.** Raise the "one faction at most" default to two (or scale-based), and give Factions typed fields: goals, methods, current activity, attitude toward the Party (the rest stays Page prose). Builds on the `fields.ts` schema.
   - Kind: prompt + model. Breaking: no (fields are JSON and optional). ADR: none, though ADR 0007's "a row field is never restated in a Page" means current Pages must not repeat them (lint).
   - **Multiplayer:** a Faction's attitude is toward the Party; at a split table one Character may have a different standing, which an attitude per Character would need (see 7).
   - Cost: S (prompt) to M (fields, UI display, lint).

6. **Faction moves between Sessions.** A step in `ending-a-session` (or `session-opening`): for each active Faction, decide what it did off-screen, record it as Facts and, when visible, prepare a rumour or a changed Place to surface next Session. Builds on 5; pairs with 2 or 3.
   - Kind: prompt. Breaking: no. ADR: none.
   - **Multiplayer:** off-screen moves are World truth; what surfaces is revealed per Holder. Players who missed a Session see the change in the world like everyone else.
   - Cost: S.

7. **NPC attitude toward the Party as a typed field.** A five-step attitude (hostile to allied) on NPCs, set at creation and changed by the DM, shown nowhere to Players except through play.
   - Kind: model + tool (field + `set_field` already covers writes). Breaking: no. ADR: ADR 0007 superseded "NPC stance" from the old World memory; a typed attitude reopens that decision and needs a new ADR or an amendment.
   - **Multiplayer:** one attitude toward "the Party" fails when Characters treat an NPC differently. Options: attitude per Character, or toward the Party with per-Character Beliefs carrying grudges.
   - Cost: M.

8. **NPC relationship web.** Typed links between Entities (knows, owes, hates, fears, allied with, member of) with a short context, in a new table or as link types on `world_link`; `world-building` requires every key NPC to link to at least two others. A prompt-only version writes them as Facts ("X owes Y …") with `[[links]]`.
   - Kind: prompt (Facts) or model + tool (typed links). Breaking: no. ADR: typed links extend ADR 0007's World layer; record it.
   - **Multiplayer:** World-only truth; Characters learn a relationship through Beliefs, so different Characters can know different parts of the web.
   - Cost: S (prompt) / M (model).

9. **NPC personality axes, current goal and schedule.** Teach `world-building` to give each key NPC a few personality spectra with a qualifier, a current goal and where to find them, in the Page. Whereabouts is already a typed field; a schedule would be Page prose.
   - Kind: prompt. Breaking: no. ADR: none.
   - **Multiplayer:** helps the DM voice an NPC consistently when several Players talk to them at once; no table-level effect.
   - Cost: S.

10. **Situations with "if the party never arrives".** Teach `world-building` to establish a few situations (on Places or NPCs) with what is at stake, the ways in and what changes if no one comes; the "never arrives" consequence feeds the faction moves (6) and the threat clock (2/3).
    - Kind: prompt. Breaking: no. ADR: none.
    - **Multiplayer:** gives a split Party several fronts that progress whether or not a given Character goes there; good for tables where Players pursue different threads.
    - Cost: S.

11. **A stored quest seed bank.** Save the hooks `builder` generates (each tied to a Character, a Faction or a threat) where the DM can read them in play: as a Topic Entity's Page, or as a typed list on the Arc.
    - Kind: prompt (Topic) or model (Arc field). Breaking: no. ADR: none.
    - **Multiplayer:** the DM can pull a seed tied to the Character who has had the least spotlight; seeds tied to each Character help share the spotlight.
    - Cost: S (Topic) / M (Arc field and tool).

12. **World foundations by need.** Teach `world-building` to establish, when the Seed or the Party touches them, a Topic each for the magic system's limits and for the pantheon (only the deities Characters worship or the threat involves), and the region's geography in the starting Place's Page.
    - Kind: prompt. Breaking: no. ADR: none.
    - **Multiplayer:** a cleric's or warlock's Player gets a deity or patron with substance; shared lore is revealed per Holder.
    - Cost: S.

13. **A calendar on the Campaign clock.** Give the clock a calendar (year length, months, seasons, named days) set at Begin, so the UI shows a date and the DM can schedule observances and deadlines.
    - Kind: model + tool + UI. Breaking: no (the clock stays in minutes; the calendar is a view). ADR: none recorded for the clock; record the calendar's shape.
    - **Multiplayer:** one shared date for the table, shown in every Player's right rail.
    - Cost: M.

14. **A danger level in the Seed.** Add an optional Seed field for lethality (for example forgiving, standard, gritty, deadly) that guides encounter difficulty, death rulings and how often the DM lets consequences stick.
    - Kind: form + model. Breaking: no (new nullable column, migration). ADR: none.
    - **Multiplayer:** set once for the table by whoever edits the Seed; a table needs to agree on it, so the UI should show it to every Player.
    - Cost: S.

15. **A rule for blank optional Seed fields.** Tell `builder` to pick a value for each blank optional field that fits the premise and Tone, and to write it back to the Seed with the "✎ DM" mark (or record it in a Topic), so the choice is visible and stable. Randomising, as the reference does, is the alternative.
    - Kind: prompt (+ tool, if `builder` gets Seed writes; Begin makes the card read-only, so the write path needs a decision). Breaking: no. ADR: touches the Seed card's rule that the DM writes only when a Player asks (ADR 0006 / GLOSSARY "Seed card").
    - **Multiplayer:** every Player sees the same filled Seed after Begin.
    - Cost: S.

16. **Tie late-joining Characters into the World.** When a Character joins after Begin, have the DM pick one existing thread (a situation, Faction or NPC) that fits their backstory and record the hook. Overlaps the Character creation ticket; listed for completeness.
    - Kind: prompt. Breaking: no. ADR: none.
    - **Multiplayer:** the case that matters most at a table: a Player who joins in Session 3 gets a thread into the story.
    - Cost: S.

## Sources

- Reference, at `3561c2b`: `skills/dnd/SKILL-commands.md` (lines 9–67 `/dm:dnd new`; 373 and 440 session-end faction and threat updates; 529–580 character creation; 630 NPC entries; 763–803 arc commands), `skills/dnd/SKILL.md` (lines 120 adventure nodes, 123 faction moves, 131 bangs, 259–271 arc rules), `skills/dnd/templates/world.md`, `skills/dnd/templates/npcs.md`, `skills/dnd/templates/state.md`.
- Ours: `src/lib/campaign/seed.ts`, `src/lib/campaign/enums.ts`, `src/lib/campaign/CampaignSeedCard.svelte`, `src/lib/server/db/schema.ts` (`campaign`), `src/lib/server/db/world-schema.ts`, `src/lib/server/db/arc-schema.ts`, `src/lib/server/world/fields.ts`, `src/lib/world/entity-types.ts`, `plugin/agents/builder.md`, `plugin/skills/world-building/SKILL.md`, `plugin/skills/arc-building/SKILL.md`, `plugin/skills/ending-a-session/SKILL.md`, `docs/adr/0001`, `0006`, `0007`, `GLOSSARY.md`.
