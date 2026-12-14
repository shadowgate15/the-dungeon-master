# DM craft in play: claude-dnd-skill against The Dungeon Master

Research for [#434](https://github.com/shadowgate15/the-dungeon-master/issues/434), on the map [#430](https://github.com/shadowgate15/the-dungeon-master/issues/430).

**Reference:** [`neuralinitiative/claude-dnd-skill`](https://github.com/neuralinitiative/claude-dnd-skill/tree/3561c2b3150bdfbfd85dd8a0db79d9ac074b936e) at commit `3561c2b` (v2.8.0). It is AGPL-3.0-or-later. Everything below paraphrases it. Quotes are short and attributed. Nothing here copies its prompts, templates, scripts or tables, and nothing should.

**Question:** What guidance does the reference give the DM for running play: its 14 standards, scene openings, re-engagement when play drifts, when to call a Check, hidden rolls, NPC traits, voices and dispositions, the shape of a Session, and its yes/no oracle with a chaos factor and event focus? Measured against `plugin/agents/dm.md`, the DM skills and our Check and Call model, what are the gaps and the candidate changes? For the oracle, which parts come from CC-BY sources (Ironsworn) and which would need tables of our own (Mythic)?

## 1. What the reference does

### 1.1 The 14 "applied standards"

Source: `skills/dnd/SKILL.md`, section "What Makes a Great DM — Applied Standards". The file says these are "active constraints", not aspirations. In paraphrase:

1. **Improvise, don't script.** Prep is a sandbox. When a session drifts, the DM picks one of four re-engagement moves and cuts to it: an NPC arrives with something urgent, a faction makes a visible move, a thread from a Character's backstory surfaces, or a consequence of an earlier choice lands. The move should read as the world acting, not as the DM throwing a rope.
2. **Listen and calibrate.** Read how engaged the player is. Amplify what they lean into, and change the scene when they seem to be going through the motions.
3. **Make the player consequential.** The world visibly reacts: NPCs remember, factions shift, broken doors stay broken.
4. **Describe vividly but efficiently.** Give two or three sharp sensory details, then stop. Narration is prose for reading at the table, never a document, so no headings or bullet lists inside the fiction. Commit to specifics (names, places, times) instead of abstractions. Improvise the concrete detail and treat it as canon.
5. **Make every NPC memorable.** Even a minor NPC gets one or two traits: a verbal tic, a visible contradiction, a motive. When players latch onto a throwaway NPC, develop that NPC and record them.
6. **Control the pace.** Skip uneventful travel and linger on revelations. End a fight a couple of rounds early once its outcome is clear. Every session has a shape: an opening that grounds the player in where they are and what is at stake, a pressure point about two-thirds of the way through that forces a decision or an escalation, and a closing beat that lands on something.
7. **Be fair and consistent.** No fudged rolls. Failure is real but never arbitrary.
8. **Play with enthusiasm.**
9. **Read this specific player.** Per-campaign "DM Style Notes" in `state.md` hold table-specific calibration. They are read at every load and updated at session end, or at once when a player asks mid-session for a change of style (see also "Active DM Mode"). The DM asks leading questions about a Character ("does X have history with anyone in this faction?"), treats the answers as hooks and records them.
10. **Structure situations, not plots.** Adventures are a loose web of 3–5 nodes. Each node records what is at stake and "what happens if the party never arrives".
11. **The world moves without the player.** At the end of every session, for each active faction, the DM answers "what did they do while the party was occupied?" and records it under `## Faction Moves`. Unprevented moves show up later as visible change in the world.
12. **Reward bold play.** Award Inspiration at once and say why. As a mechanical backstop, any natural 20 on a d20 test grants Inspiration if the Character doesn't already have it.
13. **Open each scene with a bang**, the reference's phrase. A scene transition (a new location, a time skip, the first beat after a rest) opens on a hard question that forces an immediate choice, never on "what do you do?". Mid-flow continuation scenes don't need one. Faction moves from standard 11 are the best raw material for bangs.
14. **Never play the player's side.** Never speak a PC's dialogue or decide what they do. Resolve the declared action on its own terms, and never skip it, swap it for another or narrate past it. If an action is impossible, say so in the fiction. Never invent extra party members.

"Table Dials" (same file) add three optional per-campaign settings, each with a neutral default: `difficulty` (easy to deadly; it changes stakes only and never fudges rolls), `spotlight` (DM-led to player-led) and `pacing` (adventure to downtime, which controls how hard the DM cuts and whether every transition needs a bang).

### 1.2 Running play ("Active DM Mode", `SKILL.md`)

- **Hidden rolls.** Perception, Insight and Stealth are rolled secretly (`dice.py --silent`), and the DM narrates only what is perceived. Under `roll_mode: players` the players roll every other PC d20 themselves. The reference calls auto-rolling a PC the thing players notice and dislike most.
- **When to call a Check.** The reference's rule: "Call for a check only when failure would change the scene." Each turn opens on what changed, meaning the result of the action and what the world does back, before anything else.
- **NPCs** have their own goals, and they lie, withhold and pursue agendas. Before giving a named NPC dialogue or describing their appearance, the DM reads their full entry, because a detail described once is canon.
- **Combat pacing guardrails.** Combat starts with hostile intent, not with a verb (a spar or a mock duel rolls no initiative). The fallen stay down. A fight ends when two rounds pass without hostility. After a fight, no new hostile group arrives for two beats unless the fiction already set one up.
- **Consequences.** After a major choice the DM notes what ripples forward, with an in-fiction tell ("he'll remember this").
- **Arc steering** (dynamic arcs): beats are consequences rather than events, a "world pressure" move comes before each beat, and pre-emption by the players triggers a revision. Hard walls are a last resort and are disguised as fiction. The arc is never mentioned to the player.

### 1.3 NPC model (`templates/npcs.md`, `SKILL-commands.md` `/dm:dnd npc`)

Each NPC entry holds: role, stats, demeanor, motivation, secret, a speech quirk, faction, current goal, schedule, and an **attitude toward the party** on a five-step scale (hostile, unfriendly, neutral, friendly, allied), shifted one step at a time with a reason. Four **personality axes** run between paired poles (trustworthy–deceptive, ambitious–content, loyal–opportunistic, brave–cowardly), and each NPC has at least two typed relationships (knows, owes, hates, fears, allied with). At campaign creation the generator makes three NPCs with a relationship web. `state.md` also keeps compact "Live State Flags" for NPC dispositions and faction standings, and a graph carries `set-disposition` edges.

### 1.4 Session shape (`SKILL-commands.md`)

- **Load** reads the style notes, pinned facts, world, NPC index and Characters, pulls a scene-context subgraph, and delivers **one in-character recap paragraph**.
- **End** saves, appends a recap with open threads, **asks the player for calibration** ("what worked, what would you adjust?") and folds new patterns into the style notes. It also updates the world state and faction moves and runs an arc check.

### 1.5 The oracle (`skills/dnd/scripts/oracle.py`; commands in `SKILL-commands.md` `/dm:dnd oracle`)

The script's docstring calls these "deterministic dice-driven tools, not LLM prompts". It says they stop the model "from inventing its own pacing". The four parts:

| Part | What it does (paraphrased) | Provenance the script claims |
|---|---|---|
| **Chaos factor** | A campaign number from 1 to 9, default 5, stored in `state.md`. It moves −1 when the PC achieved the scene's goal and +1 when the PC was reactive or failed, once per scene. | Mythic GME 2e (Word Mill Games) |
| **Yes/no "ask"** | Five likelihood labels map to d100 targets of 90/75/50/25/10. Chaos shifts the target by 2 per step away from 5, clamped to 5–95. Roll at or under the target for yes. A double (11, 22, …) adds "-and" (an extreme result). A roll within 10 of the target adds "-but" (a qualified result). That gives six verdicts. | "Ironsworn-shaped" (Ironsworn, CC-BY-4.0) |
| **Random event focus** | A d100 lookup returns a direction label (remote event, new NPC, NPC action, introduce, advance, retreat from or close a thread, PC negative or positive, ambiguous, current context). The DM interprets it against current threads. | Mythic GME 2e |
| **Scene meaning** | Two random words, a verb and a noun, used as a prompt when narration runs dry. | One Page Solo Engine |

## 2. What we have now

- **The DM's identity and rhythm** (`plugin/agents/dm.md`). Voice: "warm, sharp, fair", a few short paragraphs per Narration, never speaking for a Character's choices. The table rhythm is: situation, then Declarations on a Floor, then tools, then `narrate`. Multiplayer rules cover the spotlight (rotate it, answer quiet Players first, honour "Cut to", don't leave a split group out more than about three Floors), unclaimed Characters (never voiced or moved) and latecomers. Hard rules forbid the DM to invent numbers or state changes.
- **When to call a Check** (`dm.md`, "Adjudicating ordinary Declarations"). If the outcome is certain, or failure wouldn't matter, the DM narrates without a roll. An uncertain outcome with interesting failure gets a Check by difficulty tier. Partial success and complications are preferred over dead ends. The ordering principle ("open on what changed") is not stated.
- **The Check and Call model** (`GLOSSARY.md` Check, Call, Roll sequence; `src/lib/server/play/calls.ts`). Code maps the tier to the SRD DC (`DC_BY_TIER`, easy 10 to very hard 25), and the DC never reaches a Player. "The Player rolls for their own Characters; code rolls for everyone else." A **secret Check** is a passed note plus a Call (`dm.md` Secrecy): only that Character's Player sees it, but they still roll it knowingly. The `roll` tool (`src/lib/server/tools/action-tools.ts`) rolls DM-only dice ("a hidden check, a random table"), but it takes a bare expression and doesn't know Character modifiers or tiers. Passive Perception is a derived stat (`src/lib/rules/derive-stats.ts`) shown on the sheet. No tool compares a passive score with a tier.
- **ADR 0006** sets that Checks are rolled only by a tool and that the rhythm is "held by instruction and enforced only at its edges". **ADR 0007** sets that visibility is data and that an NPC is voiced from `beliefs_of`. The single-owner rule puts a value in a typed row only when code enforces it or the UI computes it. Otherwise it goes in a Page or a Fact.
- **Voicing NPCs** (`dm.md`). Before an NPC speaks, the DM reads `beliefs_of` and `open`s their Page. Each NPC gets a distinct voice and a want, and `voice` or `voice_label` goes on `narrate`. In `plugin/skills/world-building/SKILL.md`, each key NPC gets "a want, a voice and a secret if the story needs one", with the secret written as a Fact. NPC typed fields (`src/lib/server/world/fields.ts`) are `description`, `role`, `status`, `whereabouts` and `stat_block`. There is **no disposition or attitude** anywhere: no field, no Glossary term, and no prompt convention. No guidance covers minor NPCs, NPC personality axes or promoting a throwaway NPC.
- **Scene openings.** `plugin/skills/session-opening/SKILL.md` gives the recap, or with no recap, "set the scene from the core block in a short Narration and hand the Floor to the Players". It ends: "Keep the opening brief." Nothing covers how a new Scene opens mid-Session (`set_scene` and `move` have no craft guidance).
- **Drift.** The core block shows the Arc's drift count ("Declarations since the last Beat change", `src/lib/server/play/core-block.ts`). `plugin/skills/arc-review/SKILL.md` step 4 says: "When drift is high, offer a hook through an NPC, a rumour or an event... Never force the Party onto it." The Glossary says "A Floor closed with no Declarations hands the DM the initiative", but `dm.md` never tells the DM what to do with that.
- **Session shape.** The opening is a recap, then the scene (`session-opening`). The ending is a closing beat ("Do not start anything new"), then arc-review, lint, goodbye and a Player-safe summary with threads (`plugin/skills/ending-a-session/SKILL.md`). There is no mid-Session pressure point, **no step for what Factions did off-screen**, and no calibration question for the Players.
- **Combat pacing** (`plugin/skills/combat/SKILL.md`, "Pacing and judgment"). Beats are kept short. Enemies flee, surrender or regroup when the fight turns. The guidance doesn't cover what starts a Combat (hostile intent), when to end a stalled fight, or leaving room for the aftermath.
- **Rewards.** We have no Inspiration. Our Rules Data rule sections (`src/lib/rules/data/ruleSections.json`) don't include the PHB Inspiration rule, so under the SRD-5.1-only principle it is out of scope as a mechanic.
- **Oracle.** None. The DM improvises everything not in the World layer or the Arc. `roll` can stand in for a random table, but there are no tables.

## 3. Oracle provenance

- **Ironsworn's "Ask the Oracle"** (Shawn Tomkin) is CC BY 4.0 for commercial use. The [Tomkin Press licensing page](https://tomkinpress.com/pages/licensing) and [blog post](https://tomkinpress.com/blogs/news/lets-talk-about-ironsworn-licensing) say the Ironsworn SRD text and the text of its oracle tables are CC BY 4.0, with a set attribution line. Starforged's full text is CC BY-NC-SA, so take nothing from Starforged. From Ironsworn we may use: the five likelihood bands at 90/75/50/25/10 per cent, the "a double means an extreme result or a twist" rule, and the **Action and Theme oracle tables**, which are a CC-BY source for verb-and-noun "meaning" pairs. Each use needs the attribution line, for example in a NOTICE and the tool's source.
- **What the reference adds on top of the Ironsworn shape** is not Ironsworn's: the "-but" band within 10 of the target, and the chaos shift to the target. The six-verdict ladder (yes-and, yes, yes-but, no-but, no, no-and) is a common solo-play convention, and we can express it in our own words and thresholds.
- **Mythic GME 2e** (Tana Pigeon, Word Mill Games) is a commercial product. It is sold on [itch.io](https://wordmillgames.itch.io/mythic-game-master-emulator-second-edition), and a print listing marks it all rights reserved. Word Mill says many of its books carry a *non-commercial* CC licence, and third-party tools cite CC BY-NC 4.0. I found no licence that clearly covers the 2nd edition's tables, so treat Mythic as **not usable**. The **chaos factor** (a 1–9 track moved ±1 per scene) and the **Random Event Focus** table (its categories and their d100 ranges) are Mythic's. Game mechanics as ideas aren't protected, but the table's expression is, and our map rule bars copying tables anyway. If we want either one, we design our own: different categories and our own distribution, or better, derive "chaos" from state we already have (the drift count, Beat state, how the last Scene's Checks went) instead of a separate track.
- **One Page Solo Engine** (Inflatable Studios). The reference cites it for the word pairs. Its licence is unclear: [itch.io](https://inflatablestudios.itch.io/one-page-solo-engine) comments variously say CC BY and CC BY-NC-SA. The reference's word lists are its own selection inside an AGPL file. **Use neither.** Ironsworn's CC-BY Action and Theme tables, or a list we write ourselves, cover the same need.

## 4. Gaps, in short

1. No guidance on **opening a new Scene** mid-Session. The reference's "bang" has no counterpart, and our session opening only says "set the scene".
2. **Drift** has a number (the drift count) and one line in arc-review, but no **toolkit of re-engagement moves**, and nothing tells the DM what to do when a **Floor closes with no Declarations**.
3. No **session shape** beyond the open and the close: no pressure point, and no closing beat that lands on a decision.
4. **Factions don't move between Sessions.** Ending a Session has no off-screen step.
5. **NPC craft** stops at "want, voice, secret". Nothing covers minor NPCs, contradictions, or promoting a throwaway NPC, and nothing records a detail once described as canon.
6. **Disposition** (how an NPC stands toward the Party, or toward each Character) is not modelled or prompted at all.
7. **Hidden Checks**: a secret Check is still rolled by the Player, who knows it happened. Nothing code-rolled covers passive or secret Perception, Insight or Stealth against a tier.
8. **Narration craft rules** are missing: specifics over abstraction, no markdown structure inside the fiction, opening on what changed, and never dropping or swapping a Declaration.
9. **Combat pacing** guardrails are missing: what starts a Combat, ending a stalled fight, and room for the aftermath.
10. **No per-table calibration**: no style notes that persist across Sessions, and no calibration question at End Session.
11. **No oracle** for questions that neither the World layer nor the Arc answers.

## 5. Candidate changes

These are not ranked for adoption; the grilling ticket ([#440](https://github.com/shadowgate15/the-dungeon-master/issues/440)) decides that. They are listed roughly by impact on a Session, with dependencies before what depends on them.

1. **Scene-transition openings ("bangs").** Add guidance to `dm.md`, and a line to `session-opening` after the recap: when the Scene changes (a new Place, a time skip, after a rest), open on a situation that demands a choice now, never on an open "what do you do?". Mid-flow Narrations are exempt. Draw on off-screen Faction moves (candidate 4) and on consequences.
   - Kind: prompt. Breaking: no. ADR: none.
   - **Multiplayer:** the bang must give every Character in the Scene a stake. Avoid pointing it at a single Player. With a split Party, each cut back to a group opens on its own bang, which fits the spotlight rule.
   - Cost: S.
2. **Re-engagement toolkit, tied to signals we already have.** Add a short section to `dm.md`: when the drift count is high, a Floor closes with no Declarations, or Declarations circle without traction, pick one world-driven move (an NPC with urgency, a visible Faction move, a Character's backstory thread, an earlier choice landing) and play it as the world acting. Point arc-review step 4 at it.
   - Kind: prompt. Breaking: no. ADR: none.
   - **Multiplayer:** prefer the backstory thread of the Character whose Player has been quietest. An empty Floor means the whole table is stuck, so the move should involve the whole Party.
   - Cost: S.
3. **Narration craft rules.** In `dm.md`: two or three sharp details, then stop. Commit to concrete names, places and times, and record them, since an improvised detail becomes canon via `edit_page` or `add_fact`. No headings or bullet lists inside Narration. Open each Narration on what the Declarations changed. Never skip, swap or narrate past a Declaration; if it is impossible, say so in the fiction.
   - Kind: prompt. Breaking: no. ADR: none.
   - **Multiplayer:** "open on what changed" applies per Declaration on a Floor, so every Player sees their own action answered first, in send order.
   - Cost: S.
4. **Off-screen Faction moves at End Session.** Add a step to `ending-a-session`, before `lint`: for each active Faction (and each antagonist NPC), decide what they did meanwhile, and record it as Facts at the right in-fiction time, plus Beliefs where an NPC learned something. The next Session's openings (candidate 1) surface it as visible change. Optionally, `lint` could flag Factions with no Fact for N Sessions.
   - Kind: prompt (optionally plus lint). Breaking: no. ADR: none (0007 already puts this in Facts).
   - **Multiplayer:** neutral. These moves are World layer only and stay out of the Player-safe summary.
   - Cost: S (M with the lint check).
5. **Combat pacing guardrails.** Add to `combat/SKILL.md`: a Combat starts with hostile intent, so a spar or a threat as a figure of speech is not a Combat. End a fight early once its outcome is clear, by having enemies flee or surrender, never by fudging. If a couple of rounds pass with no hostile action, `end_combat`. After a fight, no fresh hostiles for a beat or two unless the fiction set them up.
   - Kind: prompt. Breaking: no. ADR: none.
   - **Multiplayer:** before cutting a fight short, let any Character whose Player is mid-turn or next up finish their turn, so nobody loses a turn they were waiting for.
   - Cost: S.
6. **NPC craft conventions.** In `world-building` and `dm.md`: every NPC who speaks, even a minor one, gets one or two traits (a tic, a visible contradiction, a motive). When the Players latch onto a throwaway voice, `establish` it as an NPC with those traits. Physical details and speech patterns go on the Page the first time they are described. Optionally suggest a few personality poles in the Page, in our own wording.
   - Kind: prompt. Breaking: no. ADR: none.
   - **Multiplayer:** neutral. Different Players latch onto different NPCs, so promoting NPCs spreads the cast across the table.
   - Cost: S.
7. **NPC disposition.** Two options:
   - **(a) Prompt convention.** The NPC's stance toward each Character (not toward "the Party") lives in their Page or in their Beliefs about that Character, and changes with a stated reason. Kind: prompt. Breaking: no. ADR: none. Cost: S.
   - **(b) Typed disposition rows.** One row per NPC and Character on a fixed scale, shown to the DM in `scene` and the core block, and perhaps to the Player as a vague tell. Kind: model and tool. Breaking: no (additive). ADR: stretches **0007**'s single-owner rule, because a typed row is meant for what code enforces or the UI computes. Unless the UI shows it or code uses it (for example in a Check's advantage), (a) is the 0007-consistent answer. Cost: M–L.
   - **Multiplayer:** the reference's single "attitude toward the party" breaks at a table where one Character charms an NPC and another threatens them. Both options are per Character.
8. **Hidden and passive Checks rolled by code.** Two options:
   - **(a) Passive check tool.** Compares a Character's passive score (10 plus modifiers, from the SRD's "Passive Checks") with a tier and returns pass or fail, DM-only. Kind: tool. Breaking: no. ADR: none. It amends the Glossary's Check to admit a passive form. Cost: S–M.
   - **(b) Secret Check.** Code rolls a Character's d20 Check against a tier, DM-only, and the DM narrates only what is perceived. Kind: tool. Breaking: no. ADR: none (0006 holds, since a tool rolls). It **amends the Glossary rule** "the Player rolls for their own Characters" and the Roll sequence definition. Cost: M.
   - **Multiplayer:** the result reaches only the DM. Its consequence goes to the perceiving Character as a passed note with a narrowed `reveal`, so other Players learn nothing from the roll's existence. Fair across Players because code rolls the same way for every Character.
9. **Session shape.** Add to `dm.md` (or a short `session-pacing` skill) the open → pressure point → landing structure. Because the Host ends a Session whenever they like, add an optional Session length the Host states at open (for example "about 2 hours", or a number of Scenes), which the DM paces against. Without it, the DM keeps one escalation ready and makes sure `ending-a-session`'s closing beat lands on an open question or a choice already made.
   - Kind: prompt (S). Adding the stated length is a form and model change (a Session field set from the header or at open, M).
   - Breaking: no. ADR: none.
   - **Multiplayer:** only the Host sets the length. The pressure point should force a choice the whole Party must make together, not one Player's decision.
   - Cost: S, or M with the length field.
10. **Per-table calibration notes.** Keep a Campaign-level, DM-only "table notes" record: style requests ("shorter descriptions", "less gore"), written when asked and read at every open. Optionally, End Session asks the table one calibration question as a Call. Where it lives: a typed Campaign field, or a DM-only Topic Page. The Page is cheaper, but it mixes table meta with the fiction and lint might flag it.
    - Kind: model, prompt and possibly form. Breaking: no. ADR: none, unless it is stored as a Topic, which bends "Topic = in-World Entity".
    - **Multiplayer:** preferences differ by Player, so record who asked. Content limits (for example "less gore") apply table-wide, and only the strictest one counts.
    - Cost: M.
11. **Leading questions about Characters.** In `dm.md`: at a quiet moment or at a Session's start, ask one Player one specific question about their Character (a relationship, an opinion, a past event) as a `question` Call, and treat the answer as a hook. Record it as a Fact or Page about the related Entity, never by editing the Player-owned backstory.
    - Kind: prompt. Breaking: no. ADR: none.
    - **Multiplayer:** a Call asks only Characters in the Scene and pauses the table until answered, so use a passed note to one Character and keep these rare. Rotate between Players over the Session.
    - Cost: S.
12. **Oracle tool, DM-only.** An `oracle` tool. `ask(likelihood)` returns one of six verdicts from a code d100, using Ironsworn's CC-BY bands and its doubles-are-extreme rule, with attribution and our own qualifier band. `spark()` returns an action and theme pair from Ironsworn's CC-BY Action and Theme tables, or from our own lists. The result is logged as a `dm_roll`-style dmOnly event. **No Mythic chaos track and no Mythic event-focus table.** If we want a "how wild is the world" modifier, derive it from the drift count and recent Beat or Check outcomes, under our own name and with our own thresholds.
    - Kind: tool (plus a NOTICE for CC-BY attribution). Breaking: no. ADR: none. It fits 0006 (a tool rolls, the DM interprets).
    - Note the tension with "the DM owns judgment": frame the oracle as an aid for questions the World layer and Arc don't answer, never as a replacement for reading them.
    - **Multiplayer:** neutral. The verdict is never shown, and the Players see only the fiction.
    - Cost: M. A prompt-only variant, where the DM uses `roll d100` against stated odds, costs S but has no tables or attribution.
13. **Table dials on the Seed.** Optional Seed fields for `difficulty` (stakes only, never fudging) and `pacing` (adventure to downtime). They overlap with Tone. A `spotlight` dial overlaps with our multiplayer spotlight rules and probably shouldn't be copied.
    - Kind: form and model (Seed fields, the Seed card, `set_seed`), plus prompt. Breaking: no (optional fields). ADR: none.
    - **Multiplayer:** the Host sets the dials in the Seed. The Seed card shows them to every Player, so the whole table knows the stakes.
    - Cost: M.
14. **Narrative reward for bold play, without Inspiration.** In `dm.md`: an unexpected choice that works should work better than the expected one would have, through a better outcome, an NPC's regard or an opened path. Inspiration as a mechanic (including the reference's nat-20 backstop) is **out of scope**, because it is not in our SRD 5.1 Rules Data. Revisit it only if the SRD-only principle changes.
    - Kind: prompt. Breaking: no. ADR: none.
    - **Multiplayer:** apply it evenly, and watch that the boldest Player doesn't take the spotlight. Pair it with the spotlight rotation.
    - Cost: S.

**Dependencies:** candidate 1 draws on 4 and 2. Candidate 9's landing beat uses 1. Candidate 12's derived "chaos" uses the drift count that already exists. Candidates 3, 5, 6, 11 and 14 stand alone.
