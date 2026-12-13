<script lang="ts">
  import Sheet from './Sheet.svelte'
  import { rangeLabel, today } from '../lib/dates'
  import { app, ui } from '../lib/state.svelte'
  import { currentSit, setMode, where } from '../lib/where.svelte'

  const cur = $derived(currentSit())
  const options = $derived([
    { key: 'auto', title: 'Follow our sit calendar', sub: cur ? `${cur.now ? 'Today' : 'Next'}: ${cur.sit.name}, ${rangeLabel(cur.sit.start, cur.sit.end)}` : 'No sits on the calendar yet' },
    { key: 'gps', title: "Use this phone's location", sub: where.gps ? 'Located just now' : 'Asks the phone for its location' },
    ...app.data.sits.filter((s) => s.end >= today()).map((s) => ({ key: s.id, title: `${s.name} sit`, sub: rangeLabel(s.start, s.end) + (s.lat == null ? ', no address yet' : '') })),
  ])
  const close = (): void => {
    ui.overlay = null
  }
</script>

<Sheet title="Where are we?" onclose={close}>
  <p class="small muted" style="margin-top: -8px">Distances and suggestions follow this. By default it reads today's sit from our calendar.</p>
  <div class="stack" role="radiogroup" aria-label="Where are we">
    {#each options as o (o.key)}
      <button type="button" class="card opt" role="radio" aria-checked={where.mode === o.key} onclick={() => (setMode(o.key), close())}>
        <span class="r"><span></span></span>
        <span class="stack" style="gap: 2px"><span style="font-size: 15px; font-weight: 600">{o.title}</span><span class="tiny muted">{o.sub}</span></span>
      </button>
    {/each}
  </div>
  <button type="button" class="btn text" style="align-self: flex-start" onclick={() => (ui.overlay = { sit: 'new' })}>+ Add a sit</button>
</Sheet>

<style>
  .opt[aria-checked='true'] {
    border-color: var(--accent);
  }
  .r {
    width: 20px;
    height: 20px;
    border-radius: 10px;
    border: 2px solid var(--line-2);
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }
  .opt[aria-checked='true'] .r {
    border-color: var(--accent);
  }
  .r span {
    width: 10px;
    height: 10px;
    border-radius: 5px;
  }
  .opt[aria-checked='true'] .r span {
    background: var(--accent);
  }
</style>
