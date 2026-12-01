<script lang="ts">
  /** PROTOTYPE switcher: cycles `?variant=` with the arrows or ← →. Dev builds only. */
  import { goto } from '$app/navigation'
  import { page } from '$app/state'

  let { variants, status = '' }: { variants: [key: string, name: string][]; status?: string } =
    $props()

  const current = $derived(page.url.searchParams.get('variant') ?? variants[0][0])
  const index = $derived(
    Math.max(
      0,
      variants.findIndex(([k]) => k === current)
    )
  )

  function step(by: number) {
    const [key] = variants[(index + by + variants.length) % variants.length]
    const url = new URL(page.url.href)
    url.searchParams.set('variant', key)
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- prototype, same route
    goto(url, { replace: true, shallow: true })
  }

  function onkeydown(e: KeyboardEvent) {
    const t = e.target as HTMLElement
    if (t.closest('input, textarea, select, [contenteditable]')) return
    if (e.key === 'ArrowLeft') step(-1)
    if (e.key === 'ArrowRight') step(1)
  }
</script>

<svelte:window {onkeydown} />
{#if import.meta.env.DEV}
  <div
    class="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-black px-4 py-2 font-mono text-xs text-white shadow-lg"
  >
    <button aria-label="Previous variant" onclick={() => step(-1)}>◀</button>
    <span>{variants[index][0]} ({variants[index][1]})</span>
    <button aria-label="Next variant" onclick={() => step(1)}>▶</button>
    {#if status}<span class="border-l border-white/30 pl-3 text-white/70">{status}</span>{/if}
  </div>
{/if}
