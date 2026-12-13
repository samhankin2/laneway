<script lang="ts">
  import { dealOn } from '../lib/cats'
  import { addDays, dayLabel, today, weekday } from '../lib/dates'
  import { acceptIdea, act, addPlan, app, toast, ui } from '../lib/state.svelte'
  import { distance, distText, here } from '../lib/where.svelte'
  import { api } from '../lib/api'
  import type { Deal, Idea, Place } from '../lib/types'

  let view = $state<'list' | 'tonight' | 'new'>('list')
  const h = $derived(here())

  interface Row {
    key: string
    deal: Deal
    venue: string
    area: string | null
    d: number | null
    tonight: boolean
    place?: Place
    idea?: Idea
  }
  const t = today()
  const wd = weekday(t)
  const live = (deal: Deal): boolean => !deal.until || deal.until >= t

  const onList = $derived<Row[]>(
    app.data.places
      .filter((p) => p.deal && live(p.deal))
      .map((p) => ({ key: p.id, deal: p.deal!, venue: p.name, area: p.area, d: distance(p, h), tonight: dealOn(p.deal, wd, t), place: p })),
  )
  const fresh = $derived<Row[]>(
    app.data.ideas
      .filter((i) => i.status === 'new' && i.deal && live(i.deal))
      .map((i) => ({ key: i.id, deal: i.deal!, venue: i.title, area: i.area, d: distance(i, h), tonight: dealOn(i.deal, wd, t), idea: i })),
  )
  const rows = $derived(
    (view === 'list' ? onList : view === 'new' ? fresh : [...onList, ...fresh].filter((r) => r.tonight)).slice().sort((a, b) => (a.d ?? 999) - (b.d ?? 999)),
  )

  /** The next night the deal runs, within a month. */
  function nextNight(deal: Deal): string | null {
    for (let i = 0; i < 31; i++) {
      const d = addDays(t, i)
      if (dealOn(deal, weekday(d), d)) return d
    }
    return null
  }

  async function planIt(r: Row): Promise<void> {
    const d = nextNight(r.deal)
    if (!d) {
      ui.place = r.place!.id
      toast('Pick a day for it')
      return
    }
    await addPlan({ date: d, placeId: r.place!.id }, `Added to ${dayLabel(d)}`)
  }
</script>

<div class="stack" style="gap: 14px">
  <div class="page-head">
    <h1>Deals</h1>
    <p class="small muted">Offers at places on our list, plus new ones from Gmail and Instagram. Add a deal from any place's page.</p>
  </div>
  <div class="seg" role="group" aria-label="Show">
    <button type="button" aria-pressed={view === 'list'} onclick={() => (view = 'list')}>On our list</button>
    <button type="button" aria-pressed={view === 'tonight'} onclick={() => (view = 'tonight')}>Tonight</button>
    <button type="button" aria-pressed={view === 'new'} onclick={() => (view = 'new')}>New</button>
  </div>
  {#each rows as r (r.key)}
    <div class="box stack" style="gap: 6px">
      <div class="row-between" style="align-items: center">
        <span class="pills" style="gap: 6px">
          <span class="chip deal">Deal</span>
          {#if r.tonight}<span class="chip near" style="font-weight: 700">Tonight</span>{/if}
        </span>
        <span class="tiny muted">{r.deal.source ?? (r.idea?.handle || '')}</span>
      </div>
      <div class="title">{r.deal.title}</div>
      <div style="font-size: 14px; font-weight: 600">{r.venue}</div>
      {#if r.area || r.d != null}<div class="small muted">{[r.area, r.d != null ? `${distText(r.d)} away` : null].filter(Boolean).join(', ')}</div>{/if}
      {#if r.deal.when || r.deal.ends || r.deal.until}
        <div class="small muted">{[r.deal.when, r.deal.ends ?? (r.deal.until ? `Until ${dayLabel(r.deal.until)}` : null)].filter(Boolean).join('. ')}.</div>
      {/if}
      <div class="btns">
        {#if r.place}
          {#if r.deal.url}
            <a class="btn primary" href={r.deal.url} target="_blank" rel="noopener">Book</a>
          {:else}
            <button type="button" class="btn primary" onclick={() => planIt(r)}>Plan it</button>
          {/if}
          <button type="button" class="btn" onclick={() => (ui.place = r.place!.id)}>Details</button>
        {:else if r.idea}
          <button type="button" class="btn primary" onclick={() => acceptIdea(r.idea!.id, 'Saved to our list, with the deal')}>Save</button>
          {#if r.deal.url}
            <a class="btn" href={r.deal.url} target="_blank" rel="noopener">Book</a>
          {:else}
            <button type="button" class="btn" onclick={() => act(() => api.ignoreIdea(r.idea!.id), 'Ignored')}>Not for us</button>
          {/if}
        {/if}
      </div>
    </div>
  {:else}
    <div class="empty">
      {view === 'list' ? 'No deals on our list yet. Open a place and add one.' : view === 'tonight' ? 'No deals on tonight.' : 'No new deals right now.'}
    </div>
  {/each}
</div>

<style>
  .title {
    font-size: 17px;
    font-weight: 700;
    line-height: 1.25;
  }
  .btns {
    display: flex;
    gap: 8px;
    padding-top: 6px;
  }
  .btns > * {
    flex: 1;
  }
</style>
