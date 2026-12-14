# Combat and mechanics in claude-dnd-skill

Research ticket [#436](https://github.com/shadowgate15/the-dungeon-master/issues/436) on the map [#430](https://github.com/shadowgate15/the-dungeon-master/issues/430).

**Question.** Which combat and mechanical rules does the reference handle that we don't, and which are central: the Fallen list, combat start and end rules, aftermath, Inspiration, XP and non-combat XP, the conditions and effects tracker, concentration, the level-up flow? Against our `combat`, `rests-and-downtime` and `level-up` skills and the play-state schema, what are the gaps and candidate changes?

**Reference.** [`neuralinitiative/claude-dnd-skill`](https://github.com/neuralinitiative/claude-dnd-skill) at commit `3561c2b3150bdfbfd85dd8a0db79d9ac074b936e` (v2.8.0), AGPL-3.0-or-later. Everything below is paraphrased; paths are relative to `skills/dnd/` at that commit. No code from it was run.

**Rules source.** SRD 5.1 (CC-BY-4.0), checked against the official PDF (`SRD_CC_v5.1.pdf`, printed page numbers).

## Summary

The reference is a prompt plus Python scripts that keep state in Markdown and JSON files. Most of its combat machinery (initiative, attacks, death saves, concentration) we already have, in code that enforces more than its scripts do. The real gaps are:

1. **Level-up only asks for spells.** Our level-up offers new cantrips and spells and nothing else. There is no step for a subclass at the class's subclass level, an Ability Score Improvement, or any other level-gated Feature choice. This is the one gap that changes what a Character *is*.
2. **No XP.** We level by milestone only, by design (#333). The reference awards XP for combat and for qualifying non-combat challenges and gates level-ups on the SRD advancement table. The user put XP advancement in scope.
3. **No lasting spell effects or durations.** We record which spell a caster concentrates on, but not how long it lasts or what it does. Nothing expires with In-fiction time, and a buff like *bless* has nowhere to live. The reference tracks timed effects with typed roll modifiers.
4. **No Inspiration.** The SRD has it (p. 59). We have no field for it.
5. **Exhaustion has no level.** It is a single condition slug. The SRD measures it in six levels, with death at 6 and one level removed per long rest.
6. **Combat start, end and aftermath judgment** is thinner in our `combat` skill than in the reference's prompt.

The Fallen list and concentration are **not** gaps: our database already stores who is down or dead, and our concentration rules are stricter than the reference's.

Seven candidates follow.

## What the reference does

### Combat flow

- **Starting.** Hostile intent starts a fight, not a verb. Sparring, flirting, a threat spoken as a figure of speech or a spell on a friend rolls no initiative. A creature already unconscious, dead or surrendered gets no initiative slot (`SKILL.md`, "Active DM Mode", narration principles).
- **Initiative.** `scripts/combat.py init` rolls every combatant's initiative, PCs included, and prints the order. The DM stores the state blob under `## Active Combat` in `state.md` (`SKILL-commands.md`, `/dm:dnd combat start` steps 1–5).
- **Turns.** A fixed per-turn checklist: show the action, roll with `combat.py attack` or `dice.py`, update `tracker.py` (conditions, concentration, death saves), tick round effects, send narration and every stat change in one display call, advance the turn pointer (`SKILL.md`, "Per-turn combat sequence"). It insists that "a hit you narrate is a hit you rolled".
- **The Fallen list.** When a creature drops to 0 HP, the DM writes it under a `Fallen:` line in `## Active Combat`. It stays down unless the fiction says how it rises, and a later `combat.py init` leaves it out. If earlier narration left a fallen creature moving, the next beat shows it fall (`SKILL.md`, narration principles; `SKILL-commands.md`, combat start step 5).
- **A downed PC** makes a death save on their turn and nothing else. A declared action is refused in the fiction.
- **Ending.** A fight is over when every enemy has fallen, fled or surrendered, *or* when two rounds or three turns pass with no attack, damage or hostile act. The DM then closes it: update sheets, clear the tracker, narrate the aftermath, award XP (`SKILL.md`; `SKILL-commands.md` step 7). A stale combat block is called out as the failure it prevents.
- **Aftermath.** For the first two beats after a fight, no new hostile group arrives unless the fiction already set it up. The party gets room to loot, heal and talk (`SKILL.md`, "Give the aftermath room").
- **End-of-encounter clear.** `tracker.py clear` drops every condition except exhaustion and petrification, drops effects counted in rounds, and ends concentration no surviving effect holds (`scripts/tracker.py`, `cmd_clear`). This is broader than the SRD: a poison's hour-long *poisoned* condition is also wiped.

### Conditions, effects and concentration (`scripts/tracker.py`)

- **Conditions** are a per-entity list with display colours. Nothing applies their mechanics; the DM does.
- **Exhaustion** is a level from 0 to 6. Adding it raises the level by one, and level 6 is death. Removing it lowers it by one. A long rest lowers it by one for anyone above 0 HP.
- **Timed effects.** An effect has a duration in rounds, minutes, hours or indefinite, and may be marked concentration. Round effects tick on the bearer's turn. Minute and hour effects run down only on In-fiction time: a rest, a calendar advance or an explicit `effect advance`. Expiry is announced, and an expiring concentration effect ends the concentration.
- **Typed modifiers.** An effect can carry a dice modifier for attack, save, check or damage rolls (the *bless* example), and `combat.py attack --effects` adds it to the roll.
- **Concentration** is one spell per caster; a new one replaces the old. A long rest ends it ("sleep is unconsciousness"). Concentration saves on damage are a DM step, not automatic.
- **Death saves** keep successes, failures and stable. The DM records each result by hand.

### Rests (`SKILL-commands.md`, `/dm:dnd rest`; `scripts/character.py`)

- Short rest: Hit Dice spent and rolled by script, refused at 0 HP or with none left.
- Long rest: nothing for a creature at 0 HP, which needs to regain HP first (a stable creature regains 1 HP after 1d4 hours). Otherwise full HP, half the Hit Dice back (minimum 1), one exhaustion level off, concentration ends, timed effects run down by eight hours.

### XP (`SKILL.md`, "XP Awards"; `scripts/xp.py`)

- **When.** After every resolved combat that was a genuine challenge, and after a non-combat challenge that meets all three tests: the outcome was uncertain, the party used real agency, and the story moved. The prompt lists typical non-combat kinds (a major social challenge, solving a mystery, a risky ritual, a key discovery, a dangerous escape or infiltration) and excludes travel, small talk, automatic checks, rests and shopping.
- **How much.** Two modes. *CR-based*: the defeated monsters' XP by challenge rating, with a group-size multiplier, split among the characters. *Difficulty-rated*: the DM rates the encounter easy, medium, hard or deadly "as it was experienced", and each character gets that tier's per-level threshold. Both use the DMG encounter-difficulty tables, embedded in the script.
- **Timing.** At the end of the scene, never mid-fight. If a session ends first, the award comes before anything else at the next one.
- **Record.** The script writes the new total to each character file, keeps a ledger and pushes an award card to the display. "What level am I?" is answered from the record, never from memory.

### Level-up (`SKILL-commands.md`, `/dm:dnd level up`; `scripts/character.py levelup`)

- **XP gate.** The level-up refuses if the character lacks the XP for the next level (the SRD advancement table), unless the DM overrides.
- **Owed choices.** The script lists what the new level owes: an Ability Score Improvement, the subclass, Eldritch Invocations, a Pact Boon, a Fighting Style, and extra HP owed back when the CON modifier rose. The DM resolves each one with the player before writing the sheet.
- **HP.** The player rolls or takes the average. Current HP rises by the gain, not to the new maximum, and a character at 0 HP stays at 0.

### Inspiration (`SKILL.md`, principle 12 "Reward Bold Play")

- Award it at once for creative risk, committed roleplay or a surprising choice that improves the scene, and say why.
- As a backstop against forgetting, a natural 20 on any d20 test (or a natural 20 death save) earns Inspiration unless the character already holds it. This is the reference's house rule, not the SRD's.
- Award and spend push a badge to the display.

## What we have now

### Combat (`plugin/skills/combat/SKILL.md`, `src/lib/server/tools/combat-tools.ts`, `src/lib/server/play/combat.ts`)

- **Combat** and **Creature** are glossary terms (`GLOSSARY.md`, Play). A Campaign has at most one live Combat. Creatures are faceless, built from an SRD stat block, and vanish when it ends.
- `start_combat` takes Characters, NPCs (with a `stat_block` field) and Creatures, plus a `surprised` list. Code rolls NPC and Creature initiative. The Party's initiative is one Call, and each Player rolls their own Character's.
- `next_turn` moves the pointer, resets action, bonus action and reaction (`combatant.used`), skips anyone out of the fight, and rolls Death saves for unclaimed Characters.
- `end_combat` adds the rounds to the clock, removes Creatures and cancels pending initiative Calls. It touches no conditions.
- The skill covers who fights, surprise, the turn procedure, consecutive enemy turns, unclaimed Characters, reactions and opportunity attacks, enemy morale ("Don't fight to the last goblin"), and ending: establish any surviving Creature as an NPC, call `end_combat`, narrate the aftermath. It says nothing about what does *not* start a fight, about a fight that has gone quiet, or about giving the aftermath room.

### Down, dead and the "Fallen" (`src/lib/server/play/death.ts`, `combatants.ts`)

- A Character at 0 HP becomes Unconscious, rolls a Death save Call on each of their turns, and takes failures from damage (two on a critical hit) or dies from massive damage. Three successes make them stable, a natural 20 brings them back with 1 HP, and three failures set `status = dead`.
- An NPC or Creature at 0 HP dies, unless the DM passes `knock_out: true`, which leaves it Unconscious. A dead NPC's World page records `status: dead`.
- `isOut` makes anyone dead (or at 0 HP and not knocked out) lose every turn, and `mustAct` refuses an action from someone who can't act.
- So the reference's hand-kept Fallen list is already data here. One edge is left: `start_combat` and `add_combatant` don't refuse a combatant who is already out. They just never get a turn.
- Stable Characters stay at 0 HP until healed. Nothing gives them 1 HP after 1d4 hours.

### Conditions and concentration (`src/lib/server/tools/action-tools.ts`, `src/lib/server/play/concentration.ts`)

- `character.conditions`, `npc_combat.conditions` and `combatant.conditions` are lists of SRD condition slugs. `add_condition` and `remove_condition` validate the slug. An incapacitating condition ends concentration.
- Code applies no condition's mechanics; the DM passes `adv` with a reason. The reference doesn't apply them either, so this is not a gap against it.
- **Exhaustion** is one slug like any other, with no level (`src/lib/rules/data/conditions.json` carries the six-level SRD text).
- `concentration` holds one spell slug per caster. `cast` links a concentration spell and ends the previous one. Damage triggers the Constitution save automatically: at once for an NPC or Creature, as a Call for a Character. Falling Unconscious ends it. This is stronger than the reference, where saves are a manual step.
- There is no duration anywhere. A concentration spell lasts until replaced, broken or the caster drops. A long rest does not end it. `cast` says "Healing and other effects: apply them with heal, add_condition and the like". A non-condition effect like *bless*, *shield of faith* or *mage armor* has no state and no way to change a roll.

### Rests (`plugin/skills/rests-and-downtime/SKILL.md`, `src/lib/server/tools/rest-tools.ts`)

- `rest(kind, who)` follows the SRD: a short rest is one hour plus a Hit Dice Call; a long rest is eight hours and restores HP, slots, feature uses and Hit Dice (half the level, minimum one), and ends temporary HP. A Character at 0 HP gains nothing.
- It does not touch exhaustion or concentration.

### Levels (`plugin/skills/level-up/SKILL.md`, `award_level` in `rest-tools.ts`, `src/lib/character/level-up.ts`, `src/lib/server/character/party.ts`)

- "Levels come by milestone, never by experience points." The DM calls `award_level(characters)`, which increments `character.levels_awarded`, and the Player takes the level in the UI.
- `levelUpOffer` asks only for new cantrips and spells (by Cantrips Known and Spells Known, two for the Wizard). `party.levelUp` raises the level, learns the picks, and raises current HP by the gain in max HP (0 stays 0). Max HP is derived, so HP per level is the fixed value. There is no roll option.
- There is **no subclass pick at level-up**. The wizard offers a subclass group only when the class's data has one at the creation level (`src/lib/rules/resolver.ts`), so a Fighter or Rogue made at level 1 reaches level 3 with no subclass and gets no subclass features. There is no **Ability Score Improvement** step at 4, 8, 12, 16 and 19 (and the Fighter's and Rogue's extra ones). Other level-gated Feature choices (such as a Paladin's or Ranger's Fighting Style at 2) are not offered either. I found no reference to an Ability Score Improvement anywhere in `src/` outside the rules data.
- No XP column, no Inspiration column.

### SRD coverage relevant to the candidates

- **Character Advancement table** (XP for levels 1–20): SRD 5.1 "Beyond 1st Level", p. 56. Not in our vendored 5e-database data, so it would be app-authored from the SRD.
- **Monster XP by CR**: SRD 5.1 p. 258, which also says XP is "typically" for defeating a monster, but the GM may award it for neutralizing the threat another way. Our `monster.xp` column already has it.
- **Inspiration** (gaining, using, passing it to another player): SRD 5.1 p. 59.
- **Exhaustion levels, and one level off per long rest with food and drink**: SRD 5.1 Appendix PH-A (in our `conditions.json`).
- **Not in the SRD 5.1**: the encounter XP thresholds (easy, medium, hard, deadly per level), the group-size multiplier, and any rule for dividing XP among a party. The reference's `xp.py` difficulty-rated mode depends entirely on these DMG tables. Under our principle that rules content is limited to the SRD 5.1, we cannot ship them. A non-combat award would need amounts we author ourselves or the DM's judgment.

## Gap judgment

| Topic | Reference | Us | Central and missing? |
| --- | --- | --- | --- |
| Fallen list | Hand-kept list in `state.md` | Stored state: `status`, HP, `isOut`, `mustAct` | No. Only edge: joining an out combatant isn't refused |
| Combat start rules | Hostile intent; no slot for the downed | "Decide who fights" | Prompt gap, small |
| Combat end rules | Ends when foes gone *or* the fight goes quiet | Ends when foes dead, fled or surrendered | Prompt gap, small |
| Aftermath | Two quiet beats; clear encounter conditions | Narrate the aftermath; conditions linger | Prompt gap plus a small tool nudge |
| Conditions | List; exhaustion has levels | List; exhaustion is a flag | Exhaustion levels: yes, moderately |
| Timed effects and modifiers | Durations, expiry, typed roll modifiers | None | **Yes**: buffs and spell durations have no home |
| Concentration | One spell, manual saves, long rest ends it | One spell, automatic saves | No (ours is stronger); long rest is a small edge |
| Death saves | Manual tallies | Code-owned | No |
| Inspiration | Awarded by judgment plus a nat-20 backstop | None | **Yes**: an SRD mechanic with no field |
| XP and non-combat XP | Full award flow plus XP gate | Milestone only | In scope by request |
| Level-up flow | Lists every owed choice | Spells only | **Yes**: subclass and ASI are missing |

## Candidate changes

Listed roughly by dependency, not ranked. The grilling ticket ([#442](https://github.com/shadowgate15/the-dungeon-master/issues/442)) decides what to adopt.

### 1. A level-up that asks for every choice the level owes

Extend `levelUpOffer` and the level-up UI so taking a level asks for everything the SRD class table grants as a choice at that level:

- the subclass at the class's subclass level (2 or 3 for most classes in the SRD 5.1);
- an Ability Score Improvement (+2 to one score or +1 to two, none above 20) at the class's ASI levels;
- level-gated Feature choices the wizard already models as Feature choices (a Fighting Style, Expertise and the like).

Code then applies the higher ability scores. HP, AC, saves and DCs are already derived from them, and a CON increase raises max HP for every level retroactively, as the SRD says. Also check a Character created above level 1 for the same gaps.

- **Kind**: form + model (store ASI picks, for example as Feature choices or as a per-level choice row; `subclass_id` gets set at level-up).
- **Breaking**: no. Existing Characters past their subclass or ASI level would need a "choices owed" catch-up path.
- **ADRs**: none. It extends #333's level-up.
- **Multiplayer**: each Player takes their own Character's level, as now. Choices belong to the Claiming browser, and the DM hears one change per Character. Nothing waits on the whole table.
- **Cost**: M (reuses the wizard's Feature choice and subclass machinery).

### 2. XP advancement as a Campaign option

Add an advancement mode to the Campaign Seed: **milestone** (today) or **XP**.

- Model: `character.xp`. The SRD Character Advancement table as app-authored rules data. When a Character's XP crosses a threshold, `levels_awarded` goes up, so the existing level-up path takes over unchanged.
- Tool: `award_xp(characters, amount, reason)` for any award, plus a combat path. `end_combat` returns the XP of the Creatures and NPCs defeated or overcome in that Combat (from `monster.xp`), so the DM awards it without arithmetic. The SRD lets the GM count a threat neutralized another way, which covers fled or surrendered foes by judgment.
- Non-combat XP: the reference's three tests (uncertain outcome, real agency, the story moved) are a good shape for the prompt. Its amounts come from DMG thresholds we can't ship, so either the DM names an amount against a tier table we author, or non-combat XP is left out.
- Prompt: rewrite the `level-up` skill around the mode. Award at the end of the scene, never mid-fight. An award left pending at End Session comes first next Session.
- UI: XP and next-level progress on the Character sheet, and an award line in the timeline.
- **Kind**: model + tool + form (Seed) + prompt + UI.
- **Breaking**: no, if existing Campaigns default to milestone.
- **ADRs**: none recorded. It reopens #333's milestone-only decision and the `level-up` skill's "never by experience points".
- **Multiplayer**: who shares an award has to be decided: the Characters in the Scene or Combat, unclaimed Characters, departed ones, a Character absent from a split Party. The SRD gives no division rule. An even split among the Characters present is the usual table convention, but it is ours to author. Awards appear per Character to every Player.
- **Cost**: M.

### 3. Inspiration

- Model: `character.inspiration` (boolean, since the SRD says you have it or you don't).
- Tools: `grant_inspiration(character, reason)`. Spending is the Player's: the Call UI offers "use Inspiration" on any attack, save or Check roll the Character makes, which rolls with advantage and clears the flag. The SRD also lets a Player give their Inspiration to another Player's Character for a great moment, which is a natural table feature.
- Prompt: when to award it (SRD: playing out traits, ideals, bonds and flaws compellingly; the reference adds bold, creative play). The reference's natural-20 backstop is a house rule to decide on, not SRD.
- **Kind**: model + tool + UI + prompt.
- **Breaking**: no.
- **ADRs**: none.
- **Multiplayer**: per Character, visible to the table. Passing Inspiration between Players is the multiplayer payoff. Spending is a Player action inside their own Call, so it never needs the Floor.
- **Cost**: S–M.

### 4. Lasting effects with durations

Give lasting spell and feature effects a home:

- Model: an effect row (bearer, source spell or feature, duration in rounds or In-fiction minutes, concentration link, optional typed modifier such as +1d4 to attacks and saves, or +2 AC).
- Expiry: round effects end with Combat rounds, and timed ones with the clock (`advance_time`, `rest`, `end_combat`). Expiry ends the linked concentration and reaches the DM as a note.
- Modifiers: `attack`, `force_save`, Checks and AC read the bearer's active modifiers, so code keeps owning the number.
- Rides along: a long rest's eight hours expire most concentration spells, and a stable Character could regain 1 HP after 1d4 hours on the clock.
- **Kind**: model + tool (`cast` creates effects from the SRD spell's duration; new `end_effect`).
- **Breaking**: no (additive). `concentration` could become derived from effects later, which would be breaking.
- **ADRs**: none. It extends the principle that code owns every number into a place where today the DM can't express the number at all.
- **Multiplayer**: effects show on each affected Character's sheet and in the rail, so every Player sees what is on them. A *bless* cast by one Player's Character changes other Players' rolls automatically, which is exactly the bookkeeping a shared table drops.
- **Cost**: L (SRD spell durations need parsing or authoring, and the modifier plumbing touches every roll path).

### 5. Exhaustion levels

- Model: `exhaustion` 0–6 on Characters (and NPC or Creature state), replacing the `exhaustion` slug in `conditions`.
- Rules: `add_condition exhaustion` adds a level (or `levels: n`). Level 6 is death through the existing death path. Level 4 halves max HP (derived). Levels 1 and 3 add disadvantage notes or apply it in code. A long rest removes one level when the DM confirms food and drink, never at 0 HP.
- **Kind**: model + tool.
- **Breaking**: yes, lightly: migrate existing `exhaustion` slugs to level 1.
- **ADRs**: none.
- **Multiplayer**: per Character, shown on the sheet. No table-level effect.
- **Cost**: S–M.

### 6. Combat start, end and aftermath guidance

Prompt changes to the `combat` skill, with small tool nudges:

- **Start**: only hostile intent starts a Combat. Sparring, threats as figures of speech and spells on friends don't. Someone already down or surrendered isn't a combatant: `start_combat` and `add_combatant` refuse anyone `isOut`.
- **End**: end a Combat that has gone quiet (no attack, damage or hostile act for a while: foes fled, the Party walked away) rather than leaving it live. `next_turn` could add a note when a full round passes with no hostile tool call.
- **Aftermath**: no fresh hostile group for the first beats unless the fiction already set one up. Give the Party room to loot, heal and talk. `end_combat`'s result lists every Character's and NPC's remaining conditions, so the DM ends the fight-bound ones (grappled, restrained by a grapple, prone) and keeps the lasting ones. This does not wipe them the way the reference does, which is broader than the SRD.
- **Kind**: prompt + small tool.
- **Breaking**: no.
- **ADRs**: none.
- **Multiplayer**: a Combat that lingers locks every composer to initiative order, so ending a quiet fight promptly matters more at a full table than solo. Aftermath room gives every Player a turn to act before the next threat.
- **Cost**: S.

### 7. Long rest ends concentration and lowers exhaustion

If candidate 4 or 5 is not adopted, a minimal version: `rest(long)` ends concentration (eight hours outlasts nearly every concentration spell) and, with candidate 5, removes one exhaustion level.

- **Kind**: tool.
- **Breaking**: no.
- **ADRs**: none.
- **Multiplayer**: per resting Character.
- **Cost**: S.

## Not candidates

- **Fallen list.** Already stored state (see above). Candidate 6 covers the one edge.
- **DM-rolled PC initiative and hand-kept death save tallies.** Ours are Player-rolled and code-owned, which is better for a table.
- **Applying condition mechanics automatically** (for example *poisoned* giving disadvantage). The reference doesn't do it either, so it is out of this comparison. It would be a separate question.
- **2024 weapon mastery** in `combat.py`. The 2024 rules are a README "Later" item.
