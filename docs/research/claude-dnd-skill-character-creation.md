# Research: Character creation in claude-dnd-skill

Ticket: #433, on the map #430 ("Map: Lessons from claude-dnd-skill").

Reference: [`neuralinitiative/claude-dnd-skill`](https://github.com/neuralinitiative/claude-dnd-skill/tree/3561c2b3150bdfbfd85dd8a0db79d9ac074b936e) at commit `3561c2b` (v2.8.0), AGPL-3.0-or-later. Everything below about the reference is paraphrased; paths are at that commit. Nothing here is copied into prompts, forms or data.

## Question

How does the reference create a Character (the step-by-step and "describe it" paths, legality validation, the Character pillar instead of traits, ideals, bonds and flaws, Active hooks, the story tie-in step after creation)? Against our Character creation wizard, Character draft, the DM's `set_draft_fields` and the character schema, what are the gaps and candidate changes?

## What the reference does

All of it lives in one command procedure, `/dm:dnd character new`, in `skills/dnd/SKILL-commands.md` (lines 529–577), plus the sheet template `skills/dnd/templates/character-sheet.md`. The model runs the procedure in chat; Python scripts do the arithmetic.

### Two build paths

- The command opens by asking which path the player wants: **Step by step** (the default when the question is dismissed) or **Describe it** (`SKILL-commands.md` 539–543). Both end in the same sheet, the same checks and the same write steps; only the way choices are gathered differs.
- **Step by step** (steps 1–10, lines 557–577): name, race (or species in 2024), class and background; the one-sentence "what should the DM know" question (see the pillar below); roll or point buy; the race-bonus and secondary-stat calculation by `scripts/character.py calc`; fighting style and spells; starting equipment; write the sheet; tie the Character into the story; copy to a cross-campaign roster; fetch non-SRD spell text.
- **Describe it** (step 0, lines 545–553): the player answers one open question about who the Character is, how they fight or solve problems and where they come from. The model then:
  1. derives a whole build from the prose: class (and subclass where the level allows), race, background, which two or three abilities the concept leans on, granted proficiencies, fighting style or starting spells, and a one-line pillar. Where the prose is silent it picks the most fitting legal option and labels it as its choice, not as a fact; it never contradicts the prose.
  2. checks legality before showing anything: options exist, the ability method is legal, the ability increase comes from the right source for the ruleset, proficiencies are really granted by the class and background, spells and features exist at that level. An illegal concept becomes the closest legal equivalent, and the model says so.
  3. shows the full derived build once, with the pillar and the sentence it came from, and asks the player to confirm or change anything in prose; it re-checks after each change.
  4. joins the step-by-step flow at the ability-score step, re-using the derived priorities and asking only for real gaps.
- The changelog calls it "Model-driven; no new scripts or infra" (`CHANGELOG.md` line 537). Legality in the describe path is a prompt instruction, not code: the only code checks are `character.py calc` (race or background bonuses, refusing an unknown race) and `ability-scores.py pointbuy --check`.

### Ability scores

`scripts/ability-scores.py` rolls **three** sets of 4d6-drop-lowest and lets the player pick one and assign it, or validates a point-buy spend. There is no standard array.

### The Character pillar instead of traits, ideals, bonds and flaws

- The sheet has no personality-trait, ideal, bond or flaw fields. It has a `## Character Pillar` section (`templates/character-sheet.md` lines 8–13) with three lines: the player's raw sentence, a **derived pillar** (exactly one of Bond, Flaw, Ideal or Goal, as a one-statement distillation), and **Active hooks**. A free-form `## Backstory & Notes` section closes the sheet.
- Step 2 asks one question: in a sentence, what should the DM know about this Character (`SKILL-commands.md` 560–563). If answered, the model derives one pillar of whichever type fits best and keeps both the sentence and the pillar. If skipped, the section stays blank: the model must not invent one and must not ask again.
- The pillar is the only narrative input the procedure insists on; everything else on the sheet is mechanics.

### Active hooks and the story tie-in step

- Step 8 (`SKILL-commands.md` 571), added in the release described at `CHANGELOG.md` 71–74: after the Character is written and added to the party line, the model reads the world file (adventure nodes, factions, NPCs) and picks **one** thread that connects to the Character's pillar, background or class: someone who knows them, a faction that wants what they have, a place their past runs through. It writes that thread as one line under **Active hooks**, adds it to the campaign's open threads, and makes it surface in the Character's first session.
- The thread is a connection in the world, not a new fact about the Character: it must not contradict what the player wrote, and with no pillar it builds from background and class alone. The procedure's reason, in its own words: "A character the story never reaches for drifts through the campaign as a passenger."
- The template asks for Active hooks to be updated each session with how the DM is using the pillar in play (`character-sheet.md` line 11). In play, one of the DM's tools for a flagging session is cutting to a backstory thread (`SKILL.md` line 78).

### Other steps

- A name-uniqueness check against a cross-campaign name registry (`scripts/name_registry.py`), warning when a name echoes another character's first name.
- A cross-campaign roster copy and import. Both are out of scope for this map (#430, "Out of scope").

## What we have now

### The wizard and the draft

- The **Character creation wizard** (GLOSSARY "Character creation"; `src/lib/character/PartyWizard.svelte`, `WizardShell.svelte`) is the only build path. Its steps are registered in `src/lib/character/steps.ts`: Concept, Ability scores, Skills & features, Equipment, Spells (only for classes that cast at level 1), Review. Concept must be valid before later steps open; Review opens when all others are valid.
- **Concept** (`ConceptStep.svelte`) holds name, race, subrace, class, subclass, background, alignment and six free-text fields: appearance, personality traits, ideal, bond, flaw and backstory. Only the name and the structural picks are required (`validateConcept` in `steps.ts`); the six text fields are optional with length limits (`LIMITS` in `src/lib/character/draft.ts`: 500 each, backstory 2000).
- The **Character draft** (`CharacterDraft` in `draft.ts`; table `character_draft` in `src/lib/server/db/schema.ts`) stores the whole wizard state as JSON with its step, a version and `dmFields` (the fields last written by the DM, shown as "✎ DM"). `reconcile` clears picks that no longer fit after any edit and reports why.
- **Legality is code, not prompt.** The resolver (`#lib/rules/resolver.ts`) and each step's validator decide what is legal from Rules Data; `src/lib/server/character/service.ts` checks again on save. The SRD limits the space: one subclass per class (auto-selected by `reconcile`), Acolyte or a **Custom background** (GLOSSARY), level 1 only.
- **Ability Score Method** (GLOSSARY; `src/lib/character/ability-scores.ts`): standard array, point buy or rolling. Rolling makes one **Rolled set**; a reroll replaces it. The Player chooses the method; the DM may only arrange values.
- The saved **Character** (table `character`, `schema.ts` lines 150–220) keeps `appearance`, `personality`, `ideal`, `bond`, `flaw`, `backstory` and the Player's `notes` as nullable text. There is no pillar, no "for the DM" field and no record of hooks.

### The DM's part in creation

- `plugin/agents/dm.md`, the paragraph before "The table": before Begin, Players may write in the creation pane (`src/lib/creation/DmConversation.svelte`, one `conversation_message` list per Campaign); the DM answers with `reply`, and may fill Seed fields with `set_seed` and draft fields with `set_draft_fields`, finding drafts with `creation_state` and reading one with `draft`. It must never choose an Ability Score Method or invent ability values. ADR 0006 (superseding ADR 0001) keeps the DM writing form fields only when a Player asks.
- `set_draft_fields` (`src/lib/server/tools/creation-tools.ts`) accepts the Concept fields, the custom background text and `baseScores` (an arrangement only). It refuses unknown slugs, over-long text, the method and the rolls, and any field that `reconcile` would clear ("does not fit the rest of the draft"). It **cannot** set Feature choices (`picks`), equipment choices or class spells, so the DM cannot carry a Character past Concept and Ability scores. Its result returns the new version and `notices`, not which steps are still invalid.
- There is no "describe it" entry point in the wizard. A Player can type a concept into the shared creation pane and ask the DM to fill the draft, but nothing in `dm.md` tells the DM how to turn a description into picks, what to leave to the Player, or how to flag its own choices.

### How the story uses the Character

- `builder` (`plugin/agents/builder.md`, "At Begin" step 1) reads the Party with the `party` tool, which returns name, level, race, class, background, alignment, appearance, personality, ideal, bond, flaw and backstory, and treats backstories, bonds and flaws as its best material.
- `plugin/skills/world-building/SKILL.md` step 1: pick one or two hooks per Character from their backstory, bond or flaw (a person, a place, a debt, a rival); step 4: one or two NPCs tied to a Character's hook. `plugin/skills/arc-building/SKILL.md` step 2: at least one Beat should touch a Character's backstory, bond or flaw.
- A Character who joins after Begin: `dm.md` ("Hard rules") loads `arc-review` on the next turn, whose step 3 gives the new Character at least one pending Beat tied to their backstory, bond or flaw (`plugin/skills/arc-review/SKILL.md`). There is no step that puts a connection into the **World** (an NPC who knows them) or gives the Character **Beliefs** about it, and nothing makes the thread surface in their first Session beyond `dm.md`'s "Latecomers" line.
- Nothing records which hook belongs to which Character, so later Sessions cannot see whether a Character's thread has been touched. Beats name no Characters. `ending-a-session` lists open Threads the Characters know about, but not per Character.
- When all of backstory, bond and flaw are empty, no prompt says what to do: `world-building` assumes material exists, and nothing forbids inventing facts about the Character.

## Gaps

1. **No describe-it path.** A Player who would rather say who the Character is in a sentence has no guided route; the DM has no instructions for it and its tool cannot fill most of the draft (Feature choices, equipment, spells).
2. **Legality is already ours, and stronger.** Our wizard and service enforce SRD legality in code; the reference's describe path enforces it by prompt. Any describe path we add should write through the same validated draft, not a parallel sheet. The gap is feedback: `set_draft_fields` does not tell the DM which steps remain invalid.
3. **No single "what should the DM know" input.** We have five optional narrative fields that most Players leave blank or fill thinly; the reference asks one question and distils one pillar. Our `builder` and skills key off backstory, bond and flaw.
4. **No recorded hook per Character.** The reference keeps one Active hook per Character, ties it to the world and revisits it each session. We tie Beats to backstories in prompts but keep no Character-to-thread link, so neither the DM nor lint can see a Character the story never reaches for.
5. **The post-creation tie-in is Arc-only.** For a Character joining after Begin we add a Beat, but no World connection, no Beliefs for the Character and no instruction to surface it in their first Session.
6. **No rule against inventing Character facts.** The reference says a missing pillar stays blank and the tie-in never contradicts the player. Our prompts do not say how to tie in a Character with empty narrative fields.

## Candidate changes

Numbered for reference only; adoption is decided by the area's grilling ticket (#439).

1. **Describe-it guidance for the DM.** Add to `dm.md`'s creation paragraph (or a new on-demand skill, e.g. `character-from-description`) how to turn a Player's description into draft fields: fill Concept from the prose, prefer the most fitting legal option where the prose is silent, say in `reply` which picks were the DM's choices and which came from the prose, never contradict the prose, leave the Ability Score Method to the Player and arrange scores only after they choose.
   - Kind: prompt. Breaking: no. ADRs: none (stays within ADR 0006's "only when a Player asks").
   - **Multiplayer:** the creation pane is shared, so each request must name the draft it is for; the DM writes only to that Player's draft (`creation_state` lists drafts by handle) and answers several Players' requests one at a time.
   - Cost: S.

2. **Let `set_draft_fields` fill the rest of the draft.** Accept `picks`, `equipment` and `classSpells`, validated by the resolver, `reconcileEquipment` and `reconcileSpells` exactly as the wizard validates them, refusing rather than silently clearing. Without this, candidate 1 stops at Concept.
   - Kind: tool. Breaking: no (additive input). ADRs: none.
   - **Multiplayer:** writes stay per draft with optimistic versions, so two Players' drafts never collide; a Player editing the same draft at the same time gets the usual stale-version refusal on the DM's side.
   - Cost: M.

3. **Report remaining step issues from draft writes.** Have `draft` and `set_draft_fields` return each step's state and issues (`computeSteps`), so the DM can tell the Player exactly what is left ("choose 2 more skills") instead of guessing.
   - Kind: tool. Breaking: no. ADRs: none.
   - **Multiplayer:** per draft; no table-wide effect.
   - Cost: S.

4. **A "Describe it" entry in the wizard.** On Concept (or before it), a text box and button that sends the description to the DM as a `conversation` event tagged with the draft handle, then shows the DM's writes as "✎ DM" in the usual way. It needs a live Session; without one the box is disabled with a note. Depends on 1 and 2.
   - Kind: form (plus a small change to the conversation event). Breaking: no. ADRs: none.
   - **Multiplayer:** several Players may describe at once; each request is tied to its draft so replies and writes go to the right wizard. The shared pane shows every request, which is fine before Begin (nothing secret yet).
   - Cost: M.

5. **A Character pillar field.** Add one optional field, "What should the DM know about this Character?", kept as the Player's own sentence, and pass it through `party`. Two shapes for grilling to choose between: (a) add it beside personality, ideal, bond and flaw; (b) replace those four with it, keeping appearance and backstory. A derived pillar type (Bond, Flaw, Ideal or Goal) is optional; if wanted, the DM writes it on request, never unasked.
   - Kind: model + form + tool (`party`, `set_draft_fields`) + prompt (`builder`, `world-building`, `arc-building`, `arc-review` read it). Breaking: (a) no; (b) yes, a schema migration that must fold existing ideal, bond and flaw text into the new field or backstory, and a GLOSSARY change (Background currently "carries the personality trait, ideal, bond and flaw"). ADRs: none.
   - **Multiplayer:** each Player writes their own Character's pillar; the field is visible to the DM, so like the rest of the sheet it must not be shown to other Players unless the sheet already is.
   - Cost: (a) S–M; (b) M.

6. **Record a hook per Character.** Give each Character one or more DM-only hooks: a short line plus links to the Entities it runs through (an NPC who knows them, a Faction, a Place). Options: a `character_hook` table, or Characters named on Beats (`beat.characters`). `builder` and `arc-review` write them; `lint` flags a Character with no pending hook or one untouched for several Sessions.
   - Kind: model + tool + prompt. Breaking: no (new table or nullable column). ADRs: touches ADR 0007 only to confirm hooks live in the World layer (DM-only) and that what a Character knows of them is given as Beliefs, never shown as a hook.
   - **Multiplayer:** makes spotlight fairness visible: the DM can see which Players' Characters the story has not reached for and rotate toward them, in line with `dm.md`'s "The spotlight".
   - Cost: L (M if done as Characters named on Beats).

7. **A World tie-in for a Character who joins after Begin.** Extend `arc-review` step 3 (or `dm.md`'s "Latecomers"): besides the Beat, establish one connection in the World (an NPC, Faction or Place tied to the Character's pillar, backstory, background or class), give the new Character the Beliefs they would hold about it with `reveal`, and surface it in their first Session. With no narrative input, build from background and class alone.
   - Kind: prompt. Breaking: no. ADRs: none (uses existing Reveal and Beliefs).
   - **Multiplayer:** this is the latecomer case; the Reveal goes only to the new Character, so other Players learn the connection in play. Keep the surfacing short so the rest of the table is not parked.
   - Cost: S.

8. **Never invent Character facts.** Add a rule to `builder`, `world-building` and `arc-review`: ties to a Character are connections in the World, never new facts about their past, and must not contradict what the Player wrote; empty narrative fields stay empty, and the DM asks the Player out of character (a Call or `reply`) rather than filling them.
   - Kind: prompt. Breaking: no. ADRs: none.
   - **Multiplayer:** protects each Player's ownership of their Character when the DM writes for a whole Party at Begin.
   - Cost: S.

9. **Per-Character threads in Session summaries.** In `ending-a-session`, note which Characters' hooks were touched this Session, and in `session-opening`, favour one that was not. Works as prompt alone; with candidate 6 it reads the recorded hooks.
   - Kind: prompt. Breaking: no. ADRs: none.
   - **Multiplayer:** a direct spotlight aid across Sessions; the summary reaches every Player, so it names only threads the whole Party knows about.
   - Cost: S.

10. **Name clash warning within a Campaign.** When a draft's name matches or echoes an NPC's or another Character's first name in the same Campaign, warn in the wizard and in `set_draft_fields`'s result. (The reference's cross-Campaign registry is out of scope per #430.)
    - Kind: tool + form. Breaking: no. ADRs: none, but the wizard reads NPC names from the World layer, so the warning must not reveal an NPC the Party has not met: check against names the Characters believe, or warn only on the DM's side.
    - **Multiplayer:** catches two Players picking the same name for their Characters.
    - Cost: S.

Not proposed: the reference's three rolled sets to pick from (our Ability Score Method already differs by design and allows a reroll), subclass timing and 2024 background increases (we are SRD 5.1 at level 1), and the roster, import and supplemental spell fetch (out of scope).
