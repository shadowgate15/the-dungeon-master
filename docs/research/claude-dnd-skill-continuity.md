# Continuity and calibration in claude-dnd-skill

Research for #435, on the map "Map: Lessons from claude-dnd-skill" (#430).

**Question.** How does the reference keep continuity and tune itself to the table (the state-diff recap, DM Style Notes from an end-of-session calibration question, table dials, Pinned Facts, the time-stamped relationship graph and per-scene context, faction moves each session, live state flags, the continuity archive)? Against our Session summary, Recap, Event log, the World and Knowledge layers, the core block and `session-opening` / `ending-a-session`, what are the gaps and candidate changes?

**Reference.** [`neuralinitiative/claude-dnd-skill`](https://github.com/neuralinitiative/claude-dnd-skill) at commit `3561c2b3150bdfbfd85dd8a0db79d9ac074b936e` (v2.8.0). All reference paths below are at that commit. The reference is AGPL-3.0-or-later: everything here is paraphrase, with a few short attributed quotes. Nothing from it is to be copied into prompts, templates, seed data or code.

**Our side** is the current `main` (`cfb418db`). Vocabulary is GLOSSARY.md's.

## Summary

The reference keeps continuity in one markdown file per Campaign, `state.md`, that the DM rewrites at save and end, plus a session log, an archive and an optional JSON relationship graph. Most of its machinery exists to survive context compaction of a single long Claude transcript. Our server already owns everything that machinery protects: state is written on every tool call, the Event log is append-only and searchable, Facts are bi-temporal, Beliefs carry who-knows-what, and the core block is re-injected after compaction. So the large continuity structures (live state flags, the archive, autosave, tail replay) are mostly **not gaps** for us.

The real gaps are in **calibration** and in a few **cheap, table-facing continuity aids**:

1. Nothing records how a table likes to play. There is no equivalent of DM Style Notes, no end-of-Session feedback question and no table dials. Tone is the only tuning, and it is fixed at Begin.
2. Nothing lets the Players mark something the DM must never forget (Pinned Facts).
3. The Recap is written from prose summaries only, with no deterministic "what changed for each Character since last Session".
4. Open threads live only inside immutable Session summaries; there is no live record of them, and threads from older Sessions fall out of the Recap.
5. The DM has no habit of moving Factions off-screen between Sessions, and Factions and NPCs carry no attitude toward the Party.
6. Relationships are untyped `[[links]]`; there is no one-call "who here relates to whom" view for a Scene, and after compaction the DM gets back only the core block.

There are **12 candidates** below. None is decided here; the grilling ticket (#441) chooses.

## What the reference does

### The state file and its sections

`skills/dnd/templates/state.md` is the single hot file the DM reads at load. Beside the current situation, quests and arc, it has sections whose whole job is continuity or calibration:

- **Pinned Facts**: a deliberately small list of stable "soft canon" the table never wants lost: a promise, a dead relative's name, a house rule, an in-joke, a detail a player said matters. It changes only when the table pins or unpins something, never at save.
- **DM Style Notes**: table-specific calibration ("what lands for this party", what to lean into and avoid). Read at every load and treated as overriding the DM's defaults.
- **Glossary**: one fixed translation per game term for tables playing in another language.
- **World State** with **Faction states**, and a separate **Faction Moves** section updated at the end of each session.
- **Live State Flags**: a compact key-value block (each PC's cover identity and whether it is blown, faction stances toward the party, notable NPC dispositions) described as "designed to survive context compaction".
- **Session Flags**: per-campaign switches, including the table dials and `roll_mode`.
- **DM Notes (hidden from players)**.

`skills/dnd/templates/session-log.md` gives each session a recap, key events, decisions, XP, loot, open threads and a **DM Calibration** block ("What worked" / "Adjust next time").

### Loading a session (`SKILL-commands.md`, `/dm:dnd load`)

Load reads `state.md`, `world.md`, the NPC index and every character sheet. It explicitly internalizes DM Style Notes, the Glossary and Pinned Facts before narrating. It does not read the session log (recent events are already in `state.md`). It then pulls a **scene-context** subgraph from the relationship graph for the current place and the NPCs likely present, and only then delivers one in-character recap paragraph.

### Saving and ending (`SKILL-commands.md`, `/dm:dnd save` and `/dm:dnd end`)

Save writes the session log, rewrites current situation, quests, HP and resources, Live State Flags (each category reviewed, corrected and pruned back to neutral) and **Faction Moves**: for each active faction, one line on what it did "while the party was occupied". It also runs a **relationship-shift sweep**: it scans the session's narration for new alliances, betrayals, moves, faction control changes, learned secrets and ended threads, drafts graph edits, and presents them as a numbered list for the human to apply all, pick or skip.

Once more than three sessions exist, save keeps only the last two full session entries in the log, moves older ones to an archive file, and first distils each into a 3–5 bullet **Continuity Archive** entry in `state.md` (callbacks, exact wording of revelations, decisions with consequences, fiction-changing rolls). When the graph exists, archive bullets must not restate relationships the graph holds.

End runs save, then appends the session recap, then asks the player one **calibration question**: what worked this session and what to adjust next time. The answer goes to the session's DM Calibration block, and only if it shows a new, sharpened or contradicted pattern does the DM edit **DM Style Notes**. End also updates World State (threat stage, faction states, in-world date) and runs the arc check.

### Rules during play (`SKILL.md`)

- **Calibrate to the table** (Standard 9 and the paragraph after it): DM Style Notes is "the mechanism that makes Standard 9 compound across sessions rather than resetting each time". A style request made mid-session ("shorter descriptions", "less gore") is written to Style Notes at once, replacing any contradictory older note.
- **Factions move between sessions** (Standard 11): each session end answers what every active faction did; a faction move the party did not prevent should surface as a visible change. Scene-opening "bangs" are often a faction move landing at the worst moment.
- **Re-read before you claim**: before any recap or claim about cover, faction standing or NPC disposition, re-read the smallest section that covers it, starting with Live State Flags, then Recent Events, the NPC's full entry, the Continuity Archive, and only then the full log. "One targeted Read per claim, not a full file reload."
- **Continuity micro-save**: at scene boundaries and every few turns, silently flush Live State Flags, HP, quests, new graph edges and the session tail, so compaction costs at most a turn or two.
- **Quests are written the turn they change**, not at save.

### Table dials (`SKILL.md`, "Table Dials")

Three optional per-campaign settings in Session Flags, each with a neutral middle that changes nothing:

- `difficulty`: easy, standard, hard, deadly. Tunes stakes only; rolls are still never fudged.
- `spotlight`: DM-led, balanced, player-led. How much the DM drives versus waits for the player to steer.
- `pacing`: adventure, mixed, downtime. How hard the DM cuts between beats versus leaving room for roleplay.

They are offered at campaign creation and at load, and honoured every turn like Style Notes.

### The deterministic recap (`skills/dnd/scripts/session_recap.py`)

A zero-LLM script that snapshots each character (HP and temp HP, level, Hit Dice, death saves, conditions, concentration, exhaustion, inspiration, spent slots) at session end and, at the next load, prints a one-paragraph diff ("took 18 damage (30→12 HP); gained Poisoned; spent 2 level 1 slots"). Its rationale, paraphrased from the module docstring: recaps are where a model most often gets numbers and facts wrong, and a state diff is pure data the model should never compute. The diff is injected at load as "the mechanical half of the recap".

### The relationship graph (`skills/dnd/scripts/campaign_graph.py`, `docs/research/graph/`)

A JSON graph per campaign: typed nodes (npc, faction, place, item, thread) and typed edges (`member_of`, `opposes`, `owes`, `knows_about`, `flagged_offlimits`…), each edge carrying `since_session` / `until_session` and, when extracted, a verbatim **source anchor** into the canonical text. Closing an edge keeps it for historical queries at an earlier session. A special `party` node holds the party's **disposition** toward each NPC or faction on a fixed five-step scale (allied, friendly, neutral, suspicious, hostile); setting a new one closes the old.

The main read is **scene-context**: from the current place, the NPCs present and active threads, expand N hops (default 2) and print the subgraph grouped by type, optionally as of a given session. It runs at every load and before heavy social scenes. Edges are added live during play and proposed in bulk at save (by an LLM pass, or by a deterministic verb-table matcher with roughly half the recall and high precision).

The reference's own evaluation (`docs/research/graph/ab-experiment-findings.md`) is worth noting: in 60 replayed generations, a well-prompted model never reproduced the original continuity error when the NPC's full entry was in context, with or without the graph. The graph helped a structural directive (a redirect away from an off-limits NPC: 9/10 vs 6/10) and is argued to pay off mainly **mid-session after compaction**, when the long NPC files are out of context and the small subgraph is not. Long-context drift itself was not tested (its "What was not tested" list).

### Other continuity plumbing

Session tail replay to the display, the autosave Stop hook, per-file archive rotation and the "Recent Events" section all exist because the reference's only durable state is markdown the model writes. The map puts the autosave hook out of scope.

## What we have now

| Concern | Ours | Where |
|---|---|---|
| Durable state | The database, written by every mutating tool call in its own transaction. Nothing to flush. | ADR 0006, ADR 0007; `src/lib/server/db/schema.ts` |
| History | Append-only Event log, each event stamped with Session and in-fiction minute, Audience settled once. `history(about, session, since, query)` reads it; Narration is full-text indexed. | `schema.ts` `event`; `src/lib/server/play/log.ts`; `src/lib/server/play/sessions.ts` `history` |
| Session record | One Session summary (about 250 words, past tense, Player-safe) plus `threads`, written once at `close_session`, never edited, Audience the Party. | `schema.ts` `session`; `sessions.ts` `closeSession`; `plugin/skills/ending-a-session/SKILL.md` |
| Recap | A Narration with `recap: true`, voiced fresh from the last one or two summaries, their threads and the core block; never from the World layer. | `plugin/skills/session-opening/SKILL.md` step 4; `sessionsView` `recap_due` |
| Unclosed Sessions | Caught up at the next opening from `history`. | `session-opening` step 3 |
| Orientation | The core block (~300 tokens): Scene and clock, open and pending Calls, Away groups, Party (HP, conditions, concentration, Death saves, whereabouts), Who's at the table, NPCs present (role, description), live Combat, Arc line with drift count, last lint. Injected at SessionStart and **re-injected after compaction**. | `src/lib/server/play/core-block.ts`; `src/hooks/hooks.ts` |
| Offline edits | "Changed since last Session" notices at opening. | `session-opening`; `campaign.offlineNoticedThrough` |
| World truth | Entities (NPC, Place, Faction, Topic) with typed fields, one Page with every revision, bi-temporal append-only Facts (`validFrom`/`validTo`, Session and event). Facts supersede, never edit. | `src/lib/server/db/world-schema.ts`; ADR 0007 |
| Relationships | Untyped `[[links]]` in Pages and current Facts, indexed in `world_link`; `open` returns `links` and `backlinks`. No relation type, no traversal query. | `world-schema.ts` `worldLink`; `src/lib/server/world/world.ts` |
| Who knows what | Beliefs per Holder (Character or NPC), pointing at a Fact, an Entity, a field value as learned, or a claim; outdatedness computed on read. Journal is the Player's view. | `src/lib/server/db/knowledge-schema.ts`; `src/lib/server/knowledge/` |
| Attitude toward the Party | None. NPC fields are description, role, status, whereabouts, stat block; Faction has only description. ADR 0007 superseded the old "NPC stance". | `src/lib/server/world/fields.ts`; ADR 0007 status line |
| Faction activity | `world-building` seeds at most one Faction; no skill moves Factions between Sessions. | `plugin/skills/world-building/SKILL.md` |
| End-of-Session upkeep | Closing beat, `arc-review`, `lint` + `lint-review`, goodbye, summary. No question to the table. | `ending-a-session` |
| Table tuning | Seed's Tone (and genre flavor etc.), fixed at Begin as the Seed card goes read-only. Spotlight rotation is a standing rule in the DM prompt. No difficulty or pacing setting, no style memory. | GLOSSARY "Tone", "Seed card"; `plugin/agents/dm.md` "The table" |
| Audience of table-wide text | Recap and Session summary take the Party; passed-note content stays out (skill rule). | ADR 0008 |

## Gaps

- **G1. No calibration memory.** Nothing records what works for this table, and nothing asks. A style request made mid-Session lives only in the transcript and is lost at the next Session or a compaction.
- **G2. No table dials.** Difficulty, spotlight and pacing are fixed in the prompt. Tone is the only per-Campaign tuning, and the Seed is read-only after Begin.
- **G3. No pinned canon.** A Player cannot mark "the DM must never forget this". The nearest things are Facts (DM-only, and DM-written) and Beliefs (per Character, written by `reveal`).
- **G4. Recap has no mechanical half.** It is voiced from prose summaries, which by rule leave out numbers. The data for a diff exists (play state now, and the Event log's `damage`, `heal`, `spend`, `rest`, condition and level events stamped by Session), but nothing computes it.
- **G5. Threads are frozen and short-lived.** Threads are a list inside an immutable summary. The Recap reads one or two summaries, so a thread opened three Sessions ago and still open is invisible unless the DM goes looking; a thread closed mid-Session is not marked closed anywhere.
- **G6. Static Factions and no attitudes.** No habit or tool moves Factions off-screen. No NPC or Faction carries an attitude toward the Party, so "the guild is now hostile" lives only in a Fact or Page prose, unchecked and not in the core block.
- **G7. Thin scene relationships and thin post-compaction context.** The core block lists NPCs present with role and description only. Who in the Scene relates to whom takes one `open` per NPC and reading Pages and Facts. After compaction, only the core block comes back: not the last summary, its threads, or anything from G1–G3.

Not gaps: continuity micro-save, autosave, session tail replay, archive rotation and "re-read the file after compaction" all exist to protect markdown state the model writes. Our state is in the database and every read goes through a tool, so the reference's "re-read the source, not your memory" rule is already the shape of our system. The bi-temporal Facts already give "as of when" history, closer to the graph's `since`/`until` than the reference's markdown.

## Candidate changes

Each candidate says its kind, whether it is breaking, any ADR it reopens, how it behaves with several Players, and a rough build cost. Dependencies are noted so ranking can respect them.

### 1. Table notes: a calibration store read every Session

A Campaign-level, out-of-fiction list of short notes on how this table likes to play (the role of DM Style Notes), written by the DM through a tool (`note_table` or similar: add, replace, remove by id, version-checked) and printed as its own part of the core block, so it returns after compaction too. Notes are about play style, never World truth. Optionally the Players can see the list and edit it in the web UI (see 4).

- **Kind**: model, tool, prompt (core block part, `dm.md` rule to honour them).
- **Breaking**: no (new table, new core block part).
- **ADR**: none reopened. Probably worth a new ADR saying table notes are out-of-fiction and never World or Knowledge data, so they don't blur the single-owner rule of ADR 0007.
- **Multiplayer**: notes belong to the table, not to a Player. A note can say whom it concerns by Character ("Wren's Player wants less gore in descriptions"), since Players have no identity of their own. The DM should record where the table is split rather than average it away; the reference itself calls out what "splits the table". If Players can see notes, the Audience is the Party.
- **Cost**: M.

### 2. Calibration question at End Session

Add a step to `ending-a-session`: before the goodbye, ask the table one out-of-character question (what worked, what to change), as a question Call to the Characters still Claimed, and fold any new or contradicting pattern into Table notes. Skipping is allowed. Depends on 1.

- **Kind**: prompt (skill step), using the existing `question` Call.
- **Breaking**: no.
- **ADR**: none.
- **Multiplayer**: one Call asks every Claimed Character at once, so each Player answers in their own browser; answers arrive attributed by Character. Unclaimed Characters are not asked. The Floor rule "the DM continues once all are answered" means a Player who has left would block the close, so the question needs a skip or a short path (a Player can answer "nothing"; the Host can End Session regardless). Answers are out of the fiction and must not land in the Session summary.
- **Cost**: S (M if the Call needs a "skip" answer added).

### 3. Write a style request down the moment it is made

A `dm.md` rule: when a Player asks mid-Session for a change in how the game is run, record it in Table notes at once, replacing any note it contradicts. Depends on 1.

- **Kind**: prompt.
- **Breaking**: no.
- **ADR**: none.
- **Multiplayer**: a request from one Player is recorded as theirs ("Wren's Player asked for…"); if it contradicts another Player's note, both stand as a split until the table settles it, and the DM can raise it out of character with `reply`.
- **Cost**: S.

### 4. Table notes in the web UI

A Player-facing panel (in Campaign settings or the play console) showing Table notes, editable by the Players without a DM, logged as offline edits so "Changed since last Session" reports them. Depends on 1.

- **Kind**: form.
- **Breaking**: no.
- **ADR**: none (same Audience as the Recap).
- **Multiplayer**: any Player can read; whether any Player or only the Host can edit is a policy choice. Edits made mid-Session reach the DM as "Changed outside the DM" like other edits.
- **Cost**: M.

### 5. Table dials: difficulty, spotlight, pacing

Three optional Campaign settings with a neutral default, editable after Begin (so outside the Seed card, which goes read-only), shown in the core block as one line and honoured by `dm.md`. Difficulty tunes stakes only and never changes rolls or DCs, which code owns; spotlight tunes how much the DM drives versus follows; pacing tunes how hard it cuts between scenes. Could be set on the Seed card at creation and then live in the same place as Table notes.

- **Kind**: model, form, prompt.
- **Breaking**: no.
- **ADR**: none, but it touches the GLOSSARY rule that the Seed card is read-only after Begin: the dials must live outside the Campaign Seed, or that rule changes.
- **Multiplayer**: the dials are per Campaign, so per table. Who may change them (Host only, or any Player) needs deciding. The spotlight dial must sit under the existing rotation rule in `dm.md` (share the spotlight, answer quiet Players first, about three Floors for an Away group), not replace it: "player-led" at a table of four means waiting on the Floor, not on one Player.
- **Cost**: M.

### 6. Pins: Player-chosen canon the DM always carries

Let a Player pin something their Characters saw or believe (a Timeline entry, or a Journal entry) or type a short out-of-fiction line ("house rule: no PvP"). Pins are listed in the core block, capped to a small number, and removable by the Players. A pin points at its source (event id or Belief id) instead of restating it, to keep one owner per truth.

- **Kind**: model, form, tool (DM can read and, on request, pin), prompt.
- **Breaking**: no.
- **ADR**: touches ADR 0008: a pin needs an Audience, and a pin of a passed note must reach only that note's Audience. Touches the single-owner rule of ADR 0007 only if pins copy text instead of pointing.
- **Multiplayer**: a Player can pin only what a Character they have Claimed can see; the pin's Audience is the source's Audience (or the Party for a typed line). The core block shows the DM every pin, with its Audience, so the DM does not leak a pinned passed note at the table.
- **Cost**: M.

### 7. A deterministic "since last Session" Party diff for the Recap

Have `sessions` (or the session-start payload) return, per Character, what changed in play state across the last closed Session: HP, conditions, spent slots and Hit Dice, level, coin and items gained or lost, Character status. Computed by code from the Event log and play state, never by the DM. `session-opening` uses it as the mechanical half of the Recap and the prose summary as the story half.

- **Kind**: tool (extend a read), prompt (session-opening step 4).
- **Breaking**: no (additive field in `sessions`).
- **ADR**: none.
- **Multiplayer**: one line per Character for the whole Party; the Recap reaches the Party. The diff must be built from events the Party could see, or from play state that the sheets already show to every Player; a change made inside a passed note (an item handed over in secret) must not appear in a table-wide Recap. Characters who joined or departed since are named as such.
- **Cost**: S–M.

### 8. Live threads instead of frozen ones

Make open threads a record of their own: opened by a tool when the Characters take on or learn of a hook, closed (resolved, failed, dropped) by a tool the turn it happens, each with an Audience. `close_session` keeps writing its summary but reads current open threads rather than inventing a list; the Recap and core block show all open threads, not only the last Session's. Players could see them in the play console as the Party's open business.

- **Kind**: model, tool, form, prompt.
- **Breaking**: yes for `close_session` and the `session.threads` column if threads move out of the Session (existing Sessions keep their frozen lists as history).
- **ADR**: touches ADR 0008 (threads get an Audience; a thread raised in a passed note is visible only to that note's Characters). Could alternatively be modelled as Topic Entities plus Beliefs, which keeps it inside ADR 0007 but makes "open/closed" a field on a Topic.
- **Multiplayer**: each thread carries its Audience, so half a split Party can have a hook the other half does not see. The core block gives the DM every thread with its Audience, so the Recap and the summary keep note-only threads out.
- **Cost**: M–L.

### 9. Factions move between Sessions

Add a step to `ending-a-session` (or `arc-review`): for each active Faction, decide what it did off-screen since last time and record it as DM-only Facts (or an edit to its Page), then let it surface in play as something visible (a rumour, a locked door, a missing face). Optionally lift `world-building`'s "one faction at most" for later Arcs. Overlaps with the Arc steering (#432) and DM craft (#434) research; the grilling ticket should place it once.

- **Kind**: prompt.
- **Breaking**: no.
- **ADR**: none.
- **Multiplayer**: off-screen moves are World-layer truth, unseen until played out; when one surfaces, it surfaces in the Scene, and `reveal` defaults to the Characters present. With a split Party, a move can surface to one group first, which is the intended table feel.
- **Cost**: S.

### 10. Attitude toward the Party on NPCs and Factions

A typed `attitude` field on NPC and Faction (a short ordered scale; the SRD 5.1 data we ship has no such scale, so it is an app-defined rule like the Ability Score Methods), set only by a tool, listed beside NPCs present in the core block. Characters learn an attitude through a field Belief like any other field, so the Journal can show "the guild seemed hostile" without leaking the truth.

- **Kind**: model, tool, prompt.
- **Breaking**: no (optional field with a neutral default).
- **ADR**: reopens ADR 0007's supersession of "NPC stance" (it removed the old stance as part of World memory). Fits 0007's rule that typed rows hold what code enforces or the UI computes, so it may be an amendment rather than a reversal.
- **Multiplayer**: one attitude toward the whole Party is the reference's single-player shape. At a table, an NPC may like one Character and distrust another. Options: one attitude toward the Party, or one per Character (a small table keyed by Character id). The per-Character form fits a split Party and secrets better and costs more.
- **Cost**: M (Party-wide), L (per Character).

### 11. Scene relationships in one read

A read (part of `scene`, or a new `scene_context`) that, for the Scene's Place, the NPCs present and the Characters present, returns the one-hop links between them from current Facts and Pages, the Facts that link two of them, and each NPC's Beliefs about the Characters present. No new data: it is a traversal over `world_link`, Facts and Beliefs. Optionally typed relations (a short relation word on a Fact that links two Entities) for a sharper read, which is the reference's main structural advantage.

- **Kind**: tool (the read), model (only if typed relations).
- **Breaking**: no for the read; typed relations add an optional column.
- **ADR**: the read reopens nothing (ADR 0007 already prefers pulled reads). Pushing it into the core block would lean against 0007's "small core block, pull the rest". Typed relations would revisit 0007's choice that Facts are prose claims with links.
- **Multiplayer**: DM-only. Because it includes each NPC's Beliefs about the Characters present, it helps the DM keep an NPC from treating a Character they have never met as known, which matters more with several Characters and a split Party.
- **Cost**: M (read), L (with typed relations).

The reference's own A/B study suggests the gain from such structure is small while full NPC entries are in context and larger after compaction; that argues for 11 together with 12 rather than alone.

### 12. Richer context after compaction

When the SessionStart hook fires with `source: compact`, add to the core block what the DM otherwise has to rediscover: the last Session summary and threads (or live threads from 8), Table notes and dials (1, 5), pins (6). Each part is already Player-safe or DM-only and short.

- **Kind**: other (hook payload, `src/hooks/hooks.ts` and the bridge API), prompt.
- **Breaking**: no.
- **ADR**: none; stays within ADR 0007's "small core block" if each part is capped.
- **Multiplayer**: no difference; the DM sees every part with its Audience.
- **Cost**: S once the parts exist (it depends on 1, 5, 6 or 8 for most of its value; the last summary and threads alone are S today).

## Left aside

- **Glossary of translated terms**: real for non-English tables, but it is about language, not continuity; worth its own note if the grilling ticket wants it.
- **Arc pre-emption check and steering notes** at end: belongs to Arc structure and steering (#432).
- **Leading questions and bangs**: DM craft (#434), though bangs feed on 9.
- **Autosave hook, tail replay, archive rotation, Recent Events**: our database and Timeline already persist everything they protect. The autosave hook is out of scope on the map.
- **Session-level DM-only calibration** (the reference's per-session "what worked / adjust" block): folded into 1 and 2; a separate DM-only per-Session note is possible if Table notes should stay Player-visible.
