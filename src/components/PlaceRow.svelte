<script lang="ts">
  import { dayLabel } from '../lib/dates'
  import { keenText, plansFor, ui } from '../lib/state.svelte'
  import { distance, distText } from '../lib/where.svelte'
  import { CAT_LABEL } from '../lib/cats'
  import type { Place } from '../lib/types'

  let { place, extra = false }: { place: Place; extra?: boolean } = $props()

  const d = $derived(distance(place))
  const next = $derived(plansFor(place.id)[0])
  const line = $derived(
    place.tried
      ? place.rating
        ? `Tried, rated ${place.rating} of 5`
        : 'Tried'
      : next
        ? `Planned ${dayLabel(next.date)}`
        : place.eventDate
          ? `On ${dayLabel(place.eventDate)}`
          : place.source === 'share' || place.source === 'instagram'
            ? 'Shared from Instagram'
            : '',
  )
</script>

<button type="button" class="card" onclick={() => (ui.place = place.id)}>
  <span class="main">
    <span class="name">{place.name}</span>
    <span class="meta">
      <span class={`chip ${place.cat}`}>{CAT_LABEL[place.cat]}</span>
      {#if place.area}<span class="area">{place.area}</span>{/if}
      {#if place.deal}<span class="chip deal">Deal</span>{/if}
    </span>
    {#if extra && line}<span class="extra">{line}</span>{/if}
  </span>
  <span class="side">
    <span class="dist">{distText(d)}</span>
    <span class="keen">{keenText(place)}</span>
  </span>
</button>

<style>
  .main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .name {
    font-size: 15px;
    font-weight: 600;
  }
  .meta {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 13px;
    color: var(--muted);
  }
  .area {
    min-width: 0;
  }
  .extra {
    font-size: 12px;
    color: var(--accent);
    font-weight: 600;
  }
  .side {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 5px;
    flex: none;
  }
  .dist {
    font-size: 14px;
    font-weight: 700;
  }
  .keen {
    font-size: 12px;
    color: var(--muted);
  }
</style>
