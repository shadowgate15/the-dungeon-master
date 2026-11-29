<script lang="ts">
  import { resolve } from '$app/paths'
  import DmBadge from '#lib/campaign/DmBadge.svelte'
  import { createSessionsQuery } from '#lib/live/client.ts'
  import CallCard from '#lib/play/CallCard.svelte'
  import CharacterSheet from '#lib/play/CharacterSheet.svelte'
  import FloorComposer from '#lib/play/FloorComposer.svelte'
  import TableStrip from '#lib/play/TableStrip.svelte'
  import Rail from '#lib/play/Rail.svelte'
  import { actingCharacter, turnOf } from '#lib/play/combat.ts'
  import PermissionCard from '#lib/play/PermissionCard.svelte'
  import TakeASeat from '#lib/play/TakeASeat.svelte'
  import { claimActions, createClaimsQuery, isSeated } from '#lib/play/claims.ts'
  import Timeline from '#lib/play/Timeline.svelte'
  import { createPermissionQuery, permissionActions } from '#lib/play/permission-client.ts'
  import {
    callActions,
    createFloorQuery,
    createSceneQuery,
    createSheetsQuery,
    createJournalQuery,
    createTimelineQuery,
    endSession,
    floorActions,
    PlayRequestError,
    levelUp,
    saveDetails
  } from '#lib/play/floor-client.ts'
  import Alert from '#lib/ui/Alert.svelte'
  import Button from '#lib/ui/Button.svelte'
  import Link from '#lib/ui/Link.svelte'

  let { data } = $props()

  const sessions = createSessionsQuery(() => data.attached)
  const floor = createFloorQuery(
    () => data.campaign.id,
    () => data.floor
  )
  const timeline = createTimelineQuery(
    () => data.campaign.id,
    () => data.timeline
  )
  const scene = createSceneQuery(
    () => data.campaign.id,
    () => data.scene
  )
  const party = createSheetsQuery(
    () => data.campaign.id,
    () => data.sheets
  )
  const journal = createJournalQuery(
    () => data.campaign.id,
    () => data.journal
  )
  const claims = createClaimsQuery(
    () => data.campaign.id,
    () => data.claims
  )
  const seats = claimActions(() => data.campaign.id)
  // No Claim: the console waits, empty and dimmed, behind Take a seat.
  const seated = $derived(isSeated(claims.data))
  let seatOpen = $state(false)
  $effect(() => {
    if (!seated) seatOpen = true
  })
  const actions = floorActions(() => data.campaign.id)
  const calls = callActions(() => data.campaign.id)
  let rolling = $state(false)

  /** Rolls or answers one part of the open Call, one click at a time. */
  function answerCall(change: () => Promise<unknown>) {
    rolling = true
    attempt(change).finally(() => (rolling = false))
  }

  const permission = createPermissionQuery(
    () => data.campaign.id,
    () => data.permission
  )
  const answers = permissionActions(() => data.campaign.id)

  /** Done, sending the composer's text first for Send & Done. */
  function done(text: string | null) {
    attempt(async () => {
      if (text && acting) await actions.send(acting.id, text)
      await actions.done()
    })
  }

  // Viewing is separate from acting: the open sheet tab is the viewed Character. The composer acts
  // as the viewed Character when they're in the Scene, else the last in-Scene pick, else the first
  // in the Scene who can act (a Combat turn locks it).
  let viewed = $state<string | null>(null)
  let lastInScene = $state<string | null>(null)
  function view(id: string) {
    viewed = id
    if (inScene.has(id)) lastInScene = id
  }
  const inScene = $derived(new Set(scene.data.present.map((c) => c.id)))
  // A tab for a Character elsewhere shows where they are, by Place name.
  const sheets = $derived(
    party.data.map((s) => {
      const away = scene.data.elsewhere.find((c) => c.id === s.id)
      return { ...s, whereabouts: away ? (away.whereabouts ?? 'elsewhere') : null }
    })
  )
  const actors = $derived(sheets.filter((s) => s.canAct && inScene.has(s.id)))
  // In a Combat the composer is locked to whoever's turn it is, so picks wait.
  const acting = $derived(actingCharacter(actors, viewed, scene.data.combat, lastInScene))
  // The Journal card follows the viewed tab, including an elsewhere Character; a browser with a
  // Claim always has a tab, so it needs no Party fallback.
  const viewer = $derived(sheets.find((s) => s.id === viewed) ?? acting ?? sheets[0])
  // The sheets are this browser's Claimed Characters, so only those show as elsewhere.
  const mine = $derived(new Set(party.data.map((s) => s.id)))
  const elsewhere = $derived(scene.data.elsewhere.filter((c) => mine.has(c.id)))
  const waiting = $derived(seated && actors.length === 0 && elsewhere.length > 0)
  const turn = $derived(turnOf(scene.data.combat))
  const archived = $derived(data.campaign.status === 'archived')
  const attached = $derived(sessions.data.includes(data.campaign.id))

  // Ending lasts until the DM leaves; the next Session starts with the button live again.
  let menuOpen = $state(false)
  let ending = $state(false)
  $effect(() => {
    if (!attached) ending = false
  })
  function end() {
    attempt(async () => {
      await endSession(data.campaign.id)
      ending = true
    })
  }

  // Below lg one pane shows at a time; always opens on Story, never saved.
  const panes = [
    ['story', 'Story'],
    ['character', 'Character'],
    ['scene', 'Scene']
  ] as const
  let pane = $state<(typeof panes)[number][0]>('story')
  // Story-tab markers while another pane is selected: new Timeline entries since Story was last
  // shown, and an open Call this browser answers. Neither ever changes the selected pane.
  let seenEntries = $state(0)
  $effect(() => {
    if (pane === 'story') seenEntries = timeline.data.entries.length
  })
  const unread = $derived(pane !== 'story' && timeline.data.entries.length > seenEntries)
  const callWaiting = $derived(
    pane !== 'story' &&
      seated &&
      !archived &&
      !!timeline.data.call?.parts.some((p) => p.own && !p.answered)
  )
  const tabLabel = (id: string, label: string) =>
    id !== 'story'
      ? label
      : callWaiting
        ? `${label}, Call waiting`
        : unread
          ? `${label}, unread Narration`
          : label
  const paneClass = (id: string) => [
    pane === id ? 'flex' : 'hidden',
    'min-h-0 flex-1 flex-col lg:contents'
  ]

  let problem = $state<string | null>(null)
  async function attempt(change: () => Promise<unknown>) {
    problem = null
    try {
      await change()
    } catch (e) {
      if (e instanceof PlayRequestError) problem = e.message
      else throw e
    }
  }
