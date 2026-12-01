<script lang="ts">
  /**
   * PROTOTYPE variant B, "Footer + follow along": a labelled text action under the Narration.
   * Generating says "Preparing…" with Cancel. Playing dims what is still to come and shows a
   * progress line. Stop is a pause: the read part stays marked and offers Resume or From the start.
   * The label names the speaker ("as Mirela") and the Recap ("Read the recap").
   */
  import type { TimelineEntry } from '../timeline'
  import { clear, phaseOf, play, reader, stop } from './reader.svelte'

  let { entry }: { entry: Extract<TimelineEntry, { type: 'narration' }> } = $props()
  const phase = $derived(phaseOf(entry.id))
  const at = $derived(phase === 'idle' ? 0 : reader.at)
  const marked = $derived(phase === 'playing' || phase === 'stopped')
  const label = $derived(
    entry.recap ? 'Read the recap' : entry.voice ? `Read aloud as ${entry.voice}` : 'Read aloud'
  )
</script>

<li class="max-w-[85%] self-start rounded-panel bg-raised px-3 py-2 text-sm">
  {#if entry.audience}<span class="block text-xs text-muted">🔒 to {entry.audience.join(', ')}</span
    >{/if}
  {#if entry.recap}<span class="block text-xs font-semibold text-muted uppercase">Previously</span
    >{/if}
  {#if entry.voice}<span class="block text-xs font-semibold text-primary">{entry.voice}</span>{/if}
  {#if marked}
    <span class="whitespace-pre-wrap"
      ><span class="bg-primary/15">{entry.text.slice(0, at)}</span><span class="text-muted"
        >{entry.text.slice(at)}</span
      ></span
    >
  {:else}
    <span class="whitespace-pre-wrap">{entry.text}</span>
  {/if}
  {#if marked}
    <div class="mt-1.5 h-0.5 overflow-hidden rounded-full bg-border">
      <div
        class="h-full bg-primary transition-[width]"
        style:width="{(at / Math.max(1, entry.text.length)) * 100}%"
      ></div>
    </div>
  {/if}
  <div class="mt-1 flex items-center gap-3 text-xs">
    {#if phase === 'idle'}
      <button class="text-muted hover:text-primary" onclick={() => play(entry)}>▶ {label}</button>
    {:else if phase === 'generating'}
      <span class="animate-pulse text-muted">Preparing…</span>
      <button class="text-muted underline hover:text-danger" onclick={clear}>Cancel</button>
    {:else if phase === 'playing'}
      <button class="font-medium text-primary" onclick={stop}>■ Stop</button>
      <span class="text-muted">Reading{entry.voice ? ` as ${entry.voice}` : ''}…</span>
    {:else}
      <button class="font-medium text-primary" onclick={() => play(entry, reader.at)}
        >▶ Resume</button
      >
      <button class="text-muted hover:text-primary" onclick={() => play(entry)}
        >↺ From the start</button
      >
      <button class="text-muted hover:text-primary" onclick={clear}>✕</button>
    {/if}
  </div>
</li>
