<script lang="ts">
  /**
   * PROTOTYPE variant A, "Corner icon": a quiet round button in the bubble's top-right corner.
   * Generating spins, playing turns it into a filled Stop and rings the bubble. Stop is a reset:
   * the next press starts from the top. NPC and Recap get the same button; only the label changes.
   */
  import type { TimelineEntry } from '../timeline'
  import { phaseOf, play, stop } from './reader.svelte'

  let { entry }: { entry: Extract<TimelineEntry, { type: 'narration' }> } = $props()
  const phase = $derived(phaseOf(entry.id))
  const busy = $derived(phase === 'generating' || phase === 'playing')
  const label = $derived(
    busy
      ? 'Stop reading'
      : entry.recap
        ? 'Read the recap aloud'
        : entry.voice
          ? `Read aloud as ${entry.voice}`
          : 'Read aloud'
  )
</script>

<li
  class={[
    'group relative max-w-[85%] self-start rounded-panel bg-raised py-2 pr-10 pl-3 text-sm transition-shadow',
    busy && 'ring-2 ring-primary'
  ]}
>
  {#if entry.audience}<span class="block text-xs text-muted">🔒 to {entry.audience.join(', ')}</span
    >{/if}
  {#if entry.recap}<span class="block text-xs font-semibold text-muted uppercase">Previously</span
    >{/if}
  {#if entry.voice}<span class="block text-xs font-semibold text-primary">{entry.voice}</span>{/if}
  <span class="whitespace-pre-wrap">{entry.text}</span>
  <button
    aria-label={label}
    title={label}
    onclick={() => (busy ? stop() : play(entry))}
    class={[
      'absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full text-xs transition',
      busy
        ? 'bg-primary text-white'
        : 'text-muted opacity-40 group-hover:opacity-100 hover:bg-border focus-visible:opacity-100'
    ]}
  >
    {#if phase === 'generating'}
      <span class="size-3.5 animate-spin rounded-full border-2 border-white border-t-transparent"
      ></span>
    {:else if phase === 'playing'}■
    {:else}🔈{/if}
  </button>
</li>
