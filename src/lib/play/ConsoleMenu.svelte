<script lang="ts">
  type Props = {
    journalHref: string
    /** End Session is the Host's alone. */
    isHost: boolean
    endDisabled: boolean
    endLabel: string
    onseat: () => void
    onend: () => void
  }

  let { journalHref, isHost, endDisabled, endLabel, onseat, onend }: Props = $props()

  // A disclosure, not an ARIA menu: Tab moves through the choices like any other controls.
  let open = $state(false)
  let root: HTMLDivElement | undefined = $state()
  let trigger: HTMLButtonElement | undefined = $state()

  function choose(then: () => void) {
    open = false
    then()
  }
</script>

<svelte:window
  onkeydown={(e) => {
    if (!open || e.key !== 'Escape') return
    open = false
    trigger?.focus()
  }}
  onpointerdown={(e) => {
    if (open && !root?.contains(e.target as Node)) open = false
  }}
/>

<div bind:this={root} class="relative">
  <button
    bind:this={trigger}
    type="button"
    class="min-h-11 min-w-11 rounded-control border border-control-border bg-raised text-text"
    aria-label="More"
    aria-expanded={open}
    aria-controls="console-menu"
    onclick={() => (open = !open)}>⋯</button
  >
  {#if open}
    <div
      id="console-menu"
      role="group"
      aria-label="More actions"
      class="absolute right-0 z-20 mt-1 flex w-60 flex-col rounded-control border border-control-border bg-raised py-1 shadow-lg"
    >
      <!-- eslint-disable svelte/no-navigation-without-resolve -- the caller resolved it -->
      <a
        href={journalHref}
        class="flex min-h-11 items-center px-3 text-sm text-text no-underline hover:bg-surface"
        onclick={() => (open = false)}>Journal and Session history</a
      >
      <!-- eslint-enable svelte/no-navigation-without-resolve -->
      <button
        type="button"
        class="flex min-h-11 items-center px-3 text-left text-sm hover:bg-surface"
        onclick={() => choose(onseat)}>Your Characters</button
      >
      {#if isHost}
        <button
          type="button"
          class="flex min-h-11 items-center px-3 text-left text-sm hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
          disabled={endDisabled}
          onclick={() => choose(onend)}>{endLabel}</button
        >
      {/if}
    </div>
  {/if}
</div>
