import { eq } from 'drizzle-orm'
import { z } from 'zod'
import type { Database } from '../db/connect'
import { entity } from '../db/schema'
import { believedName } from '../knowledge/player-names'
import { callInput, callResultEvent, createCalls, openCall } from '../play/calls'
import { characterRefs } from '../knowledge/holders'
import { partyAudience, setAwaitingNarration } from '../play/log'
import { indexNarration } from '../play/sessions'
import { playerLabels } from '../play/labels'
import { ToolError, writeTool, type ToolContext } from './contract'

/** The NPC a Narration is voiced by; refused unless the handle names a live NPC. */
function speaker({ db }: ToolContext, handle: string) {
  const found = db.select().from(entity).where(eq(entity.handle, handle)).get()
  if (!found || found.type !== 'npc' || found.retiredAt !== null) {
    throw ToolError.unknownHandle(handle)
  }
  return found
}

/**
 * The Audience of a Narration: the Party's Characters, or only those `to` names (a passed note).
 * An empty list or a handle that is not a Party Character is refused (ADR 0008).
 */
function audienceOf(ctx: ToolContext, to: string[] | undefined): string[] {
  if (to === undefined) return partyAudience(ctx.db)
  if (to.length === 0) {
    throw new ToolError(
      'invalid_input',
      '`to` names nobody, so no Character would read it',
      'Name at least one Party Character, or leave `to` out to narrate to the whole Party'
    )
  }
  const party = characterRefs(ctx.db)
  const ids = to.map((handle) => {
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
  return [...new Set(ids)]
}

/** Telling the Players what happens. */
export const narrationTools = [
  writeTool({
    name: 'narrate',
    description:
      'Narrate to the Players: the Narration shows in their timeline. Pass voice (an NPC handle) when an NPC speaks: the Players see the name their Characters know, or voice_label if they know none. The first Narration after a closed Floor answers it; later ones in the same turn are fine. Pass recap: true for the opening recap of a Session: it shows as "Previously", answers nothing and is left out of later summaries.',
    input: z.object({
      text: z.string().trim().min(1),
      voice: z.string().min(1).optional().describe('NPC handle, when an NPC speaks'),
      voice_label: z
        .string()
        .trim()
        .min(1)
        .optional()
        .describe(
          'What the Players see for a speaker their Characters do not know by name, such as "the hooded man"'
        ),
      call: callInput
        .optional()
        .describe(
          'Ask the Players: inline {kind: "check", character, skill | save, tier, adv?, reason} (or a list of them, one roll per Character) or {kind: "question", text, choices?}. A Call ends your turn; its call_result wakes you.'
        ),
      to: z
        .array(z.string().min(1))
        .optional()
        .describe(
          'A passed note: Character handles (char:<name>) that alone read this Narration. Replaces the default of the whole Party; never empty. A Call it raises can ask only these Characters.'
        ),
      recap: z.boolean().optional().describe('The opening recap of a Session')
    }),
    activity: null,
    run: (ctx, { text, voice, voice_label, call, recap = false, to }) => {
      const audience = audienceOf(ctx, recap ? undefined : to)
      if (recap && call !== undefined) {
        throw new ToolError(
          'invalid_input',
          'A recap answers nothing, so it cannot ask a Call',
          'Narrate the recap on its own, then ask the Call in the next narrate'
        )
      }
      const npc = voice === undefined ? undefined : speaker(ctx, voice)
      if (!recap) {
        setAwaitingNarration(ctx.db, null)
        indexNarration(ctx.db, ctx.stamp.eventId!, text)
      }
      const callId =
        call === undefined
          ? null
          : openCall(ctx.db, call, { at: ctx.now, openedBy: ctx.stamp.eventId, audience })
      return {
        result: callId
          ? { narrated: true, call: callId, next: 'End your turn: the Players answer the Call' }
          : { narrated: true },
        // Unclaimed Characters' parts are rolled by code as the Call opens, after the Narration
        // that asks them. If that was every part, the DM hears the result here, not from a click.
        after: callId
          ? () => {
              const settled = createCalls(ctx.db as Database, () => ctx.now).settleUnclaimed(
                ctx.dice,
                true
              )
              return settled
                ? {
                    call_result: callResultEvent(settled, playerLabels(ctx.db)).content,
                    next: 'The Call was rolled by code: narrate what follows'
                  }
                : {}
            }
          : undefined,
        event: {
          kind: 'narration',
          audience,
          summary: npc ? `${npc.name}: ${text}` : text,
          data: {
            text,
            voice: npc?.handle ?? null,
            // The name the Characters know the NPC by, never the World's (ADR 0007).
            voiceName: npc ? (believedName(ctx.db, npc.handle) ?? voice_label ?? null) : null,
            call: callId,
            ...(recap ? { recap: true } : {})
          }
        }
      }
    }
  })
]
