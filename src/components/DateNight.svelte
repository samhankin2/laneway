<script lang="ts">
  import Overlay from './Overlay.svelte'
  import { api } from '../lib/api'
  import { addDays, dayLabel, dayNum, dow, today } from '../lib/dates'
  import { app, navigate, refresh, toast, ui } from '../lib/state.svelte'
  import { byDistance, distance, distText, here } from '../lib/where.svelte'
  import type { Place } from '../lib/types'

  /**
   * Three stops close to where we are, from our own list: something to do,
   * dinner (food we haven't tried), a drink after (somewhere marked for a drink).
   */
  const h = here()
  const t = today()
  const pools = $derived({
    act: byDistance(app.data.places.filter((p) => p.cat !== 'food' && !p.tried && (!p.eventDate || p.eventDate >= t)), h),
    dinner: byDistance(app.data.places.filter((p) => p.cat === 'food' && !p.drinks && !p.tried), h),
    drink: byDistance(app.data.places.filter((p) => p.cat === 'food' && p.drinks), h),
  })
  let idx = $state({ act: 0, dinner: 0, drink: 0 })
  let night = $state(t)
  let busy = $state(false)

  const STOPS = [
    { key: 'act', label: 'Something to do', time: '17:00', shown: '5:00 pm', empty: 'No activities or events on our list yet' },
    { key: 'dinner', label: 'Dinner', time: '18:30', shown: '6:30 pm', empty: 'No food places to try on our list yet' },
    { key: 'drink', label: 'A drink after', time: '20:30', shown: '8:30 pm', empty: 'Mark a place as "somewhere for a drink" to see it here' },
  ] as const
  type Key = (typeof STOPS)[number]['key']
  const pickOf = (k: Key): Place | undefined => (pools[k].length ? pools[k][idx[k] % pools[k].length] : undefined)
  const chosen = $derived(STOPS.map((s) => ({ ...s, place: pickOf(s.key) })))
  const furthest = $derived(Math.max(...chosen.map((c) => (c.place ? distance(c.place, h) ?? 0 : 0))))
  const nights = Array.from({ length: 7 }, (_, i) => addDays(t, i))

  async function save(): Promise<void> {
    const stops = chosen.filter((c) => c.place)
    if (!stops.length) return
    busy = true
    let conflict: { planId: string; planned: string } | null = null
    try {
      for (const s of stops) {
        const r = await api.addPlan({ date: night, time: s.time, placeId: s.place!.id, label: 'Date', dinnerOut: s.key === 'dinner' })
        if (r.meal.status === 'conflict') conflict = { planId: r.plan.id, planned: r.meal.planned ?? 'A meal' }
      }
      await refresh()
      ui.overlay = null
      navigate(`#/cal/${night}`)
      toast('Date night is on our calendar')
      if (conflict) {
        const c = conflict
        ui.confirm = {
          message: `${c.planned} is planned for dinner on ${dayLabel(night)}. Swap it for eating out in the meal plan?`,
          yes: 'Eat out instead',
          no: 'Keep the meal',
          onYes: async () => {
            await api.updatePlan(c.planId, { replaceMeal: true })
            await refresh()
            toast('Meal plan says eating out')
          },
        }
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err))
    } finally {
      busy = false
    }
  }
</script>

<Overlay title="Date night builder" onclose={() => (ui.overlay = null)}>
  <p class="small muted">Three stops close to {h.short}, from our list. Tap Swap to change one.</p>
  {#each chosen as s, i (s.key)}
    <div class="stop">
      <span class="n">{i + 1}</span>
      <span class="stack" style="gap: 2px; flex: 1; min-width: 0">
        <span class="tiny muted" style="font-weight: 600">{s.label}, {s.shown}</span>
        {#if s.place}
          {@const d = distance(s.place, h)}
          <span style="font-size: 15px; font-weight: 600">{s.place.name}</span>
          <span class="tiny muted">{[s.place.area, d != null ? `${distText(d)} away` : null].filter(Boolean).join(', ')}</span>
        {:else}
          <span class="small muted">{s.empty}</span>
        {/if}
      </span>
      <button type="button" class="btn" style="min-height: 40px; color: var(--accent)" disabled={pools[s.key].length < 2} onclick={() => (idx[s.key] += 1)}>Swap</button>
    </div>
  {/each}
  {#if furthest > 0}<p class="small muted">The furthest stop is {distText(furthest)} from {h.short}.</p>{/if}
  <div class="stack" style="gap: 8px">
    <span class="field">Which night?</span>
    <div class="pills">
      {#each nights as d (d)}
        <button type="button" class="pill sm" aria-pressed={night === d} onclick={() => (night = d)}>{d === t ? 'Tonight' : `${dow(d)} ${dayNum(d)}`}</button>
      {/each}
    </div>
  </div>
  <button type="button" class="btn big primary" disabled={busy || !chosen.some((c) => c.place)} onclick={save}>
    {busy ? 'Saving…' : `Put it on our calendar, ${night === t ? 'tonight' : dayLabel(night)}`}
  </button>
</Overlay>

<style>
  .stop {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 16px;
    padding: 12px 12px 12px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .n {
    width: 36px;
    height: 36px;
    border-radius: 18px;
    background: var(--accent);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 15px;
    font-weight: 700;
    flex: none;
  }
</style>
