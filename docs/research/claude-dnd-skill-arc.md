# Research: Arc structure and steering in claude-dnd-skill

Ticket: #432, on the map "Map: Lessons from claude-dnd-skill" (#430). Its grilling ticket is #438.

Reference: [`neuralinitiative/claude-dnd-skill`](https://github.com/neuralinitiative/claude-dnd-skill/tree/3561c2b3150bdfbfd85dd8a0db79d9ac074b936e) at `3561c2b` (v2.8.0), AGPL-3.0-or-later. Everything below is paraphrased. The few short quotes are attributed. Nothing from its prompts, templates or scripts is reproduced.

Question: how does the reference shape and steer its campaign arc (theme and resolution, consequence-shaped beats with world pressure, telegraphing, pre-emption detection and its three revision paths, the revision log, deriving the next arc from the last one's consequences)? Against our Arc, Act and Beat model, `arc-building`, `arc-review` and the arc tools, what are the gaps and candidate changes?

## What the reference does

All paths below are relative to the reference repo at the pinned commit.

### Three arc modes

`skills/dnd/templates/state.md` (section "Campaign Arc") gives a campaign one of three arc types:

- **sandbox**: no arc and no tracking.
- **dynamic**: an improvised campaign's arc, generated at campaign creation. It is stored inline in the campaign's state file.
- **structured**: an imported published module. The full act and chapter tree lives in `skills/dnd/templates/arc.md`. The state file keeps only a pointer to the current and next chapter, and the chapter text loads on demand (`skills/dnd/SKILL.md`, structured steering rule 7).

The dynamic arc answers most of this ticket's question. The structured arc adds telegraph scenes and the hub-and-spoke rules.

### Shape of a dynamic arc

`skills/dnd/templates/state.md` and `skills/dnd/SKILL-commands.md` (`/dm:dnd new`, step 13) define the dynamic arc as:

- **theme**: one sentence on what the story *means*, as opposed to what happens in it.
- **resolution**: the committed shape of the ending, written as the emotional or thematic truth if the party succeeds. The specific events stay open.
- **Exactly three acts, each with a `drive`** (what the party is after in that act) **and exactly two beats**, in a fixed dramatic layout: 1a inciting incident, 1b complication, 2a midpoint shift, 2b all-is-lost, 3a final confrontation, 3b resolution.
- **Each beat** has a `label`, a `what_changes` field, a `world_pressure` field and a status (current, complete or skipped).
- **Arc-level bookkeeping**: `arc_number`, `current_act`, `current_beat`, a list of `outstanding_beats`, free-text `steering_notes` and a `revision_log`.

The arc is generated after the world: from the theme, a five-stage threat escalation table (`skills/dnd/templates/world.md`, "Escalation Arc"), two factions, the "Three Truths", NPC motivations and quest seeds. The prompt asks for the strongest model for this step. The user may decline it, which leaves the campaign a sandbox.

### Consequence-shaped beats

The central rule (`SKILL-commands.md`, `/dm:dnd new` step 13; `SKILL.md`, dynamic steering rule 2) is that `what_changes` describes a **consequence**: a state of the story that is true after the beat. It must not describe an **event**, one specific thing that happens. The reference argues that a consequence can be delivered by many scenes and survives players who pre-empt the obvious delivery, while an event breaks the moment the players route around it. The worked example sets an event-shaped "all is lost" (a named villain wins a named seat) against a consequence-shaped one (the party suffers a concrete cost it cannot reverse, such as blown cover, a compromised ally or a lost position).

`world_pressure`, by contrast, *may* be event-shaped. It is the specific faction or NPC move, naming real entities from the world, that makes the beat feel inevitable.

### Steering rules in play

`SKILL.md`, "Dynamic campaign arc steering", rules 1 to 9:

1. **Know the destination.** When improvising, ask whether the scene moves toward or away from the resolution.
2. **Beats are consequences, not events** (above).
3. **Apply world pressure before each beat.** Play it as a visible world event the party meets or hears of. Never deliver a beat cold.
4. **Mark beats at session end** with `/dm:dnd arc advance`, and update `steering_notes` for the next beat.
5. **Revise rather than abandon.** When player choice redirects the story, revise the outstanding beats and log the revision. In the reference's words, "the committed shape bends to the story; it does not break it."
6. **The midpoint shift is non-negotiable.** If 2a has not landed by about half the expected number of sessions, escalate pressure until it does.
7. **The setback is earned, not punitive.** It must come from the world's logic, and the party should see it coming.
8. **Pre-emption triggers a revision; it never skips a beat** (below).
9. **Never mention the arc to players.**

The structured steering rules (`SKILL.md`, rules 1 to 6) add two more:

- **Telegraph scene.** Every chapter carries a `telegraph_scene`: a setup scene that narrows the choices so that two or three apparent paths all lead to the beat.
- **Pressure, not walls.** Drifting players meet indirect pressure first (NPC urgency, environmental escalation, rumours, faction moves). A hard block comes last, disguised as fiction.

Rule 4 says a detour is craft, not failure: on return, use `steering_notes` to rebuild momentum without retconning. A hub-and-spoke structure lets spokes go in any order and keeps the convergence act shut until the required spokes are done.

Beyond the arc proper, `SKILL.md` has a "faction moves" standard: after every session, record what each active faction did off-screen, and show it as a visible change in the world. It also calls faction moves the best raw material for opening a new scene with a "bang". These feed `world_pressure`. They also belong to the DM craft (#434) and campaign creation (#431) tickets.

### Pre-emption detection and the three revision paths

`SKILL-commands.md`, `/dm:dnd end`, step 1e(iii), along with `SKILL.md` rule 8, describes the end-of-session check. It runs over every outstanding beat whose `world_pressure` visibly happened this session, and classifies each one:

- **Landed cleanly**: the consequence happened too, so mark the beat complete.
- **Pressure absorbed without consequence**: the players acted faster than the world. The pressure played out, but `what_changes` did not land. The beat is overdue and has the wrong shape, so `/dm:dnd arc revise` runs **automatically**, without waiting for the player to raise it. The reference names this as the most common failure of the setback beat.
- **Pressure not yet delivered**: leave the beat alone.

`/dm:dnd arc revise` (`SKILL-commands.md`) then rewrites the affected beat along one of three paths:

- **Cost**: the consequence becomes "moving fast cost the party something concrete." Best when the party pre-empted cleanly.
- **Secondary consequence**: the thwarted faction or NPC reads the disruption as a signal and escalates, which is worse for the party. Best when the antagonist is clever and adaptive.
- **Deferred**: keep the consequence and write a *new* pressure aimed at it for the next one or two sessions. Best when the consequence still matters and only its timing slipped.

Completed beats are never modified. Each revision appends a line to `revision_log` with the date, the beat id, the path taken and a one-sentence reason. `steering_notes` is then updated, and the DM is shown the beat before and after the change.

### Status, view and the stale-pointer check

`/dm:dnd arc status` prints the current act, the current beat's `what_changes` and the `steering_notes`. `/dm:dnd arc view` prints the whole arc, with a one-line summary of each past arc.

For structured campaigns, session load sanity-checks the pointer (`SKILL-commands.md`, `/dm:dnd load`, around line 128). If the current chapter's beats are already cleared, or the last session plainly ended in the next chapter, it flags the stale pointer instead of opening another scene in a finished chapter.

### The next arc from the last one's consequences

`/dm:dnd arc advance` on the final beat asks whether to continue. A yes runs `/dm:dnd arc new` (`SKILL-commands.md`), which works as follows:

- The finished arc's `resolution` becomes the new baseline. In the reference's words, "the resolution of arc N is the status quo of arc N+1."
- It reads the DM notes, world state, faction moves and continuity archive.
- It derives the new arc from the consequences of the last one: what problem solving it created, what power vacuum formed, what the victory cost, and what was neglected while the last arc held everyone's attention.
- The new theme must be meaningfully different: "same world, new lens."
- The old arc moves to an "Arc History" section with a one-line summary of how it resolved. The arc number goes up, and the switch is logged in `revision_log`.

A no turns the campaign into a sandbox.

### Who rules on beats

At session end the reference *asks the player* which beats landed (`/dm:dnd end`, step 1e(i)). It is single-player, and its user is both the player and the DM's operator. So the hidden arc leaks to that user by design.

## What we have now

### Model (`src/lib/server/db/arc-schema.ts`, `src/lib/server/story/arc.ts`)

- **Arc**: title, premise, stakes, resolution, a state (current, concluded or retired), one `version` for the whole Arc, `endedAt` and `endReason`. At most one Arc is current. There is no theme field and no field for how the Arc actually ended.
- **Act**: an ordered name and purpose. The number of Acts is free.
- **Beat**: an ordered handle, title and description, a state (pending, reached or abandoned), a reason, and a resolution stamp (Event, Session, in-fiction minute). It has no field for pressure, no structural role and no steering note.
- **Derived state**: the current Act is the Act of the first pending Beat. Reaching a Beat in a later Act abandons the pending Beats of earlier Acts (`resolveBeat`). The Arc concludes on its own when no Beat is left pending. Its `endReason` is then the reason given for the last Beat (`endArc` via `resolveBeat`).
- **History**: `pastArcs` returns the concluded and retired Arcs with their Beats, states and reasons.
- **Drift**: `driftCount` is the number of Player Declarations since the last Arc change (`arc_created`, `beat_resolved`, `arc_revised` or `arc_retired`).

### Tools (`src/lib/server/tools/arc-tools.ts`)

- `arc(history?)`: the full current Arc, plus past Arcs on request.
- `resolve_beat(beat, version, to, reason)`: points the DM to `arc-review` when the Arc concludes.
- `revise_arc(version, ops[])`: atomically edits the Arc's title, premise, stakes or resolution, edits or adds Acts, and edits, adds or moves pending Beats. It takes **no reason**. Its `arc_revised` Event (DM-only) records the ops, not why they were made.
- `retire_arc(version, reason)`: abandons every pending Beat and points the DM to `arc-review`.
- `create_arc`: refused while a current Arc exists.

### Core block (`src/lib/server/play/core-block.ts`, `arcPart`)

One Arc line per sitting: the current Act's number, name and purpose, the pending Beats of that Act (handle and title, no descriptions), the next Act's name and the drift count.

### Prompts

- **`plugin/skills/arc-building/SKILL.md`** (loaded by `builder`):
  - Pace the Arc by the Seed's Length.
  - Draw on the Party. Later Arcs also draw on earlier resolutions, abandoned Beats and the Player's steer.
  - Write the premise and stakes as what happens if the Party does nothing.
  - Shape the Acts as pull-in, complicate and force a choice.
  - Write Beats "as situations, not outcomes". Its example ("The Party learns who hired them") is actually phrased as an outcome.
  - Leave room.
- **`plugin/skills/arc-review/SKILL.md`** (loaded by `dm`):
  - Read the Arc and settle each pending Beat: reached, abandoned, revised, or added and then reached.
  - Give a new Character a Beat.
  - When drift is high, offer a hook in the fiction, and never revise a Beat just to make it reachable.
  - Retire only when the premise or stakes no longer fit.
  - Hand more than one Act of change, or any new Arc, to `builder`.
  - Between Arcs, optionally ask the Player an out-of-character Call to steer the next one.
- **`plugin/agents/dm.md`**:
  - Call `resolve_beat` before `narrate`.
  - Load `arc-review` when a tool names it, after a new Character joins and after a whole Act's pending Beats are abandoned.
  - Never show an Arc or a Beat.
- **`plugin/agents/builder.md`**: builds the first Arc at Begin. For later Arcs it reads `arc(history: true)` and gives no pitch.
- **`plugin/skills/ending-a-session/SKILL.md`** step 2: load `arc-review` at End Session.
- **`plugin/skills/world-building/SKILL.md`** step 2: "find the spine" (what is wrong, and who profits) feeds the Arc. It starts with at most one Faction.

### Glossary and ADRs

- **GLOSSARY.md** (Arc, Arc state, Act, Beat, Beat state):
  - A Beat "says what should become true, never how to get there". That is already the consequence framing, though `arc-building` words it the other way round.
  - The Arc is hidden from the Players. Players never rule on Beats: the DM rules and code validates.
- **ADR 0007** (visibility is data) and **ADR 0008** (Timeline entries carry their Audience): the Arc lives only in DM-only data and Events.
- **ADR 0005**: unprompted world activity "comes back through the Arc and Beat checks".

## Gaps

1. **Beat phrasing is inconsistent.** GLOSSARY.md frames a Beat as a consequence, but `arc-building` says "situations, not outcomes". Neither has the reference's event-versus-consequence test or its argument that consequences survive pre-emption.
2. **No world pressure per Beat.** Nothing records which in-World move (by which NPC or Faction) sets a Beat up. So we cannot tell "the pressure happened but the consequence did not" from "nothing happened yet".
3. **No "never cold" or telegraph rule.** `dm.md` and `arc-review` say nothing about setting a Beat up before it lands. The only steering guidance is "when drift is high, offer a hook".
4. **No persistent steering note.** The plan for reaching the next Beat lives only in the DM's head. One play Session is one Claude Code session, so that plan is lost at every Session boundary. The core block carries the drift count but not the plan.
5. **No pre-emption check.** `arc-review` settles Beats as reached, abandoned or revised, but it never asks "did the pressure land without the consequence?". It also offers no named ways to revise (cost, secondary consequence, deferred). Its "never revise a Beat just to make it reachable" guards against one misuse. It gives no guidance for the opposite case, where the players outpaced the world.
6. **No revision log with reasons.** `revise_arc` records *what* changed in its Event but not *why*. Nothing surfaces past revisions to the DM or to `builder`.
7. **No dramatic spine.** Acts and Beats are free-form. Nothing asks for a turn in the middle, or for a setback that is earned before the climax, so a medium or long Arc can drift through its middle. (The fixed six-beat grid is the reference's choice. It is not necessarily ours.)
8. **No theme, and resolution is ambiguous.** The Arc has premise, stakes and resolution but no statement of what the story *means*. The prompts never say whether `resolution` is a committed shape or a list of planned events.
9. **No record of how an Arc actually ended.** A concluded Arc keeps its *intended* `resolution`, and its `endReason` is just the reason given for the last Beat. When `builder` plans the next Arc from `arc(history: true)`, it reads the plan, not the outcome. `arc-building` mentions earlier resolutions and abandoned Beats, but not the reference's consequence questions (what did winning create, cost or neglect?) or the "same world, new lens" rule.
10. **Pacing is by Declarations, not story progress.** Drift counts Declarations since the last Arc change. Nothing notices that the middle of an Arc is overdue. Length is explicitly "not Session counts" (GLOSSARY.md), so the reference's "halfway through the expected sessions" rule does not carry over as written.
11. **Off-screen world motion is absent.** No prompt asks what each Faction or antagonist did between Sessions, and that is the natural source of pressure. This overlaps with #434 (DM craft) and #431 (campaign creation).

Where we are already ahead:

- **The DM rules on Beats and players never see the Arc.** The reference asks the human which beats landed, which leaks the arc.
- **A stale current Act cannot happen.** It is derived from the first pending Beat, and code concludes the Arc. The reference's stale-pointer check exists to patch exactly that bookkeeping.
- **Integrity is enforced in code.** Reached and abandoned Beats are immutable, revisions are atomic, and `version` guards every write.
- **Past Arcs are records.** They stay in the database as data, not as an archived text section.

The reference's structured (imported module) mode has no counterpart here. Pre-written adventure modules are listed under "Later" in README.md, so this report leaves that mode out apart from its telegraph-scene idea.

## Candidate changes

Numbered for reference only. Choosing among them is #438's job.

1. **Rewrite Beats as consequences.** Align `arc-building` step 5 with GLOSSARY.md:
   - A Beat says what is true afterwards, never one event.
   - Add a short test in our own words: could a different scene deliver it?
   - Change "situations, not outcomes" so the skill no longer contradicts the glossary.
   - Have `arc-review` re-check pending Beats against the same test when revising.
   - Kind: prompt. Breaking: no. ADR: none.
   - **Multiplayer:** consequence-shaped Beats tolerate split parties and several Players pulling different ways better than event-shaped ones. Any Character's thread can deliver the consequence.
   - Cost: S.

2. **Add a pressure to each Beat.** Give each Beat an optional `pressure`: the in-World move that sets it up, naming NPC, Faction or Place handles.
   - Set it in `create_arc`, `add_beat` and `edit_beat`, return it from `arc()`, and have `builder` fill it.
   - It is DM-only like the rest of the Arc.
   - Kind: model + tool + prompt. Breaking: no (a nullable column with a migration; old Beats read as no pressure). ADR: none (stays inside ADR 0007's DM-only layer).
   - **Multiplayer:** a pressure plays out in the shared World, so every Character present perceives it, and through Beliefs it reaches only the Characters who witness or hear of it. With a split Party, the DM picks which group meets it. A second pressure, or a rumour carried to the other group, keeps everyone in the story.
   - Cost: M.

3. **Never deliver a Beat cold.** Add a steering rule to `dm.md`, or to a play-time section of `arc-review`:
   - Before a Beat lands, play its pressure, or some setup, as something the Characters see or hear.
   - Steer drifting play with pressure in the fiction (NPC urgency, escalation, rumour, a faction acting) before anything wall-like, and disguise any wall as fiction.
   - Give a detour its full due, then rebuild momentum without retconning.
   - This extends the existing "offer a hook when drift is high".
   - Kind: prompt. Breaking: no. ADR: none.
   - **Multiplayer:** the setup should reach more than one Player's Character where possible, so no Player sees a Beat arrive with no warning while another got the foreshadowing.
   - Cost: S. Stronger once 2 lands, but useful without it.

4. **Keep a steering note on the Arc.** Add an Arc-level `steering` text that holds how the DM means to reach the next pending Beat.
   - It is written in `arc-review` at End Session and whenever a Beat resolves, through a `revise_arc` op such as `edit_arc.steering`.
   - The core block shows it on the Arc line beside the drift count, so the plan survives the Session boundary, in line with "Continuity lives in the server".
   - Kind: model + tool + prompt (adds to the core block). Breaking: no. ADR: none.
   - **Multiplayer:** a single note for the whole table. It should name which Characters' threads the next push uses, so the spotlight spreads instead of always pulling the same Player.
   - Cost: S–M.

5. **Check for pre-emption at End Session.** Add a step to `arc-review`, run from `ending-a-session`, for each pending Beat whose pressure played out this Session:
   - If the consequence landed, reach the Beat.
   - If the pressure was absorbed without the consequence, revise the Beat *now* by one of three named paths, put in our own words: the Party paid for speed; the thwarted side escalates; or a new pressure aims at the same consequence soon.
   - If the pressure has not been delivered yet, leave the Beat alone.
   - This complements the existing "never revise a Beat just to make it reachable". That rule guards against forcing; this one handles being outpaced.
   - Kind: prompt. Breaking: no. ADR: none.
   - **Multiplayer:** the DM rules alone and never asks the table which Beats landed (unlike the reference), so the Arc stays hidden from every Player, including a playing Host. With several Players, pre-emption is more likely, because more Characters can act on a threat at once. The "escalate" path should not single out the one Player who acted.
   - Cost: S. Sharper with 2.

6. **Log revisions with reasons.**
   - Make `revise_arc` take a `reason`, plus an optional path from candidate 5, and store it on the `arc_revised` Event.
   - Have `arc()` return the current Arc's recent revisions, and `arc(history: true)` past Arcs' revisions, so `arc-review` and `builder` see why the plan bent.
   - Kind: tool + prompt (no schema change; the Event data already stores ops). Breaking: yes for the tool input if `reason` is required (prompts and the fake DM scripts must pass it). ADR: none.
   - **Multiplayer:** the log is DM-only and its Events take the DM-only Audience, as today. No Player sees it.
   - Cost: S.

7. **Give Arcs a dramatic spine, scaled by Length.**
   - In `arc-building`, ask medium and long Arcs for an Act-level turn in the middle (what the Party thought they were doing changes) and an earned setback before the final Act, rooted in the World's logic.
   - A short Arc may fold these together, and a one-shot's single Act needs neither.
   - `arc-review` escalates pressure when the turn is overdue, judged by story progress (for example, the Arc's other Beats are reached), not by Session count.
   - Optional: a `role` tag on Beats (such as `turn` or `setback`) so the core block or `arc-review` can check for them.
   - Kind: prompt (or model + prompt with the tag). Breaking: no. ADR: none. It does not reopen Length's definition, provided no Session counts are introduced.
   - **Multiplayer:** the setback should cost the Party, not one Character, unless that Character's Player has opted into it through their backstory. Players don't consent to it individually, so it must come out of the fiction and be visible coming.
   - Cost: S (prompt) or M (tag).

8. **Add a theme, and commit to the shape of the resolution.**
   - Add `theme` to the Arc: one line on what the story means.
   - State in `arc-building` that `resolution` is the shape of the ending, not a list of events.
   - Add a play-time question to `dm.md` or `arc-review`: does this scene move toward the resolution or away from it?
   - Kind: model + tool + prompt (or prompt only if the theme goes into `premise`). Breaking: no (nullable column). ADR: none.
   - **Multiplayer:** a theme gives several Players' different goals a common axis, which helps the DM weigh competing Declarations without favouring one Player.
   - Cost: S–M.

9. **Record how each Arc actually ended, and build the next Arc from it.**
   - On conclusion or retirement, store an `outcome`: a few lines of how the Arc actually resolved, kept separate from the intended `resolution`.
   - It could be passed with the final `resolve_beat` or written in `arc-review`.
   - `arc(history: true)` returns it.
   - In `arc-building`, have later Arcs start from the last Arc's actual outcome as the new status quo, ask the consequence questions (in our words: what did winning create, cost, leave unresolved or neglect?), and choose a distinct theme for the same World.
   - Kind: model + tool + prompt. Breaking: no if `outcome` is optional, mildly yes if the final `resolve_beat` must carry it. ADR: none.
   - **Multiplayer:** the outcome should record what each Character did and lost, so the next Arc has hooks for every Player, including one who joined late.
   - Cost: M.

10. **Track off-screen moves between Sessions.** At End Session, for each Faction or antagonist tied to a pending Beat's pressure, decide what they did off-screen and record it as Facts (and Beliefs where Characters would hear of it).
    - Use those moves as the next Session's pressure and openings.
    - Shared with #434 and #431, so decide it there or here, not twice.
    - Kind: prompt (possibly a tool later). Breaking: no. ADR: none, since it uses the existing World and Knowledge layers.
    - **Multiplayer:** off-screen moves give Players who missed a Session a visible "the world moved" cue, and the recap can carry it through Beliefs, not through the Arc.
    - Cost: S.

11. **Check pending Beats at Session opening.** In `session-opening`, after reading the core block, scan the current Act's pending Beats against the last summary. Resolve any that play already established before the first Narration.
    - This is our counterpart to the reference's stale-pointer check. It catches Beats missed when a Session ended abruptly without End Session.
    - Kind: prompt. Breaking: no. ADR: none.
    - **Multiplayer:** none beyond the general rule. Do it before any Player's Declaration is answered, so all Players start from the same Arc state.
    - Cost: S.

Suggested dependency notes for #438:

- 5 is sharpest after 2.
- 4 and 6 both extend `revise_arc`, so they ship most cheaply together.
- 9's next-Arc guidance builds on 8's theme.
- 10 overlaps with sibling tickets and should be decided once.
