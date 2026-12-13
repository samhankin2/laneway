<script lang="ts">
  import { untrack } from 'svelte'
  import Icon from '../components/Icon.svelte'
  import { CAT_LABEL, SIT_COLOURS } from '../lib/cats'
  import { dayLabel, dayNum, monthGrid, monthKey, monthLabel, rangeLabel, shiftMonth, timeLabel, today } from '../lib/dates'
  import { addPlan, app, navigate, sitOn, ui } from '../lib/state.svelte'
  import type { Day, Plan } from '../lib/types'

  let { day }: { day: Day } = $props()

  const sel = $derived(day || today())
  let month = $state(untrack(() => monthKey(day || today())))
  $effect(() => {
    if (day) month = monthKey(day)
  })

  const sits = $derived([...app.data.sits].sort((a, b) => a.start.localeCompare(b.start)))
  const colourOf = (id: string): string => SIT_COLOURS[Math.max(0, sits.findIndex((s) => s.id === id)) % SIT_COLOURS.length]
  const lastSitEnd = $derived(sits.length ? sits[sits.length - 1].end : '')
  // Free day: no sit booked, from today up to our last sit (after that, every day would be "free").
  const isFree = (d: Day): boolean => Boolean(sits.length) && d >= today() && d <= lastSitEnd && !sitOn(d)
  const plansOn = (d: Day): Plan[] => app.data.plans.filter((p) => p.date === d)

  const cells = $derived(monthGrid(month))
  const legend = $derived(sits.filter((s) => s.end >= `${month}-01` && s.start <= `${month}-31`))
  const selSit = $derived(sitOn(sel))
  const entries = $derived(plansOn(sel))
  const selFree = $derived(isFree(sel) || (!sits.length && sel >= today() && entries.length === 0))
  const suggestions = $derived(
    selFree
      ? app.data.places.filter((p) => !p.tried && !p.eventDate && !app.data.plans.some((x) => x.placeId === p.id && x.date >= today())).slice(0, 3)
      : [],
  )

  function chip(p: Plan): { label: string; cls: string } {
    const place = p.placeId ? app.data.places.find((x) => x.id === p.placeId) : null
    if (place) return { label: CAT_LABEL[place.cat], cls: place.cat }
    return { label: p.label ?? 'Plan', cls: 'plan' }
  }
  function open(p: Plan): void {
    ui.overlay = { plan: p.id }
  }
</script>

