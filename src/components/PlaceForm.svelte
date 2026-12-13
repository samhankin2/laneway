<script lang="ts">
  import { untrack } from 'svelte'
  import { api, type PlaceInput } from '../lib/api'
  import { CATS, CAT_LABEL } from '../lib/cats'
  import { act, app, me, toast } from '../lib/state.svelte'
  import type { Cat, Deal, Draft, Place } from '../lib/types'

  /**
   * Add a place (no `place`) or edit one. `draft` prefills from a shared link.
   * `ondone` gets the saved place.
   */
  let {
    place = undefined,
    draft = undefined,
    saveLabel = 'Save to our list',
    source = 'app',
    ondone,
  }: { place?: Place; draft?: Draft; saveLabel?: string; source?: string; ondone: (p: Place | undefined) => void } = $props()

  // The fields start from the props once; the sheet remounts the form for another place.
  const seed = untrack(() => ({ place, draft }))
  const init = seed.place ?? seed.draft
  let name = $state(init?.name ?? '')
  let cat = $state<Cat>(init?.cat ?? 'food')
  let drinks = $state(init?.drinks ?? false)
  let area = $state(init?.area ?? '')
  let address = $state(init?.address ?? '')
  let link = $state(seed.place?.link ?? seed.draft?.url ?? '')
  let note = $state(seed.place?.note ?? (seed.draft?.caption ? `${seed.draft.handle ? `From ${seed.draft.handle}: ` : ""}${seed.draft.caption}` : ""))
  let eventDate = $state(seed.place?.eventDate ?? '')
  let eventTime = $state(seed.place?.eventTime ?? '')
  let keen = $state<string[]>(seed.place?.keen ?? (me() ? [me()!.id] : []))
  let coords = $state<{ lat: number; lng: number } | null>(seed.draft?.lat != null && seed.draft?.lng != null ? { lat: seed.draft.lat, lng: seed.draft.lng } : null)

  let hasDeal = $state(Boolean(seed.place?.deal))
  let deal = $state<Deal>(seed.place?.deal ? { ...seed.place.deal } : { title: '', when: '', days: [], ends: '', until: null, source: '', url: '' })

  let busy = $state(false)
  let reading = $state(false)
  const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
  const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

  async function readLink(): Promise<void> {
    if (!link.trim()) return
    reading = true
    try {
      const { draft: d } = await api.unfurl({ url: link.trim() })
      if (d.name && !name.trim()) name = d.name
      if (d.address && !address.trim()) address = d.address
      if (d.area && !area.trim()) area = d.area
      if (d.caption && !note.trim()) note = `${d.handle ? `From ${d.handle}: ` : ''}${d.caption}`
      if (!place) {
        cat = d.cat
        drinks = d.drinks
      }
      if (d.lat != null && d.lng != null) coords = { lat: d.lat, lng: d.lng }
      toast(d.name ? 'Filled in from the link. Check it over.' : "Couldn't read much from that link. Fill in the rest.")
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err))
    } finally {
      reading = false
    }
  }

  function toggleDay(i: number): void {
    deal.days = deal.days.includes(i) ? deal.days.filter((d) => d !== i) : [...deal.days, i].sort()
  }

  async function save(event: SubmitEvent): Promise<void> {
    event.preventDefault()
    if (!name.trim()) {
      toast('Give it a name')
      return
    }
    if (hasDeal && !deal.title.trim()) {
      toast('Say what the deal is, or turn it off')
      return
    }
    busy = true
    const body: PlaceInput = {
      name: name.trim(),
      cat,
      drinks: cat === 'food' && drinks,
      area: area.trim() || null,
      address: address.trim() || null,
      link: link.trim() || null,
      note: note.trim() || null,
      eventDate: cat === 'event' && eventDate ? eventDate : null,
      eventTime: cat === 'event' && eventTime ? eventTime : null,
      keen,
      deal: hasDeal
        ? { ...deal, title: deal.title.trim(), when: deal.when?.trim() || null, ends: deal.ends?.trim() || null, source: deal.source?.trim() || null, url: deal.url?.trim() || null, until: deal.until || null }
        : null,
    }
    if (coords && !place) Object.assign(body, coords)
    const r = place
      ? await act(() => api.updatePlace(place.id, body), 'Saved')
      : await act(() => api.addPlace({ ...body, source }), 'Saved to our list')
    busy = false
    if (r) ondone(r.place)
  }
