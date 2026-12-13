<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import { api } from '../lib/api'
  import { CAT_LABEL } from '../lib/cats'
  import { ago, dayLabel, timeLabel } from '../lib/dates'
  import { acceptIdea, act, app, navigate, sitOn, ui } from '../lib/state.svelte'
  import { distance, distText, here } from '../lib/where.svelte'
  import type { Idea } from '../lib/types'

  let { src }: { src: 'ig' | 'mail' } = $props()

  let adding = $state(false)
  let handle = $state('')

  const ig = $derived(app.data.ideas.filter((i) => i.source !== 'gmail'))
  const mail = $derived(app.data.ideas.filter((i) => i.source === 'gmail'))
  const fresh = (l: Idea[]): number => l.filter((i) => i.status === 'new').length
  const h = $derived(here())

  const AVATARS = ['#B5532E', '#2A4F94', '#0F5C4A', '#6B5410', '#553A87', '#8A3A17']
  const avatar = (s: string | null): string => AVATARS[[...(s ?? '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATARS.length]
  const KIND: Record<string, string> = { booking: 'Booking', tickets: 'Tickets', newsletter: 'Newsletter', offer: 'Offer', post: 'Post' }

  /** "Near our Brunswick sit" when it's within 2 km of a sit that hasn't ended. */
  function nearSit(i: Idea): string | null {
    for (const s of app.data.sits) {
      if (s.lat == null || s.end < new Date().toISOString().slice(0, 10)) continue
      const d = distance(i, { lat: s.lat, lng: s.lng, title: '', sub: '', short: '' })
      if (d != null && d < 2) return `Near our ${s.name} sit`
    }
    return null
  }

  async function addAccount(event: SubmitEvent): Promise<void> {
    event.preventDefault()
    if (!handle.trim()) return
    const r = await act(() => api.addAccount(handle), 'Added')
    if (r) {
      handle = ''
      adding = false
    }
  }

  function removeAccount(a: string): void {
    ui.confirm = { message: `Stop following ${a} for ideas?`, yes: 'Remove', no: 'Keep', onYes: () => act(() => api.removeAccount(a)).then(() => {}) }
  }

  function acceptLabel(i: Idea): string {
    if (i.date) return 'Add to our calendar'
    return i.deal ? 'Save with the deal' : 'Save to our list'
  }
  function doneText(i: Idea): string {
    if (i.status === 'ignored') return "Ignored. It won't come up again."
    if (i.date) return `On our calendar for ${dayLabel(i.date)}.`
    return 'Saved to our list.'
  }
</script>

<div class="stack" style="gap: 14px">
  <div class="page-head">
    <h1>Ideas</h1>
    <p class="small muted">
      {src === 'ig' ? 'From Instagram: posts you share to Laneway, and ones Claude finds from accounts you follow. Nothing is saved until you tap Save.' : 'Bookings, tickets and offers Claude found in your Gmail. Nothing is added until you say so.'}
    </p>
  </div>
  <div class="seg" role="group" aria-label="Source">
    <button type="button" aria-pressed={src === 'ig'} onclick={() => navigate('#/ideas')}>Instagram{fresh(ig) ? ` (${fresh(ig)})` : ''}</button>
    <button type="button" aria-pressed={src === 'mail'} onclick={() => navigate('#/ideas/mail')}>From Gmail{fresh(mail) ? ` (${fresh(mail)})` : ''}</button>
  </div>

  {#if src === 'ig'}
    <div class="accounts">
      {#each app.data.accounts as a (a)}
        <span class="acct">
          <a href={`https://www.instagram.com/${a.slice(1)}/`} target="_blank" rel="noopener">{a}</a>
          <button type="button" aria-label={`Remove ${a}`} onclick={() => removeAccount(a)}><Icon name="close" size={14} stroke={2.2} /></button>
        </span>
      {/each}
      {#if adding}
        <form class="addacct" onsubmit={addAccount}>
          <label class="sr-only" for="handle">Instagram account</label>
          <input id="handle" bind:value={handle} placeholder="@account" autocapitalize="none" autocomplete="off" />
          <button class="btn primary" type="submit">Add</button>
        </form>
      {:else}
        <button type="button" class="addbtn" onclick={() => (adding = true)}>+ Add account</button>
      {/if}
    </div>

    <button type="button" class="share" onclick={() => (ui.overlay = 'share-help')}>
      <span style="color: var(--idea-ink)"><Icon name="send" /></span>
      <span class="stack" style="gap: 2px; flex: 1">
        <span style="font-size: 14px; font-weight: 600">Share from Instagram</span>
        <span class="tiny" style="color: #4a3a66">See something on Instagram? Tap Share, then Laneway.</span>
      </span>
      <span class="small" style="font-weight: 600; color: var(--idea-ink)">How</span>
    </button>

    {#each ig as i (i.id)}
      {@const near = nearSit(i)}
      {@const d = distance(i, h)}
      <div class="box stack" style="gap: 8px">
        <div class="row-between" style="align-items: center">
          <span class="who"><span class="av" style={`background: ${avatar(i.handle)}`}>{(i.handle ?? '?').replace('@', '').charAt(0).toUpperCase()}</span>{i.handle ?? (i.source === 'claude' ? 'Claude' : 'Shared')}</span>
          <span class="tiny muted">{ago(i.createdAt)}</span>
        </div>
        <div class="it">{i.title}</div>
        {#if i.caption}<div class="cap">{i.caption}</div>{/if}
        <div class="meta">
          <span class={`chip ${i.cat}`}>{CAT_LABEL[i.cat]}</span>{#if i.area}{i.area}{/if}{#if d != null}<span>{distText(d)}</span>{/if}
          {#if near}<span class="chip near">{near}</span>{/if}
          {#if i.deal}<span class="chip deal">Deal</span>{/if}
        </div>
        <div class="pills">
          {#if i.status === 'new'}
            <button type="button" class="btn primary" onclick={() => acceptIdea(i.id, 'Saved to our list')}>Save</button>
            <button type="button" class="btn" onclick={() => act(() => api.ignoreIdea(i.id))}>Not for us</button>
          {:else}
            <button type="button" class="btn done" onclick={() => i.placeId && (ui.place = i.placeId)}>{i.status === 'saved' ? 'Saved to our list' : 'Ignored'}</button>
          {/if}
          {#if i.url}<a class="btn text" href={i.url} target="_blank" rel="noopener">Open post</a>{/if}
        </div>
      </div>
    {:else}
      <div class="empty">No ideas yet. Share a post to Laneway, or ask Claude to look through the accounts above.</div>
    {/each}
  {:else}
    <div class="box conn">
      <span class="mi"><Icon name="mail" size={20} /></span>
      <span class="stack" style="gap: 2px">
        <span style="font-size: 14px; font-weight: 600">Found by Claude in Gmail</span>
        <span class="tiny muted" style="line-height: 1.35">Ask Claude (with Gmail and HealthLog connected) to look for bookings, tickets, venue newsletters and offers. They land here; you choose what gets added.</span>
      </span>
    </div>
    {#each mail as m (m.id)}
      <div class="box stack" style="gap: 6px">
        <div class="row-between" style="align-items: center">
          <span class={`chip ${m.kind === 'booking' ? 'activity' : m.kind === 'tickets' ? 'event' : m.kind === 'offer' ? 'deal' : 'plan'}`}>{KIND[m.kind]}</span>
          <span class="tiny muted">{[m.handle, ago(m.createdAt)].filter(Boolean).join(', ')}</span>
        </div>
        {#if m.subject}<div class="small muted">{m.subject}</div>{/if}
        <div class="it">{m.title}{m.date ? `, ${dayLabel(m.date)}${m.time ? `, ${timeLabel(m.time)}` : ''}` : ''}</div>
        {#if m.caption}<div class="small" style="color: #3f3c37">{m.caption}</div>{/if}
        {#if m.date && !sitOn(m.date) && app.data.sits.length}<div class="small" style="color: #3f3c37">It's a free day, no sit booked.</div>{/if}
        {#if m.placeId && app.data.places.some((p) => p.id === m.placeId) && m.status === 'new'}
          <div class="small" style="color: #3f3c37">Matches {app.data.places.find((p) => p.id === m.placeId)?.name} on our list.</div>
        {/if}
        {#if m.status === 'new'}
          <div class="btns">
            <button type="button" class="btn primary" style="flex: 1" onclick={() => acceptIdea(m.id, m.date ? `Added to ${dayLabel(m.date)}` : 'Saved to our list')}>{acceptLabel(m)}</button>
            <button type="button" class="btn" onclick={() => act(() => api.ignoreIdea(m.id))}>Ignore</button>
          </div>
        {:else}
          <div class="small" style="font-weight: 600; color: var(--accent); padding-top: 4px">{doneText(m)}</div>
        {/if}
      </div>
    {:else}
      <div class="empty">Nothing from Gmail yet.</div>
    {/each}
  {/if}
</div>

<style>
  .accounts {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
  }
  .acct {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 0 0 0 10px;
    border-radius: 16px;
    background: var(--card);
    border: 1px solid var(--line);
    font-size: 13px;
  }
  .acct a {
    color: var(--ink);
    text-decoration: none;
  }
  .acct button {
    width: 32px;
    height: 32px;
    border: none;
    background: none;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--muted);
  }
  .addbtn {
    min-height: 34px;
    padding: 0 12px;
    border-radius: 16px;
    background: transparent;
    border: 1px dashed #8a8278;
    font-size: 13px;
    font-weight: 600;
    color: var(--accent);
  }
  .addacct {
    display: flex;
    gap: 6px;
  }
  .addacct input {
    min-height: 40px;
    width: 150px;
    padding: 0 12px;
    border-radius: 12px;
    border: 1px solid var(--line-3);
    font-size: 16px;
  }
  .addacct .btn {
    min-height: 40px;
  }
  .share {
    width: 100%;
    text-align: left;
    border: none;
    background: var(--idea);
    border-radius: 14px;
    padding: 12px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .who {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    font-weight: 600;
  }
  .av {
    width: 26px;
    height: 26px;
    border-radius: 13px;
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;
  }
  .it {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.3;
  }
  .cap {
    font-size: 14px;
    color: #3f3c37;
    line-height: 1.4;
  }
  .meta {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 13px;
    color: var(--muted);
  }
  .conn {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 12px 14px;
  }
  .mi {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: #fbe3e0;
    color: #a3271c;
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }
  .btns {
    display: flex;
    gap: 8px;
    padding-top: 6px;
  }
</style>
