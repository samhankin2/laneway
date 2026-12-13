<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import PlaceRow from '../components/PlaceRow.svelte'
  import { CAT_LABEL, dealOn } from '../lib/cats'
  import { dayLabel, dayNum, dow, rangeLabel, timeLabel, today, weekday } from '../lib/dates'
  import { app, me, navigate, sitOn, signOut, ui } from '../lib/state.svelte'
  import { distance, here, nextFreeDay, untried } from '../lib/where.svelte'
  import { swipeDeck } from '../lib/deck'

  const h = $derived(here())
  const closest = $derived(untried().slice(0, 4))
  const coming = $derived(app.data.plans.filter((p) => p.date >= today()).slice(0, 3))
  const free = $derived(nextFreeDay())
  const freeSub = $derived.by(() => {
    if (!free) return 'Add your sits to the calendar and the gaps show up here.'
    const before = sitOn(dayBefore(free))
    const after = app.data.sits.filter((s) => s.start > free).sort((a, b) => a.start.localeCompare(b.start))[0]
    if (before && after) return `Between the ${before.name} and ${after.name} sits.`
    return 'No sit booked that day.'
  })
  function dayBefore(d: string): string {
    const t = new Date(`${d}T00:00:00Z`)
    t.setUTCDate(t.getUTCDate() - 1)
    return t.toISOString().slice(0, 10)
  }

  const tonight = $derived.by(() => {
    const t = today()
    const wd = weekday(t)
    const onList = app.data.places.filter((p) => dealOn(p.deal, wd, t))
    const fresh = app.data.ideas.filter((i) => i.status === 'new' && dealOn(i.deal, wd, t))
    return [...onList, ...fresh].filter((x) => {
      const d = distance(x, h)
      return d == null || d < 5
    }).length
  })
  const newIg = $derived(app.data.ideas.filter((i) => i.status === 'new' && i.source !== 'gmail').length)
  const newMail = $derived(app.data.ideas.filter((i) => i.status === 'new' && i.source === 'gmail').length)
  const deck = $derived(swipeDeck())

  function planTitle(p: (typeof app.data.plans)[number]): { label: string; cls: string } {
    const place = p.placeId ? app.data.places.find((x) => x.id === p.placeId) : null
    if (place) return { label: CAT_LABEL[place.cat], cls: place.cat }
    return { label: p.label ?? 'Plan', cls: 'plan' }
  }
  function openPlan(p: (typeof app.data.plans)[number]): void {
    if (p.placeId && app.data.places.some((x) => x.id === p.placeId)) ui.place = p.placeId
    else ui.overlay = { plan: p.id }
  }
</script>

