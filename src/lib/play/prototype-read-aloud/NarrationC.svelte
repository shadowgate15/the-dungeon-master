<script lang="ts">
  /**
   * PROTOTYPE variant C, "Gutter + dock": the button sits outside the bubble in a left gutter,
   * so the text column stays clean. The entry being read gets an accent rule, and the
   * timeline docks a mini player (DockC) with who is speaking, progress, Jump to and Stop.
   * NPC entries show the speaker's initial in the gutter button.
   */
  import type { TimelineEntry } from '../timeline'
  import { phaseOf, play, stop } from './reader.svelte'

  let { entry }: { entry: Extract<TimelineEntry, { type: 'narration' }> } = $props()
  const phase = $derived(phaseOf(entry.id))
  const busy = $derived(phase === 'generating' || phase === 'playing')
  const label = $derived(
    busy ? 'Stop reading' : entry.voice ? `Read aloud as ${entry.voice}` : 'Read aloud'
  )
</script>

<li id="entry-{entry.id}" class="flex max-w-[90%] items-start gap-2 self-start">
  <button
    aria-label={label}
    title={label}
    onclick={() => (busy ? stop() : play(entry))}
    class={[
      'mt-1 grid size-7 shrink-0 place-items-center rounded-full border text-[11px] font-semibold',
      busy
        ? 'border-primary bg-primary text-white'
        : 'border-border text-muted hover:border-primary hover:text-primary'
    ]}
  >
    {#if phase === 'generating'}<span class="animate-pulse">…</span>
    {:else if phase === 'playing'}■
    {:else if entry.voice}{entry.voice.replace(/^the /i, '')[0].toUpperCase()}
    {:else}▶{/if}
  </button>
  <div
    class={[
      'rounded-panel border-l-4 bg-raised px-3 py-2 text-sm',
      busy ? 'border-primary' : 'border-transparent'
    ]}
  >
    {#if entry.audience}<span class="block text-xs text-muted"
        >🔒 to {entry.audience.join(', ')}</span
      >{/if}
    {#if entry.recap}<span class="block text-xs font-semibold text-muted uppercase">Previously</span
      >{/if}
    {#if entry.voice}<span class="block text-xs font-semibold text-primary">{entry.voice}</span
      >{/if}
    <span class="whitespace-pre-wrap">{entry.text}</span>
  </div>
</li>