</script>

<svelte:head><title>{data.campaign.name} · Play</title></svelte:head>

<div
  class="flex h-[calc(100dvh-3rem-env(safe-area-inset-top))] flex-col gap-2 overflow-hidden pt-3 pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))]"
>
  <header class="flex shrink-0 items-center gap-3">
    <Link href={resolve('/campaigns/[id]', { id: data.campaign.id })} class="text-sm"
      >{data.campaign.name}</Link
    >
    <DmBadge size="sm" {attached} />
    <div class="ml-auto hidden items-center gap-3 lg:flex">
      <Link href={resolve('/campaigns/[id]/journal', { id: data.campaign.id })} class="text-sm"
        >Journal and Session history</Link
      >
      <Button size="sm" variant="secondary" onclick={() => (seatOpen = true)}
        >Your Characters</Button
      >
      {#if data.isHost}
        <Button
          size="sm"
          variant="secondary"
          disabled={!attached || archived || ending}
          onclick={end}>{ending ? 'Ending the session…' : 'End Session'}</Button
        >
      {/if}
    </div>
    <div class="relative ml-auto lg:hidden">
      <button
        type="button"
        class="min-h-11 min-w-11 rounded-control border border-control-border bg-raised text-text"
        aria-label="More"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onclick={() => (menuOpen = !menuOpen)}>⋯</button
      >
      {#if menuOpen}
        <div
          role="menu"
          tabindex="-1"
          class="absolute right-0 z-20 mt-1 flex w-60 flex-col rounded-control border border-control-border bg-raised py-1 shadow-lg"
          onkeydown={(e) => e.key === 'Escape' && (menuOpen = false)}
        >
          <a
            role="menuitem"
            class="flex min-h-11 items-center px-3 text-sm text-text no-underline hover:bg-surface"
            href={resolve('/campaigns/[id]/journal', { id: data.campaign.id })}
            >Journal and Session history</a
          >
          <button
            type="button"
            role="menuitem"
            class="flex min-h-11 items-center px-3 text-left text-sm hover:bg-surface"
            onclick={() => {
              menuOpen = false
              seatOpen = true
            }}>Your Characters</button
          >
          {#if data.isHost}
            <button
              type="button"
              role="menuitem"
              class="flex min-h-11 items-center px-3 text-left text-sm hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!attached || archived || ending}
              onclick={() => {
                menuOpen = false
                end()
              }}>{ending ? 'Ending the session…' : 'End Session'}</button
            >
          {/if}
        </div>
      {/if}
    </div>
  </header>

  <div
    role="tablist"
    aria-label="Console panes"
    class="grid shrink-0 grid-cols-3 gap-1 rounded-panel bg-raised p-1 lg:hidden"
  >
    {#each panes as [id, label] (id)}
      <button
        role="tab"
        id="pane-tab-{id}"
        type="button"
        aria-selected={pane === id}
        aria-label={tabLabel(id, label)}
        aria-controls="pane-{id}"
        class={[
          'min-h-11 rounded-panel text-sm font-medium',
          pane === id ? 'bg-surface text-primary shadow-sm' : 'text-muted'
        ]}
        onclick={() => (pane = id)}
        >{label}{#if id === 'story' && callWaiting}<span
            aria-hidden="true"
            class="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-xs text-white">Call waiting</span
          >{:else if id === 'story' && unread}<span
            aria-hidden="true"
            class="ml-1 inline-block size-2 rounded-full bg-primary"
          ></span>{/if}</button
      >
    {/each}
  </div>

  <main
    class={[
      'flex min-h-0 flex-1 flex-col gap-3 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)_15rem]',
      !seated && 'pointer-events-none opacity-40'
    ]}
    aria-label="Play console"
    inert={!seated}
  >
    <div
      id="pane-character"
      role="tabpanel"
      aria-labelledby="pane-tab-character"
      class={paneClass('character')}
    >
      <CharacterSheet
        {sheets}
        acting={viewed ?? acting?.id ?? null}
        onselect={view}
        onlevelup={archived
          ? undefined
          : (id, picks) => attempt(() => levelUp(data.campaign.id, id, picks))}
        onsavedetails={archived
          ? undefined
          : (id, details) => saveDetails(data.campaign.id, id, details)}
      />
    </div>

    <div
      id="pane-story"
      role="tabpanel"
      aria-labelledby="pane-tab-story"
      class={paneClass('story')}
    >
      <section aria-label="Story" class="flex min-h-0 flex-1 flex-col gap-2">
        <Timeline
          entries={seated ? timeline.data.entries : []}
          awaitingSince={timeline.data.awaitingSince}
          away={!attached}
        />
        <div class="flex max-h-[60%] shrink-0 flex-col gap-2 overflow-y-auto lg:contents">
          {#if seated && timeline.data.call && !archived}
            {@const open = timeline.data.call}
            <CallCard
              call={open}
              disabled={rolling || !attached}
              onroll={(part) => answerCall(() => calls.roll(open.id, part))}
              onanswer={(part, answer) => answerCall(() => calls.answer(open.id, part, answer))}
            />
          {/if}
          {#if problem}<Alert variant="danger">{problem}</Alert>{/if}
          {#if data.isHost && permission.data}
            {@const request = permission.data}
            <PermissionCard
              {request}
              onanswer={(behavior) => answers.answer(request.requestId, behavior)}
            />
          {/if}
          {#if archived}
            <Alert variant="warning">This Campaign is archived. Restore it to play.</Alert>
          {:else}
            {#if seated}
              <TableStrip
                browsers={floor.data.browsers}
                unclaimed={floor.data.unclaimed}
                isHost={data.isHost}
                onundone={() => attempt(() => actions.undone())}
                onrelease={(id) => attempt(() => seats.release(id))}
              />
            {/if}
            <FloorComposer
              acting={acting?.name ?? null}
              turn={turn?.name ?? null}
              declarations={seated ? floor.data.declarations : []}
              awaiting={timeline.data.awaitingSince !== null}
              onsend={(text) => acting && attempt(() => actions.send(acting.id, text))}
              ondone={done}
              onedit={(id, text) => attempt(() => actions.edit(id, text))}
              onwithdraw={(id) => attempt(() => actions.withdraw(id))}
              {elsewhere}
              {waiting}
              oncut={(id) => attempt(() => actions.cut(id))}
              returned={seated ? floor.data.returned : []}
              onreturned={(ids) => attempt(() => actions.clearReturned(ids))}
              away={attached ? null : { folder: data.campaign.path }}
              isHost={data.isHost}
            />
          {/if}
        </div>
      </section>
    </div>

    <div
      id="pane-scene"
      role="tabpanel"
      aria-labelledby="pane-tab-scene"
      class={paneClass('scene')}
    >
      {#if viewer}
        <Rail scene={scene.data} journal={journal.data} {viewer} />
      {/if}
    </div>
  </main>

  <TakeASeat
    bind:open={seatOpen}
    rows={claims.data}
    createHref={resolve('/campaigns/[id]/party', { id: data.campaign.id })}
    closeHref={resolve('/campaigns/[id]', { id: data.campaign.id })}
    {problem}
    onclaim={(id) => attempt(() => seats.claim(id))}
    onletgo={(id) => attempt(() => seats.letGo(id))}
    attended={attached}
    ondepart={(id) => attempt(() => seats.depart(id))}
    onrejoin={(id) => attempt(() => seats.rejoin(id))}
    onrelease={(id) => attempt(() => seats.release(id))}
  />
</div>
