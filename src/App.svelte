<script lang="ts">
  import { onMount } from 'svelte'
  import { app, listTitle, refresh, route, start, ui } from './lib/state.svelte'
  import Icon from './components/Icon.svelte'
  import Login from './views/Login.svelte'
  import Nearby from './views/Nearby.svelte'
  import List from './views/List.svelte'
  import Calendar from './views/Calendar.svelte'
  import Deals from './views/Deals.svelte'
  import Ideas from './views/Ideas.svelte'
  import Meals from './views/Meals.svelte'
  import Share from './views/Share.svelte'
  import PlaceSheet from './components/PlaceSheet.svelte'
  import AddSheet from './components/AddSheet.svelte'
  import LocSheet from './components/LocSheet.svelte'
  import PickDialog from './components/PickDialog.svelte'
  import SwipeView from './components/SwipeView.svelte'
  import DateNight from './components/DateNight.svelte'
  import PlanSheet from './components/PlanSheet.svelte'
  import SitSheet from './components/SitSheet.svelte'
  import ShareHelp from './components/ShareHelp.svelte'
  import Confirm from './components/Confirm.svelte'

  const current = $derived(route())
  const TABS = [
    { href: '#/near', name: 'near', label: 'Nearby', icon: 'pin' },
    { href: '#/list', name: 'list', label: 'Our list', icon: 'bookmark' },
    { href: '#/cal', name: 'cal', label: 'Calendar', icon: 'calendar' },
    { href: '#/deals', name: 'deals', label: 'Deals', icon: 'tag' },
    { href: '#/ideas', name: 'ideas', label: 'Ideas', icon: 'insta' },
    { href: '#/meals', name: 'meals', label: 'Meals', icon: 'fork' },
  ]

  const openPlace = $derived(ui.place ? app.data.places.find((p) => p.id === ui.place) : undefined)
  const ov = $derived(ui.overlay)
  const planOv = $derived(ov && typeof ov === 'object' && 'plan' in ov ? app.data.plans.find((p) => p.id === ov.plan) : undefined)
  const sitOv = $derived(ov && typeof ov === 'object' && 'sit' in ov ? ov.sit : undefined)
  const newPlanOv = $derived(ov && typeof ov === 'object' && 'newPlan' in ov ? ov.newPlan : undefined)

  // New ideas count on the tab, so the other person's finds get noticed.
  const newIdeas = $derived(app.data.ideas.filter((i) => i.status === 'new').length)

  onMount(() => {
    void start()
  })
</script>

{#if app.status === 'loading'}
  <p class="boot muted" aria-live="polite">Loading…</p>
{:else if app.status === 'signed-out'}
  <Login />
{:else}
  <div class="shell">
    <header>
      <a class="brand" href="#/near">
        <span class="name">Laneway</span>
        <span class="sub">{listTitle()}</span>
      </a>
      <button type="button" class="add" aria-label="Save something new" onclick={() => (ui.overlay = 'add')}><Icon name="plus" size={22} stroke={2.2} /></button>
    </header>

    <main>
      {#if app.loadError}
        <p class="error" role="alert">{app.loadError} <button type="button" class="btn text" onclick={refresh}>Try again</button></p>
      {/if}
      {#if current.name === 'near'}
        <Nearby />
      {:else if current.name === 'list'}
        <List />
      {:else if current.name === 'cal'}
        <Calendar day={current.day} />
      {:else if current.name === 'deals'}
        <Deals />
      {:else if current.name === 'ideas'}
        <Ideas src={current.src} />
      {:else if current.name === 'meals'}
        <Meals />
      {:else if current.name === 'share'}
        {#key current.url + current.text}
          <Share url={current.url} text={current.text} />
        {/key}
      {/if}
    </main>

    <nav aria-label="Main">
      {#each TABS as t (t.name)}
        <a href={t.href} aria-current={current.name === t.name ? 'page' : undefined}>
          <span class="ti">
            <Icon name={t.icon} />
            {#if t.name === 'ideas' && newIdeas}<span class="badge" aria-label={`${newIdeas} new`}>{newIdeas}</span>{/if}
          </span>
          {t.label}
        </a>
      {/each}
    </nav>
  </div>

  {#if openPlace}<PlaceSheet place={openPlace} />{/if}
  {#if ov === 'add'}<AddSheet />{/if}
  {#if ov === 'loc'}<LocSheet />{/if}
  {#if ov === 'pick'}<PickDialog />{/if}
  {#if ov === 'swipe'}<SwipeView />{/if}
  {#if ov === 'date'}<DateNight />{/if}
  {#if ov === 'share-help'}<ShareHelp />{/if}
  {#if planOv}{#key planOv.id}<PlanSheet plan={planOv} />{/key}{/if}
  {#if newPlanOv}{#key newPlanOv}<PlanSheet day={newPlanOv} />{/key}{/if}
  {#if sitOv}{#key sitOv}<SitSheet sit={sitOv === 'new' ? undefined : app.data.sits.find((s) => s.id === sitOv)} />{/key}{/if}
  {#if ui.confirm}{#key ui.confirm}<Confirm />{/key}{/if}

  {#if ui.toast}
    <div class="toast" role="status" aria-live="polite"><span>{ui.toast}</span></div>
  {/if}
{/if}

<style>
  .boot {
    padding: 4rem 1rem;
    text-align: center;
  }
  .shell {
    max-width: 640px;
    margin: 0 auto;
    min-height: 100dvh;
  }
  header {
    position: sticky;
    top: 0;
    z-index: 10;
    background: var(--paper);
    padding: calc(18px + env(safe-area-inset-top)) 20px 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .brand {
    display: flex;
    flex-direction: column;
    gap: 2px;
    text-decoration: none;
    color: inherit;
  }
  .name {
    font-family: var(--display);
    font-size: 24px;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.1;
  }
  .sub {
    font-size: 13px;
    color: var(--muted);
  }
  .add {
    width: 44px;
    height: 44px;
    border-radius: 22px;
    border: none;
    background: var(--accent);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }
  main {
    padding: 4px 20px calc(100px + env(safe-area-inset-bottom));
  }
  nav {
    position: fixed;
    z-index: 15;
    left: 0;
    right: 0;
    bottom: 0;
    max-width: 640px;
    margin: 0 auto;
    min-height: 76px;
    padding-bottom: env(safe-area-inset-bottom);
    border-top: 1px solid var(--line);
    background: var(--card);
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  nav a {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    font-size: 11px;
    font-weight: 600;
    color: var(--muted);
    text-decoration: none;
  }
  nav a[aria-current='page'] {
    color: var(--accent);
  }
  .ti {
    position: relative;
    display: flex;
  }
  .badge {
    position: absolute;
    top: -4px;
    right: -10px;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 9px;
    background: var(--food-fg);
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .toast {
    position: fixed;
    left: 20px;
    right: 20px;
    bottom: calc(92px + env(safe-area-inset-bottom));
    z-index: 60;
    display: flex;
    justify-content: center;
    pointer-events: none;
  }
  .toast span {
    max-width: 600px;
    background: var(--ink);
    color: #fff;
    font-size: 14px;
    font-weight: 500;
    padding: 10px 16px;
    border-radius: 12px;
  }
</style>
