<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import { api } from '../lib/api'
  import { addDays, dayNum, dow, monday, rangeLabel, today } from '../lib/dates'
  import { act, app } from '../lib/state.svelte'
  import type { Night, Want } from '../lib/types'

  // The week ahead: on a Sunday that's next week (when it gets planned).
  const thisWeek = monday(addDays(today(), 1))
  let start = $state(thisWeek)
  let nights = $state<Night[] | null>(null)
  let wants = $state<Want[]>([])
  let error = $state('')
  let wantText = $state('')

  const days = $derived(Array.from({ length: 7 }, (_, i) => addDays(start, i)))

  async function load(): Promise<void> {
    error = ''
    try {
      const [w, ws] = await Promise.all([api.nights(start, 7), api.wants()])
      nights = w.week.entries
      wants = ws.wants
    } catch (err) {
      error = err instanceof Error ? err.message : String(err)
    }
  }
  $effect(() => {
    void start
    void app.data.plans // a plan added elsewhere may have changed a night
    void load()
  })

  const plansOut = (d: string) => app.data.plans.filter((p) => p.date === d && p.dinnerOut)

  async function toggle(): Promise<void> {
    const on = !app.data.settings.mealSync
    const r = await act(() => api.setSettings({ mealSync: on }), on ? 'Linked: dinners out show in the meal plan' : 'Paused: the meal plan ignores our calendar')
    if (r && on && r.marked) await load()
  }

  async function addWant(event: SubmitEvent): Promise<void> {
    event.preventDefault()
    if (!wantText.trim()) return
    const r = await act(() => api.addWant(wantText.trim()), 'Added to the want-to-make list')
    if (r) {
      wantText = ''
      await load()
    }
  }

  // The mealplan app lives next door on the same Pages site.
  const mealplanUrl = new URL('../mealplan/', window.location.href).toString()
</script>

<div class="stack" style="gap: 14px">
  <div class="page-head">
    <h1>Meal plan</h1>
    <div class="weeknav">
      <button type="button" class="nav" aria-label="Previous week" onclick={() => (start = addDays(start, -7))}><Icon name="left" size={18} /></button>
      <span class="small muted">{start === thisWeek ? 'This week' : 'Week'}, {dow(start)} {rangeLabel(start, addDays(start, 6))}</span>
      <button type="button" class="nav" aria-label="Next week" onclick={() => (start = addDays(start, 7))}><Icon name="right" size={18} /></button>
    </div>
  </div>

  <div class="box link">
    <span class="ico"><Icon name="fork" size={22} /></span>
    <span class="stack" style="gap: 2px; flex: 1; min-width: 0">
      <span style="font-size: 15px; font-weight: 600">Linked to HealthLog</span>
      <span class="tiny muted" style="line-height: 1.35">{app.data.settings.mealSync ? 'Dinners out on our calendar show up in the meal plan.' : 'Paused. The meal plan ignores our calendar.'}</span>
    </span>
    <button type="button" class="switch" class:on={app.data.settings.mealSync} role="switch" aria-checked={app.data.settings.mealSync} aria-label="Link with the HealthLog meal plan" onclick={toggle}><span></span></button>
  </div>

  {#if error}<p class="error">{error}</p>{/if}
  <div class="nights">
    {#each days as d (d)}
      {@const n = nights?.find((x) => x.date === d)}
      {@const ours = plansOut(d)}
      <div class="night" class:today={d === today()}>
        <span class="dl">{dow(d)} {dayNum(d)}</span>
        {#if n}
          <span class="meal" class:outm={n.kind === 'out'}>{n.kind === 'out' ? (n.raw?.startsWith('Out: ') ? `Eating out: ${n.raw.slice(5)}` : n.raw || 'Eating out') : n.kind === 'leftovers' ? 'Leftovers' : n.kind === 'takeaway' ? n.raw || 'Takeaway' : n.raw || 'Planned'}</span>
          {#if n.kind === 'out'}<span class="chip out">Out</span>{/if}
        {:else if ours.length && !app.data.settings.mealSync}
          <span class="meal muted">Not planned yet ({ours[0].title} is on our calendar)</span>
        {:else}
          <span class="meal muted">{nights ? 'Not planned yet' : '…'}</span>
        {/if}
      </div>
    {/each}
  </div>
  <p class="small muted">Put a restaurant or night market on our calendar and that dinner shows as eating out, so nothing gets bought for it. A night with a meal already planned is only swapped if you say so.</p>

  <section class="stack">
    <h2>Want to cook at home</h2>
    <p class="small muted">HealthLog's want-to-make list. Tap "Try cooking it at home" on any food place to add it.</p>
    {#each wants as w (w.id)}
      <div class="card want"><span>{w.text}</span></div>
    {:else}
      <p class="small muted">Nothing on it yet.</p>
    {/each}
    <form class="addw" onsubmit={addWant}>
      <label class="sr-only" for="want">Add a dish</label>
      <input id="want" bind:value={wantText} placeholder="Add a dish" maxlength="500" />
      <button class="btn primary" type="submit">Add</button>
    </form>
    <a class="btn" href={mealplanUrl}>Open the meal plan</a>
  </section>
</div>

<style>
  .weeknav {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-left: -12px;
  }
  .nav {
    width: 44px;
    height: 44px;
    border: none;
    background: none;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .link {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .ico {
    width: 40px;
    height: 40px;
    border-radius: 12px;
    background: var(--accent-soft);
    color: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }
  .switch {
    width: 52px;
    height: 32px;
    border-radius: 16px;
    border: none;
    padding: 3px;
    background: #8a8278;
    display: flex;
    justify-content: flex-start;
    flex: none;
  }
  .switch.on {
    background: var(--accent);
    justify-content: flex-end;
  }
  .switch span {
    width: 26px;
    height: 26px;
    border-radius: 13px;
    background: #fff;
  }
  .nights {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 16px;
    overflow: hidden;
  }
  .night {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 11px 14px;
    border-bottom: 1px solid #efeae2;
  }
  .night:last-child {
    border-bottom: none;
  }
  .night.today .dl {
    color: var(--accent);
  }
  .dl {
    width: 56px;
    font-size: 13px;
    font-weight: 600;
    color: var(--muted);
    flex: none;
  }
  .meal {
    flex: 1;
    min-width: 0;
    font-size: 14px;
  }
  .meal.outm {
    font-weight: 600;
  }
  .want {
    font-size: 14px;
  }
  .addw {
    display: flex;
    gap: 8px;
  }
  .addw input {
    flex: 1;
    min-height: 44px;
    padding: 0 14px;
    border-radius: 12px;
    border: 1px solid var(--line-3);
    background: var(--card);
    font-size: 16px;
  }
</style>
