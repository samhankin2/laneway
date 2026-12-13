<script lang="ts">
  import Sheet from './Sheet.svelte'
  import Icon from './Icon.svelte'
  import PlaceForm from './PlaceForm.svelte'
  import { api } from '../lib/api'
  import { CAT_LABEL } from '../lib/cats'
  import { addDays, dayLabel, dow, dayNum, timeLabel, today } from '../lib/dates'
  import { act, addPlan, app, plansFor, sitOn, ui } from '../lib/state.svelte'
  import { distance, distText, here } from '../lib/where.svelte'
  import type { Place } from '../lib/types'

  let { place }: { place: Place } = $props()

  let editing = $state(false)
  let otherDay = $state('')
  let time = $state('')

  const close = (): void => {
    ui.place = null
  }
  const h = $derived(here())
  const d = $derived(distance(place, h))
  const locLine = $derived([place.area, d != null ? `${distText(d)} from ${h.short}` : null].filter(Boolean).join(', '))
  const planned = $derived(plansFor(place.id))
  const fixed = $derived(Boolean(place.eventDate))
  const eventOn = $derived(planned.some((p) => p.date === place.eventDate))
  // The next week, with free (no sit) days marked.
  const days = $derived(Array.from({ length: 8 }, (_, i) => addDays(today(), i)))

  async function update(patch: Parameters<typeof api.updatePlace>[1], done?: string): Promise<void> {
    await act(() => api.updatePlace(place.id, patch), done)
  }

  const toggleTried = (): Promise<void> => update({ tried: !place.tried }, place.tried ? 'Back on the to-try list' : 'Nice one, marked as tried')
  const rate = (n: number): Promise<void> => update({ rating: n === place.rating ? null : n, tried: true })

  function toggleKeen(id: string): Promise<void> {
    const keen = place.keen.includes(id) ? place.keen.filter((k) => k !== id) : [...place.keen, id]
    return update({ keen })
  }

  async function planOn(day: string): Promise<void> {
    const existing = planned.find((p) => p.date === day)
    if (existing) {
      await act(() => api.removePlan(existing.id), 'Taken off our calendar')
      return
    }
    await addPlan({ date: day, placeId: place.id, time: time || (fixed ? place.eventTime : null) })
  }

  function directions(): void {
    const q = place.lat != null && place.lng != null ? `${place.lat},${place.lng}` : [place.name, place.address ?? place.area, 'Melbourne'].filter(Boolean).join(', ')
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`, '_blank', 'noopener')
  }

  async function cookAtHome(): Promise<void> {
    await act(() => api.addWant(`${place.name} (make it at home)`), 'Added to the HealthLog want-to-make list')
  }

  async function remove(): Promise<void> {
    ui.confirm = {
      message: `Take ${place.name} off our list?`,
      yes: 'Remove it',
      no: 'Keep it',
      onYes: async () => {
        await act(() => api.removePlace(place.id), 'Taken off our list')
        close()
      },
    }
  }

  const whenLine = $derived(
    fixed
      ? `Set date: ${dayLabel(place.eventDate!)}${place.eventTime ? `, ${timeLabel(place.eventTime)}` : ''}`
      : planned.length
        ? `On our calendar: ${planned.map((p) => dayLabel(p.date)).join(', ')}. Tap a day again to remove it.`
        : 'Pick a day. Free days (no sit) are marked.',
  )
</script>

<Sheet onclose={close}>
  {#snippet head()}
    <span class={`chip ${place.cat}`}>{CAT_LABEL[place.cat]}{place.drinks ? ', drinks' : ''}</span>
    <span class="tools">
      <button type="button" class="round" aria-label={editing ? 'Stop editing' : 'Edit'} aria-pressed={editing} onclick={() => (editing = !editing)}><Icon name="edit" size={18} /></button>
      <button type="button" class="round" aria-label="Close" onclick={close}><Icon name="close" size={18} stroke={2.2} /></button>
    </span>
  {/snippet}

  {#if editing}
    <PlaceForm {place} ondone={() => (editing = false)} />
    <button type="button" class="btn danger" onclick={remove}>Take it off our list</button>
  {:else}
    <div class="stack" style="gap: 6px">
      <h2 class="name">{place.name}</h2>
      {#if locLine}<p class="muted small" style="font-size: 14px">{locLine}</p>{/if}
      {#if place.note}<p class="note">{place.note}</p>{/if}
      {#if place.link}<a class="small" href={place.link} target="_blank" rel="noopener">{place.link.includes('instagram.com') ? 'Open the Instagram post' : 'Open the link'}</a>{/if}
    </div>

    {#if place.deal}
      <div class="deal">
        <span class="label">Deal</span>
        <span class="title">{place.deal.title}</span>
        {#if place.deal.when || place.deal.ends}<span class="when">{[place.deal.when, place.deal.ends].filter(Boolean).join('. ')}.</span>{/if}
        {#if place.deal.url}<a href={place.deal.url} target="_blank" rel="noopener">Book or see the offer</a>{/if}
      </div>
    {/if}

    <div class="two-btn">
      <button type="button" class={`btn big ${place.tried ? 'done' : 'primary'}`} onclick={toggleTried}>{place.tried ? 'Tried it' : 'Mark as tried'}</button>
      <button type="button" class="btn big directions" onclick={directions}>Directions</button>
    </div>

    <div class="stack" style="gap: 6px">
      <div class="lab"><span>Rate it</span><span class="chip idea">Claude's idea</span></div>
      <div class="stars">
        {#each [1, 2, 3, 4, 5] as n (n)}
          <button type="button" aria-label={`Rate ${n} of 5`} aria-pressed={(place.rating ?? 0) >= n} onclick={() => rate(n)} class:on={(place.rating ?? 0) >= n}>
            <Icon name="star" size={28} stroke={1.6} fill={(place.rating ?? 0) >= n ? '#C98A12' : 'none'} />
          </button>
        {/each}
      </div>
    </div>

    <div class="stack" style="gap: 8px">
      <div class="lab"><span>Who's keen</span><span class="chip idea">Claude's idea</span></div>
      <div class="pills">
        {#each app.data.members as m (m.id)}
          {@const on = place.keen.includes(m.id)}
          <button type="button" class="pill" aria-pressed={on} onclick={() => toggleKeen(m.id)}>{on ? `${m.name} is keen` : `${m.name}?`}</button>
        {/each}
      </div>
    </div>

    <div class="stack" style="gap: 8px">
      <span class="lab">Add to our calendar</span>
      <span class="muted small">{whenLine}</span>
      {#if fixed}
        <div class="pills">
          <button type="button" class="pill sm" aria-pressed={eventOn} onclick={() => planOn(place.eventDate!)}>{eventOn ? 'On our calendar' : `Add ${dayLabel(place.eventDate!)}`}</button>
        </div>
      {:else}
        <div class="pills">
          {#each days as day (day)}
            {@const on = planned.some((p) => p.date === day)}
            <button type="button" class="pill sm" aria-pressed={on} onclick={() => planOn(day)}>
              {day === today() ? 'Today' : `${dow(day)} ${dayNum(day)}`}{!on && app.data.sits.length && !sitOn(day) ? ', free' : ''}
            </button>
          {/each}
        </div>
        <div class="two">
          <label class="field">Another day<input type="date" min={today()} bind:value={otherDay} /></label>
          <label class="field">Time<input type="time" bind:value={time} /></label>
        </div>
        {#if otherDay}
          <button type="button" class="btn outline" onclick={() => planOn(otherDay).then(() => (otherDay = ''))}>Add {dayLabel(otherDay)}</button>
        {/if}
      {/if}
    </div>

    {#if place.cat === 'food'}
      <div class="box stack">
        <span class="small" style="color: #3f3c37">HealthLog: a dinner here on our calendar marks that night as eating out in the meal plan.</span>
        <button type="button" class="btn outline" style="align-self: flex-start" onclick={cookAtHome}>Try cooking it at home</button>
      </div>
    {/if}

    {#if !place.deal}
      <button type="button" class="btn text" style="align-self: flex-start" onclick={() => (editing = true)}>Add a deal or edit details</button>
    {/if}
    {#if place.lat == null}
      <p class="muted tiny">No location yet, so no distance. Edit it to add an address or a Google Maps link.</p>
    {/if}
  {/if}
</Sheet>

<style>
  .tools {
    display: flex;
    gap: 8px;
  }
  .round {
    width: 44px;
    height: 44px;
    border-radius: 22px;
    border: none;
    background: var(--sunk);
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .round[aria-pressed='true'] {
    background: var(--accent);
    color: #fff;
  }
  .name {
    font-size: 24px;
  }
  .note {
    font-size: 14px;
    line-height: 1.45;
    white-space: pre-line;
  }
  .deal {
    background: var(--deal);
    border-radius: 14px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .deal .label {
    font-size: 12px;
    font-weight: 700;
    color: var(--deal-ink);
  }
  .deal .title {
    font-size: 15px;
    font-weight: 600;
  }
  .deal .when {
    font-size: 13px;
    color: #5a3a00;
  }
  .deal a {
    font-size: 13px;
    color: var(--deal-ink);
    font-weight: 600;
  }
  .two-btn {
    display: flex;
    gap: 10px;
  }
  .two-btn .btn {
    width: auto;
    flex: 1;
    font-size: 15px;
    min-height: 48px;
  }
  .two-btn .directions {
    flex: 0 0 auto;
  }
  .lab {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    font-weight: 600;
  }
  .stars {
    display: flex;
    gap: 2px;
  }
  .stars button {
    width: 44px;
    height: 44px;
    border: none;
    background: none;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #8a8278;
  }
  .stars button.on {
    color: #a06d0b;
  }
</style>
