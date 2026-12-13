<script lang="ts">
  import { onMount } from 'svelte'
  import { CAT_LABEL } from '../lib/cats'
  import { bothKeen, ui } from '../lib/state.svelte'
  import { distance, distText, here, untried } from '../lib/where.svelte'

  // From the five closest untried places, in a shuffled order so Spin again doesn't just walk the list.
  const pool = untried()
    .slice(0, 5)
    .map((p) => ({ p, r: Math.random() }))
    .sort((a, b) => a.r - b.r)
    .map((x) => x.p)
  let i = $state(0)
  const pick = $derived(pool.length ? pool[i % pool.length] : null)
  const h = here()
  const d = $derived(pick ? distance(pick, h) : null)

  const close = (): void => {
    ui.overlay = null
  }
  let card: HTMLDivElement | undefined = $state()
  onMount(() => {
    card?.focus()
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })
</script>

<div class="wrap">
  <button type="button" class="backdrop" aria-label="Close" tabindex="-1" onclick={close}></button>
  <div class="dialog" role="dialog" aria-modal="true" aria-label="Pick for us" tabindex="-1" bind:this={card}>
    {#if pick}
      <span class="small muted" style="font-weight: 600">How about...</span>
      <span class={`chip ${pick.cat}`}>{CAT_LABEL[pick.cat]}</span>
      <div class="name">{pick.name}</div>
      <div class="small muted" style="font-size: 14px">
        {d != null ? `${distText(d)} from ${h.short}` : pick.area ?? 'On our list'}{bothKeen(pick) ? ", and you're both keen." : '.'}
      </div>
      <div class="btns">
        <button type="button" class="btn big" onclick={() => i++} disabled={pool.length < 2}>Spin again</button>
        <button type="button" class="btn big primary" onclick={() => ((ui.place = pick.id), close())}>Let's do it</button>
      </div>
    {:else}
      <div class="name">Nothing left to try</div>
      <div class="small muted">Save a few more places first.</div>
      <button type="button" class="btn big" onclick={close}>Close</button>
    {/if}
  </div>
</div>

<style>
  .wrap {
    position: fixed;
    inset: 0;
    z-index: 35;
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
    gap: 12px;
    align-items: flex-start;
  }
  .dialog:focus {
    outline: none;
  }
  .name {
    font-family: var(--display);
    font-size: 26px;
    font-weight: 700;
    line-height: 1.15;
  }
  .btns {
    display: flex;
    gap: 10px;
    width: 100%;
    padding-top: 4px;
  }
  .btns .btn {
    flex: 1;
    font-size: 15px;
  }
</style>
