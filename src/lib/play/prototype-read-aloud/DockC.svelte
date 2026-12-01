<script lang="ts">
  /**
   * PROTOTYPE variant C's mini player under the timeline. It appears while an entry is
   * generating or playing. After Stop it lingers for five seconds with Replay, then goes.
   */
  import { clear, play, reader, stop } from './reader.svelte'

  $effect(() => {
    if (reader.phase !== 'stopped') return
    const t = setTimeout(clear, 5000)
    return () => clearTimeout(t)
  })

  const who = $derived(reader.recap ? 'Previously' : (reader.voice ?? 'Narrator'))
  const jump = () =>
    document
      .getElementById(`entry-${reader.id}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
</script>

{#if reader.id}
  <div
    class="flex items-center gap-3 rounded-panel border border-border bg-raised px-3 py-2 text-xs"
  >
    <span class="font-semibold text-primary">🔊 {who}</span>
    <span class="min-w-0 flex-1 truncate text-muted">
      {#if reader.phase === 'generating'}Preparing…{:else if reader.phase === 'stopped'}Stopped{:else}{reader.text}{/if}
    </span>
    {#if reader.phase === 'playing'}
      <div class="h-1 w-20 overflow-hidden rounded-full bg-border">
        <div
          class="h-full bg-primary"
          style:width="{(reader.at / Math.max(1, reader.text.length)) * 100}%"
        ></div>
      </div>
    {/if}
    <button class="text-muted hover:text-primary" onclick={jump}>Jump to</button>
    {#if reader.phase === 'stopped'}
      <button
        class="font-medium text-primary"
        onclick={() =>
          play({ id: reader.id!, text: reader.text, voice: reader.voice, recap: reader.recap })}
        >↺ Replay</button
      >
      <button class="text-muted" aria-label="Dismiss" onclick={clear}>✕</button>
    {:else}
      <button class="font-medium text-primary" onclick={stop}>■ Stop</button>
    {/if}
  </div>
{/if}
