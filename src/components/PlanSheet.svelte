<script lang="ts">
  import { untrack } from 'svelte'
  import Sheet from './Sheet.svelte'
  import { api } from '../lib/api'
  import { dayLabel } from '../lib/dates'
  import { act, addPlan, app, updatePlan, ui } from '../lib/state.svelte'
  import type { Day, Plan } from '../lib/types'

  /** Edit a plan on our calendar, or add one (`day`). */
  let { plan = undefined, day = undefined }: { plan?: Plan; day?: Day } = $props()

  // Fields start from the props once; the sheet is keyed by plan / day.
  const seed = untrack(() => ({ plan, day }))
  let title = $state(seed.plan?.title ?? '')
  let date = $state(seed.plan?.date ?? seed.day ?? '')
  let time = $state(seed.plan?.time ?? '')
  let placeId = $state(seed.plan?.placeId ?? '')
  let dinnerOut = $state(seed.plan?.dinnerOut ?? false)
  let note = $state(seed.plan?.note ?? '')
  let busy = $state(false)

  const place = $derived(placeId ? app.data.places.find((p) => p.id === placeId) : undefined)
  const choices = $derived([...app.data.places].filter((p) => !p.tried).sort((a, b) => a.name.localeCompare(b.name)))
  const close = (): void => {
    ui.overlay = null
  }

  async function save(event: SubmitEvent): Promise<void> {
    event.preventDefault()
    if (!title.trim() && !placeId) return
    busy = true
    const body = { date, time: time || null, title: title.trim() || undefined, placeId: placeId || null, dinnerOut, note: note.trim() || null }
    if (plan) await updatePlan(plan.id, body, 'Saved')
    else await addPlan(body)
    busy = false
    close()
  }

  function remove(): void {
    if (!plan) return
    ui.confirm = {
      message: `Take ${plan.title} off ${dayLabel(plan.date)}?${plan.inMealPlan ? ' The meal plan goes back to an empty night.' : ''}`,
      yes: 'Remove',
      no: 'Keep',
      onYes: async () => {
        await act(() => api.removePlan(plan.id), 'Taken off our calendar')
        close()
      },
    }
  }
</script>

<Sheet title={plan ? 'Our plan' : `Plan for ${date ? dayLabel(date) : 'a day'}`} onclose={close}>
  <form class="stack-lg" onsubmit={save}>
    {#if !plan}
      <label class="field">
        From our list <span class="hint">(or type your own below)</span>
        <select bind:value={placeId} onchange={() => { const p = app.data.places.find((x) => x.id === placeId); if (p) { title = ''; dinnerOut = p.cat === 'food' && !p.drinks } }}>
          <option value="">Something else</option>
          {#each choices as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
        </select>
      </label>
    {/if}
    <label class="field">What<input bind:value={title} placeholder={place?.name ?? 'UK friend arrives'} maxlength="160" required={!placeId} /></label>
    <div class="two">
      <label class="field">Day<input type="date" bind:value={date} required /></label>
      <label class="field">Time <span class="hint">(optional)</span><input type="time" bind:value={time} /></label>
    </div>
    <label class="check"><input type="checkbox" bind:checked={dinnerOut} /> Dinner out that night (the meal plan says eating out)</label>
    <label class="field">Note<textarea bind:value={note} maxlength="1000"></textarea></label>
    {#if plan?.inMealPlan}<p class="small muted">In the meal plan as eating out.</p>{/if}
    <button class="btn big primary" type="submit" disabled={busy || !date}>{plan ? 'Save' : 'Add to our calendar'}</button>
    {#if plan?.placeId && app.data.places.some((p) => p.id === plan.placeId)}
      <button type="button" class="btn" onclick={() => ((ui.place = plan.placeId), close())}>Open the place</button>
    {/if}
    {#if plan}<button type="button" class="btn danger" onclick={remove}>Take it off our calendar</button>{/if}
  </form>
</Sheet>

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
    flex: none;
    accent-color: var(--accent);
  }
</style>
