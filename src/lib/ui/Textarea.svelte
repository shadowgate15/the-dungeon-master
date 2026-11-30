<script lang="ts">
  import type { HTMLTextareaAttributes } from 'svelte/elements'

  type Props = {
    value?: HTMLTextareaAttributes['value']
    size?: 'sm' | 'md'
  } & Omit<HTMLTextareaAttributes, 'value'>

  let { value = $bindable(), size = 'md', class: className, ...rest }: Props = $props()
</script>

<textarea
  bind:value
  class={[
    'block w-full rounded-control border border-control-border bg-raised text-text placeholder:text-muted',
    'focus:border-control-border focus:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
    'disabled:cursor-not-allowed disabled:opacity-50',
    size === 'sm' ? 'px-2 py-1 text-base sm:text-sm' : 'px-3 py-2 text-base',
    className
  ]}
  {...rest}></textarea>
