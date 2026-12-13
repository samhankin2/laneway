<script lang="ts">
  import type { Snippet } from 'svelte'
  import { onMount } from 'svelte'
  import Icon from './Icon.svelte'

  /** A bottom sheet. `label` names it for screen readers; `head` replaces the title row. */
  let { title = '', onclose, children, head }: { title?: string; onclose: () => void; children: Snippet; head?: Snippet } = $props()

  let panel: HTMLDivElement | undefined = $state()
  const titleId = `sheet-${Math.random().toString(36).slice(2, 8)}`

  onMount(() => {
    const before = document.activeElement as HTMLElement | null
    panel?.focus()
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onclose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      before?.focus?.()
    }
  })
</script>

<div class="wrap">
  <button type="button" class="backdrop" aria-label="Close" tabindex="-1" onclick={onclose}></button>
  <div class="sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} tabindex="-1" bind:this={panel}>
    {#if head}
      <div id={titleId} class="head">{@render head()}</div>
    {:else}
      <div class="head">
        <h2 id={titleId}>{title}</h2>
        <button type="button" class="x" aria-label="Close" onclick={onclose}><Icon name="close" size={18} stroke={2.2} /></button>
      </div>
    {/if}
    {@render children()}
  </div>
</div>

<style>
  .wrap {
    position: fixed;
    inset: 0;
    z-index: 30;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
  }
  .backdrop {
    position: absolute;
    inset: 0;
    border: none;
    background: rgba(28, 27, 25, 0.45);
    cursor: pointer;
  }
  .sheet {
    position: relative;
    width: 100%;
    max-width: 640px;
    margin: 0 auto;
    max-height: 92dvh;
    overflow-y: auto;
    overscroll-behavior: contain;
    background: var(--paper);
    border-radius: 22px 22px 0 0;
    padding: 16px 20px calc(24px + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    gap: 16px;
    animation: up 0.2s ease-out;
  }
  .sheet:focus {
    outline: none;
  }
  @keyframes up {
    from {
      transform: translateY(28px);
      opacity: 0.6;
    }
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  h2 {
    font-size: 20px;
  }
  .x {
    width: 44px;
    height: 44px;
    flex: none;
    border-radius: 22px;
    border: none;
    background: var(--sunk);
    display: flex;
    align-items: center;
    justify-content: center;
  }
</style>