<div class="stack" style="gap: 14px">
  <div class="page-head">
    <h1>Our calendar</h1>
    <p class="small muted">Sits and plans for us two. Kept apart from Google Calendar.</p>
  </div>

  <div class="cal">
    <div class="head">
      <button type="button" class="nav" aria-label="Previous month" onclick={() => (month = shiftMonth(month, -1))}><Icon name="left" size={18} /></button>
      <span class="mt">{monthLabel(month)}</span>
      <button type="button" class="nav" aria-label="Next month" onclick={() => (month = shiftMonth(month, 1))}><Icon name="right" size={18} /></button>
    </div>
    <div class="grid dows" aria-hidden="true"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div>
    <div class="grid">
      {#each cells as d, i (d ?? `b${i}`)}
        {#if d}
          {@const st = sitOn(d)}
          {@const has = plansOn(d).length > 0}
          {@const free = isFree(d)}
          <button
            type="button"
            class="day"
            class:sel={d === sel}
            class:today={d === today()}
            class:free
            class:past={d < today()}
            aria-label={`${dayLabel(d)}${st ? `, sit in ${st.name}` : free ? ', free day' : ''}${has ? ', has plans' : ''}`}
            aria-pressed={d === sel}
            onclick={() => navigate(`#/cal/${d}`)}
          >
            <span class="num">{dayNum(d)}</span>
            <span class="band" style={`background: ${st ? colourOf(st.id) : 'transparent'}`}></span>
            <span class="dot" class:on={has}></span>
          </button>
        {:else}
          <span></span>
        {/if}
      {/each}
    </div>
    <div class="legend">
      {#each legend as s (s.id)}
        <button type="button" class="lg" onclick={() => (ui.overlay = { sit: s.id })}><span class="sw" style={`background: ${colourOf(s.id)}`}></span>{s.name}</button>
      {/each}
      {#if sits.length}<span class="lg"><span class="fr"></span>Free day</span>{/if}
      <button type="button" class="lg add" onclick={() => (ui.overlay = { sit: 'new' })}>+ Add a sit</button>
    </div>
  </div>

  <section class="stack">
    <div class="stack" style="gap: 3px">
      <h2>{dayLabel(sel)}</h2>
      <span class="sitline">
        <span class="sw" style={`background: ${selSit ? colourOf(selSit.id) : 'var(--free-line)'}`}></span>
        {#if selSit}
          <button type="button" class="btn text small" style="min-height: 0; padding: 0" onclick={() => (ui.overlay = { sit: selSit.id })}>Sit in {selSit.name}, {rangeLabel(selSit.start, selSit.end)}</button>
        {:else}
          {sits.length ? (sel >= today() ? 'Free day, no sit booked' : 'No sit') : 'No sits on the calendar yet'}
        {/if}
      </span>
    </div>
    {#each entries as p (p.id)}
      {@const c = chip(p)}
      <button type="button" class="card" onclick={() => open(p)}>
        <span class="time">{p.time ? timeLabel(p.time) : 'Any time'}</span>
        <span class="et">{p.title}{#if p.dinnerOut}<span class="small muted sub">Dinner out</span>{/if}</span>
        <span class={`chip ${c.cls}`}>{c.label}</span>
      </button>
    {:else}
      <p class="small muted">Nothing planned yet.</p>
    {/each}
    <button type="button" class="btn outline" style="align-self: flex-start" onclick={() => (ui.overlay = { newPlan: sel })}><Icon name="plus" size={18} /> Add a plan</button>

    {#if selFree && suggestions.length}
      <div class="freebox">
        <div class="fh"><span>{sits.length ? 'No sit this day. Make it count?' : 'Nothing on. Make it count?'}</span><span class="chip idea">Claude's idea</span></div>
        {#each suggestions as s (s.id)}
          <div class="fs">
            <button type="button" class="fn" onclick={() => (ui.place = s.id)}><span class="n">{s.name}</span><span class="tiny muted">{CAT_LABEL[s.cat]}{s.area ? `, ${s.area}` : ''}</span></button>
            <button type="button" class="btn primary" onclick={() => addPlan({ date: sel, placeId: s.id })}>Plan it</button>
          </div>
        {/each}
      </div>
    {/if}
  </section>
</div>

<style>
  .cal {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 18px;
    padding: 12px 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .mt {
    font-family: var(--display);
    font-size: 17px;
    font-weight: 700;
  }
  .nav {
    width: 44px;
    height: 44px;
    border-radius: 22px;
    border: none;
    background: transparent;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 4px;
  }
  .dows {
    font-size: 11px;
    font-weight: 600;
    color: var(--muted);
    text-align: center;
  }
  .day {
    height: 48px;
    border-radius: 10px;
    border: 2px solid transparent;
    background: var(--card);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    padding: 0;
  }
  .day.free {
    background: var(--free);
  }
  .day.today {
    border-color: var(--accent);
  }
  .day.past {
    color: var(--faint);
  }
  .day.sel {
    background: var(--accent);
    color: #fff;
    border-color: var(--accent);
  }
  .num {
    font-size: 14px;
    font-weight: 600;
  }
  .band {
    width: 22px;
    height: 4px;
    border-radius: 2px;
  }
  .dot {
    width: 5px;
    height: 5px;
    border-radius: 3px;
  }
  .dot.on {
    background: var(--accent);
  }
  .day.sel .dot.on {
    background: #fff;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 12px;
    padding: 4px 4px 0;
    font-size: 12px;
    color: var(--muted);
    align-items: center;
  }
  .lg {
    display: flex;
    align-items: center;
    gap: 5px;
    border: none;
    background: none;
    padding: 0;
    min-height: 32px;
    color: inherit;
    font-size: 12px;
  }
  .lg.add {
    color: var(--accent);
    font-weight: 600;
  }
  .sw {
    width: 14px;
    height: 4px;
    border-radius: 2px;
    display: inline-block;
  }
  .fr {
    width: 12px;
    height: 12px;
    border-radius: 3px;
    background: var(--free);
    border: 1px solid var(--free-line);
  }
  .sitline {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    color: var(--muted);
  }
  .time {
    width: 64px;
    font-size: 13px;
    font-weight: 600;
    color: var(--accent);
    flex: none;
  }
  .et {
    flex: 1;
    min-width: 0;
    font-size: 15px;
    font-weight: 600;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .et .sub {
    font-weight: 400;
  }
  .freebox {
    background: var(--free);
    border: 1px solid var(--free-line);
    border-radius: 16px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .fh {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 14px;
    font-weight: 600;
  }
  .fs {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .fn {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
    text-align: left;
    border: none;
    background: none;
    padding: 0;
  }
  .fn .n {
    font-size: 14px;
    font-weight: 600;
  }
</style>
