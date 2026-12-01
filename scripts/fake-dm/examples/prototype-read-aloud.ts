import type { FakeDm } from '../../../src/testing/fake-dm.ts'

/**
 * PROTOTYPE (issue 426): fills the timeline for the Read aloud variants: a Recap, narrator
 * Narrations long and short, and two NPC-voiced ones. Then each Floor gets a new Narration.
 * Run: pnpm fake-dm <campaign folder> scripts/fake-dm/examples/prototype-read-aloud.ts
 * Open the play screen with ?variant=A, B or C (or use the ← → keys).
 */
export default async function (dm: FakeDm) {
  const npc = async (name: string) =>
    (
      await dm.call('establish', {
        type: 'npc',
        name,
        distinct_from: []
      })
    ).payload.handle as string
  const innkeeper = await npc(`Mirela Vant ${Date.now() % 1000}`)
  const guard = await npc(`Captain Osric Hale ${Date.now() % 1000}`)

  await dm.call('narrate', {
    recap: true,
    text: 'Last time, the party reached Thornwick in a storm, found the lantern-maker murdered, and promised the innkeeper they would find who did it before the next new moon.'
  })
  await dm.call('narrate', { text: 'Rain drums on the roof of the Gilded Lantern.' })
  await dm.call('narrate', {
    voice: innkeeper,
    voice_label: 'the innkeeper',
    text: '"You came back. Good. Sit down before someone sees you, and keep your voices low. The captain has been asking questions about you all morning."'
  })
  await dm.call('narrate', {
    text: 'The common room is half empty. A fire gutters in the hearth, and the smell of wet wool and old ale hangs over everything. By the door, a man in a city watch cloak shakes water from his hood and scans the tables slowly, one by one, until his eyes settle on you.'
  })
  await dm.call('narrate', {
    voice: guard,
    voice_label: 'the watch captain',
    text: '"Strangers. In Thornwick, the week a man dies. You will understand if I have a few questions."'
  })

  for (let turn = 1; turn <= 5; turn++) {
    dm.script({
      on: 'floor',
      run: async () => {
        await dm.call('narrate', {
          ...(turn % 2 ? { voice: guard, voice_label: 'the watch captain' } : {}),
          text:
            turn % 2
              ? '"That is not an answer. Try again, and this time look at me when you say it."'
              : `The captain's jaw tightens. Somewhere upstairs, a door slams. (turn ${turn})`
        })
      }
    })
    await dm.settled(30 * 60_000)
  }
}