<div class="stack-lg">
  <button type="button" class="where" onclick={() => (ui.overlay = 'loc')}>
    <span class="dot"><Icon name="pin" size={20} stroke={2} /></span>
    <span class="txt">
      <span class="t">{h.title}</span>
      <span class="s">{h.sub}</span>
    </span>
    <span class="change">Change</span>
  </button>

  <section class="stack">
    <div class="row-between">
      <h1 style="font-size: 20px">{h.lat != null ? 'Closest from our list' : 'On our list'}</h1>
      <span class="tiny muted">not tried yet</span>
    </div>
    {#each closest as p (p.id)}
      <PlaceRow place={p} />
    {:else}
      <div class="empty">Nothing to try yet. Tap + to save a place, or Save an idea.</div>
    {/each}
    {#if untried().length > 4}
      <a class="btn text" style="align-self: flex-start" href="#/list">See all {untried().length}</a>
    {/if}
  </section>

  <div class="two">
    <button type="button" class="tile" onclick={() => (ui.overlay = 'pick')}>
      <span class="chip idea">Claude's idea</span>
      <span class="ic"><Icon name="dice" size={26} /></span>
      <span class="tt">Pick for us</span>
      <span class="ts">Can't decide? It picks something close you haven't tried.</span>
    </button>
    <button type="button" class="tile free" onclick={() => navigate(free ? `#/cal/${free}` : '#/cal')}>
      <span class="chip idea">Claude's idea</span>
      <span class="ic" style="color: #6b5410"><Icon name="calcheck" size={26} /></span>
      <span class="tt">{free ? `Free day: ${dayLabel(free)}` : 'Free days'}</span>
      <span class="ts">{freeSub}</span>
    </button>
  </div>

  <div class="two">
    <button type="button" class="tile" onclick={() => (ui.overlay = 'swipe')}>
      <span class="ic"><Icon name="cards" size={26} /></span>
      <span class="tt">Swipe to decide</span>
      <span class="ts">{deck.length ? `${deck.length} ${deck.length === 1 ? 'thing' : 'things'} waiting. Matches go on our list.` : 'All swiped. Matches are on our list.'}</span>
    </button>
    <button type="button" class="tile" onclick={() => (ui.overlay = 'date')}>
      <span class="ic"><Icon name="glass" size={26} /></span>
      <span class="tt">Date night builder</span>
      <span class="ts">Dinner, a drink and something to do, all close together.</span>
    </button>
  </div>

  <section class="stack">
    <h2>Coming up</h2>
    {#each coming as p (p.id)}
      {@const t = planTitle(p)}
      <button type="button" class="card plan" onclick={() => openPlan(p)}>
        <span class="date"><span class="dw">{dow(p.date)}</span><span class="dn">{dayNum(p.date)}</span></span>
        <span class="pt"><span class="ptt">{p.title}</span><span class="small muted">{timeLabel(p.time)}{p.dinnerOut ? ', dinner out' : ''}</span></span>
        <span class={`chip ${t.cls}`}>{t.label}</span>
      </button>
    {:else}
      <div class="empty">Nothing on our calendar yet.</div>
    {/each}
  </section>

  <button type="button" class="banner deals" onclick={() => navigate('#/deals')}>
    <span style="color: var(--deal-ink)"><Icon name="tag" /></span>
    <span class="bt">{tonight} {tonight === 1 ? 'deal' : 'deals'} near {h.short} tonight</span>
    <span class="bl">See deals</span>
  </button>

  <button type="button" class="banner ideas" onclick={() => navigate('#/ideas')}>
    <Icon name="insta" />
    <span class="bt">{newIg} {newIg === 1 ? 'idea' : 'ideas'} from Instagram, {newMail} from Gmail</span>
    <span class="bl" style="color: var(--accent)">See them</span>
  </button>

  {#if app.data.sits.length === 0}
    <a class="card" href="#/cal">
      <span class="stack" style="gap: 2px">
        <span style="font-weight: 600">Add your house sits</span>
        <span class="small muted">Distances follow where you're staying, and free days between sits show up.</span>
      </span>
    </a>
  {/if}

  {#if app.data.members.length < 2}
    <p class="small muted">
      Laneway is shared with your HealthLog partner. Link Chloe in HealthLog (Settings, Partner) and you'll both see the same list.
    </p>
  {/if}

  <p class="small muted foot">
    Signed in as {me()?.name ?? app.user?.email}{app.data.sits.length ? `. Sits: ${app.data.sits.filter((s) => s.end >= today()).map((s) => `${s.name} ${rangeLabel(s.start, s.end)}`).join(', ') || 'none coming up'}` : ''}.
    <button type="button" class="btn text small" onclick={signOut}>Sign out</button>
  </p>
</div>

<style>
  .where {
    width: 100%;
    text-align: left;
    border: none;
    border-radius: 18px;
    background: var(--accent);
    color: #fff;
    padding: 16px;
    display: flex;
    gap: 12px;
    align-items: center;
  }
  .dot {
    width: 40px;
    height: 40px;
    border-radius: 20px;
    background: var(--accent-2);
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }
  .txt {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .t {
    font-size: 16px;
    font-weight: 600;
  }
  .s {
    font-size: 13px;
    color: var(--on-accent-soft);
  }
  .change {
    font-size: 13px;
    font-weight: 600;
    text-decoration: underline;
  }
  .tile {
    text-align: left;
    border: 1px solid var(--line);
    background: var(--card);
    border-radius: 16px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: flex-start;
  }
  .tile.free {
    border-color: var(--free-line);
    background: var(--free);
  }
  .ic {
    color: var(--accent);
  }
  .tt {
    font-size: 15px;
    font-weight: 600;
  }
  .ts {
    font-size: 13px;
    color: var(--muted);
    line-height: 1.35;
  }
  .card.plan {
    padding: 10px 14px 10px 10px;
  }
  .date {
    width: 48px;
    height: 48px;
    border-radius: 12px;
    background: var(--paper);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex: none;
  }
  .dw {
    font-size: 11px;
    font-weight: 600;
    color: var(--muted);
  }
  .dn {
    font-size: 18px;
    font-weight: 700;
    font-family: var(--display);
  }
  .pt {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .ptt {
    font-size: 15px;
    font-weight: 600;
  }
  .banner {
    width: 100%;
    text-align: left;
    border-radius: 14px;
    padding: 14px;
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .banner.deals {
    border: none;
    background: var(--deal);
  }
  .banner.ideas {
    border: 1px dashed #b9b0a2;
    background: transparent;
  }
  .bt {
    flex: 1;
    font-size: 14px;
    font-weight: 600;
  }
  .bl {
    font-size: 13px;
    font-weight: 600;
    color: var(--deal-ink);
  }
  .foot {
    line-height: 1.6;
  }
</style>
