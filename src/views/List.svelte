<script lang="ts">
  import PlaceRow from '../components/PlaceRow.svelte'
  import { CATS, CAT_PLURAL } from '../lib/cats'
  import { today } from '../lib/dates'
  import { app, bothKeen } from '../lib/state.svelte'
  import { byDistance, here } from '../lib/where.svelte'
  import type { Cat } from '../lib/types'

  const KEY = 'laneway:list'
  const saved = JSON.parse(sessionStorage.getItem(KEY) ?? '{}')
  let cat = $state<'all' | Cat>(saved.cat ?? 'all')
  let status = $state<'todo' | 'both' | 'tried'>(saved.status ?? 'todo')
  $effect(() => sessionStorage.setItem(KEY, JSON.stringify({ cat, status })))

  const h = $derived(here())
  const list = $derived.by(() => {
    const t = today()
    let l = app.data.places.filter((p) => cat === 'all' || p.cat === cat)
    if (status === 'tried') l = l.filter((p) => p.tried)
    else l = l.filter((p) => !p.tried && (!p.eventDate || p.eventDate >= t) && (status !== 'both' || bothKeen(p)))
    return byDistance(l, h)
  })
  const past = $derived(status === 'todo' ? app.data.places.filter((p) => !p.tried && p.eventDate && p.eventDate < today()) : [])
</script>

<div class="stack" style="gap: 14px">
  <div class="page-head">
    <h1>Our list</h1>
    <p class="small muted">{list.length} {list.length === 1 ? 'place' : 'places'}{h.lat != null ? `, closest to ${h.short} first` : ', newest first'}</p>
  </div>
  <div class="pills" role="group" aria-label="Type">
    <button type="button" class="pill" aria-pressed={cat === 'all'} onclick={() => (cat = 'all')}>All</button>
    {#each CATS as c (c)}
      <button type="button" class="pill" aria-pressed={cat === c} onclick={() => (cat = c)}>{CAT_PLURAL[c]}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label="Show">
    <button type="button" aria-pressed={status === 'todo'} onclick={() => (status = 'todo')}>To try</button>
    <button type="button" aria-pressed={status === 'both'} onclick={() => (status = 'both')}>Both keen</button>
    <button type="button" aria-pressed={status === 'tried'} onclick={() => (status = 'tried')}>Tried</button>
  </div>
  {#each list as p (p.id)}
    <PlaceRow place={p} extra />
  {:else}
    <div class="empty">{status === 'tried' ? 'Nothing marked as tried yet.' : status === 'both' ? "Nothing you're both keen on yet. Try Swipe to decide." : 'Nothing here yet. Tap + to save a place.'}</div>
  {/each}
  {#if past.length}
    <h2 style="margin-top: 10px">Been and gone</h2>
    <p class="small muted">Events whose date has passed. Mark them tried or take them off.</p>
    {#each past as p (p.id)}
      <PlaceRow place={p} extra />
    {/each}
  {/if}
</div>
