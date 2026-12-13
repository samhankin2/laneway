<script lang="ts">
  import { onMount } from 'svelte'
  import { ui } from '../lib/state.svelte'

  const c = ui.confirm!
  let busy = $state(false)
  let yesBtn: HTMLButtonElement | undefined = $state()
  const close = (): void => {
    ui.confirm = null
  }
  async function yes(): Promise<void> {
    busy = true
    try {
      await c.onYes()
    } finally {
      busy = false
      close()
    }
  }
  onMount(() => {
    yesBtn?.focus()
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })
</script>

<div class="wrap">
  <button type="button" class="backdrop" aria-label="Close" tabindex="-1" onclick={close}></button>
  <div class="dialog" role="alertdialog" aria-modal="true" aria-label="Check">
    <p>{c.message}</p>
    <div class="btns">
      <button type="button" class="btn big" onclick={close}>{c.no}</button>
      <button type="button" class="btn big primary" disabled={busy} bind:this={yesBtn} onclick={yes}>{c.yes}</button>
    </div>
  </div>
</div>

<style>
  .wrap {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
  }
  .backdrop {
    position: absolute;
    inset: 0;
    border: none;
    background: rgba(28, 27, 25, 0.5);
  }
  .dialog {
    position: relative;
    width: 100%;
    max-width: 420px;
    background: var(--card);
    border-radius: 22px;
    padding: 22px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  p {
    font-size: 16px;
    line-height: 1.45;
  }
  .btns {
    display: flex;
    gap: 10px;
  }
  .btns .btn {
    flex: 1;
    font-size: 15px;
  }
</style>
