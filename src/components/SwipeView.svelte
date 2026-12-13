<script lang="ts">
  import Overlay from './Overlay.svelte'
  import { api } from '../lib/api'
  import { CAT_COLOURS, CAT_LABEL } from '../lib/cats'
  import { swipeDeck, type Card } from '../lib/deck'
  import { app, partner, refresh, toast, ui } from '../lib/state.svelte'
  import { distance, distText, here } from '../lib/where.svelte'

  const deck = $derived(swipeDeck())
  const card = $derived<Card | undefined>(deck[0])
  const them = $derived(partner())
  const h = $derived(here())
  let match = $state('')
  let matches = $state(0)
  let busy = $state(false)

  // Drag: past 90px decides; the card leans as it goes.
  let dx = $state(0)
  let startX: number | null = null

  async function decide(keen: boolean): Promise<void> {
    if (!card || busy) return
    busy = true
    const c = card
    try {
      const r = await api.swipe({ type: c.type, id: c.id, keen })
      match = r.match ? c.name : ''
      if (r.match) matches++
      await refresh()
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err))
    } finally {
      busy = false
      dx = 0
    }
  }

  function down(e: PointerEvent): void {
    startX = e.clientX
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent): void {
    if (startX !== null) dx = e.clientX - startX
  }
  function up(): void {
    if (startX === null) return
    startX = null
    if (dx > 90) void decide(true)
    else if (dx < -90) void decide(false)
    else dx = 0
  }

  const otherText = (c: Card): string => {
    if (!them) return ''
    if (c.type === 'place') return `${them.name} is keen. Are you?`
    return c.other === 'unknown' ? `${them.name} hasn't swiped on this yet.` : `${them.name} has already swiped. You'll find out if it's a match.`
  }
</script>

<Overlay title="Swipe to decide" onclose={() => (ui.overlay = null)}>
  <p class="small muted">
    You each swipe on your own phone. When you both say keen, it goes on our list. Drag the card right for keen, left for not for me.
  </p>
  {#if match}
    <div class="match" role="status">It's a match! You're both keen on {match}, so it's on our list.</div>
  {/if}
  {#if card}
    {@const col = CAT_COLOURS[card.cat]}
    {@const d = distance(card, h)}
    <div
      class="deck"
      role="group"
      aria-label={card.name}
      style={`transform: translateX(${dx}px) rotate(${dx / 20}deg)`}
      onpointerdown={down}
      onpointermove={move}
      onpointerup={up}
      onpointercancel={up}
    >
      <div class="top" style={`background: ${col.bg}; color: ${col.fg}`}>
        <span class="cat" style={`color: ${col.fg}`}>{CAT_LABEL[card.cat]}</span>
        <span class="name">{card.name}</span>
        {#if dx > 40}<span class="stamp yes">Keen</span>{:else if dx < -40}<span class="stamp no">Nah</span>{/if}
      </div>
      <div class="body">
        {#if card.area || d != null}<span class="small muted" style="font-size: 14px">{[card.area, d != null ? `${distText(d)} from ${h.short}` : null].filter(Boolean).join(', ')}</span>{/if}
        {#if card.blurb}<span class="blurb">{card.blurb}</span>{/if}
        {#if card.from}<span class="small muted">From {card.from}</span>{/if}
        <span class="small muted">{otherText(card)}</span>
      </div>
    </div>
    <div class="btns">
      <button type="button" class="btn big" disabled={busy} onclick={() => decide(false)}>Not for me</button>
      <button type="button" class="btn big primary" disabled={busy} onclick={() => decide(true)}>Keen</button>
    </div>
  {:else}
    <div class="empty" style="font-size: 15px; line-height: 1.45">
      {app.data.ideas.some((i) => i.status === 'new') || app.data.places.length
        ? `That's all of them for you.${them ? ` ${them.name} may still be swiping.` : ''}`
        : 'Nothing to swipe on yet. Ideas from Instagram and Claude show up here.'}
    </div>
  {/if}
  <p class="small muted">{deck.length} left for you, {matches} {matches === 1 ? 'match' : 'matches'} this time</p>
</Overlay>

<style>
  .match {
    background: var(--accent);
    color: #fff;
    border-radius: 14px;
    padding: 12px 14px;
    font-size: 14px;
    font-weight: 600;
  }
  .deck {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 22px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    touch-action: pan-y;
    user-select: none;
    transition: transform 0.12s ease-out;
    cursor: grab;
  }
  .top {
    position: relative;
    height: 170px;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    padding: 16px;
    gap: 6px;
  }
  .cat {
    align-self: flex-start;
    padding: 3px 10px;
    border-radius: 10px;
    background: #fff;
    font-size: 12px;
    font-weight: 700;
  }
  .name {
    font-family: var(--display);
    font-size: 26px;
    font-weight: 700;
    line-height: 1.1;
  }
  .stamp {
    position: absolute;
    top: 16px;
    padding: 4px 12px;
    border-radius: 8px;
    border: 3px solid;
    font-weight: 800;
    font-size: 18px;
    background: #fff;
  }
  .stamp.yes {
    left: 16px;
    color: var(--accent);
  }
  .stamp.no {
    right: 16px;
    color: var(--danger);
  }
  .body {
    padding: 14px 16px 16px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .blurb {
    font-size: 15px;
    line-height: 1.4;
  }
  .btns {
    display: flex;
    gap: 12px;
  }
  .btns .btn {
    flex: 1;
    min-height: 56px;
    border-radius: 28px;
  }
</style>