</script>

<form class="stack-lg" onsubmit={save}>
  <div class="stack">
    <label class="field">
      {place ? 'Link' : 'Paste a link'} <span class="hint">Instagram post or Google Maps link</span>
      <input type="url" inputmode="url" bind:value={link} placeholder="https://" />
    </label>
    {#if link.trim() && !place?.link}
      <button type="button" class="btn outline" style="align-self: flex-start" disabled={reading} onclick={readLink}>{reading ? 'Reading the link…' : 'Fill in from the link'}</button>
    {/if}
  </div>

  <label class="field">
    Name
    <input bind:value={name} placeholder="e.g. That dumpling place on Russell St" maxlength="120" />
  </label>

  <div class="stack" style="gap: 6px">
    <span class="field">Type</span>
    <div class="pills">
      {#each CATS as c (c)}
        <button type="button" class="pill" aria-pressed={cat === c} onclick={() => (cat = c)}>{CAT_LABEL[c]}</button>
      {/each}
    </div>
    {#if cat === 'food'}
      <label class="check"><input type="checkbox" bind:checked={drinks} /> Mostly somewhere for a drink</label>
    {/if}
  </div>

  {#if cat === 'event'}
    <div class="two">
      <label class="field">Date, if it has one<input type="date" bind:value={eventDate} /></label>
      <label class="field">Starts<input type="time" bind:value={eventTime} /></label>
    </div>
  {/if}

  <div class="two">
    <label class="field">Area<input bind:value={area} placeholder="Fitzroy" maxlength="120" /></label>
    <label class="field">Address<input bind:value={address} placeholder="Street, suburb" maxlength="300" /></label>
  </div>
  {#if coords && !place}<p class="muted tiny">Location found in the link.</p>{/if}

  <label class="field">Note<textarea bind:value={note} maxlength="2000" placeholder="Get the pork buns"></textarea></label>

  {#if app.data.members.length > 1}
    <div class="stack" style="gap: 6px">
      <span class="field">Who's keen</span>
      <div class="pills">
        {#each app.data.members as m (m.id)}
          {@const on = keen.includes(m.id)}
          <button type="button" class="pill" aria-pressed={on} onclick={() => (keen = on ? keen.filter((k) => k !== m.id) : [...keen, m.id])}>{on ? `${m.name} is keen` : `${m.name}?`}</button>
        {/each}
      </div>
    </div>
  {/if}

  <div class="stack">
    <label class="check"><input type="checkbox" bind:checked={hasDeal} /> There's a deal on</label>
    {#if hasDeal}
      <div class="deal stack">
        <label class="field">The deal<input bind:value={deal.title} placeholder="Half-price pizzas" maxlength="120" /></label>
        <div class="stack" style="gap: 6px">
          <span class="field">Which nights <span class="hint">(for Tonight and Plan it)</span></span>
          <div class="days">
            {#each DAYS as d, i (i)}
              <button type="button" class="pill sm" aria-label={DAY_NAMES[i]} aria-pressed={deal.days.includes(i)} onclick={() => toggleDay(i)}>{d}</button>
            {/each}
          </div>
        </div>
        <label class="field">When, in words<input bind:value={deal.when} placeholder="Tuesdays, all night" maxlength="120" /></label>
        <div class="two">
          <label class="field">Ends<input type="date" bind:value={deal.until} /></label>
          <label class="field">Seen on<input bind:value={deal.source} placeholder="Their Instagram" maxlength="80" /></label>
        </div>
        <label class="field">Booking link<input type="url" bind:value={deal.url} placeholder="https://" maxlength="500" /></label>
      </div>
    {/if}
  </div>

  <button class="btn big primary" type="submit" disabled={busy}>{busy ? 'Saving…' : place ? 'Save changes' : saveLabel}</button>
</form>

<style>
  .check {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    font-size: 14px;
  }
  .check input {
    width: 20px;
    height: 20px;
    accent-color: var(--accent);
  }
  .deal {
    background: var(--deal);
    border-radius: 14px;
    padding: 14px;
  }
  .days {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 4px;
  }
  .days .pill {
    padding: 0;
  }
</style>
