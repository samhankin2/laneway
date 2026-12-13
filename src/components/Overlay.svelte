<script lang="ts">
  import type { Snippet } from 'svelte'
  import { onMount } from 'svelte'
  import Icon from './Icon.svelte'

  /** A full-screen panel over the app (swipe, date night). */
  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props()
  let panel: HTMLDivElement | undefined = $state()
  onMount(() => {
    panel?.focus()
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onclose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  })
</script>

<div class="full" role="dialog" aria-modal="true" aria-label={title} tabindex="-1" bind:this={panel}>
  <div class="inner">
    <div class="head">
      <h2>{title}</h2>
      <button type="button" class="x" aria-label="Close" onclick={onclose}><Icon name="close" size={18} stroke={2.2} /></button>
    </div>
    {@render children()}
  </div>
</div>

<style>
  .full {
    position: fixed;
    inset: 0;
    z-index: 25;
    background: var(--paper);
    overflow-y: auto;
  }
  .full:focus {
    outline: none;
  }
  .inner {
    max-width: 640px;
    margin: 0 auto;
    padding: calc(16px + env(safe-area-inset-top)) 20px calc(24px + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  h2 {
    font-size: 22px;
  }
  .x {
    width: 44px;
    height: 44px;
    border-radius: 22px;
    border: none;
    background: var(--sunk);
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }
</style>
