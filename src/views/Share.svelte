<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import PlaceForm from '../components/PlaceForm.svelte'
  import { api } from '../lib/api'
  import { distance, distText, here } from '../lib/where.svelte'
  import type { Draft, Place } from '../lib/types'

  /** Opened by the share sheet (Share, then Laneway) or #/share?url=... */
  let { url, text }: { url: string; text: string } = $props()

  let draft = $state<Draft | null>(null)
  let reading = $state(true)
  let saved = $state<Place | null>(null)

  $effect(() => {
    reading = true
    api
      .unfurl({ url, text })
      .then((r) => (draft = r.draft))
      .catch(() => {
        draft = { url: url || null, name: text.split('\n')[0]?.slice(0, 80) || null, area: null, address: null, caption: text || null, handle: null, lat: null, lng: null, cat: 'food', drinks: false, source: 'link' }
      })
      .finally(() => (reading = false))
  })

  const h = $derived(here())
  const d = $derived(saved ? distance(saved, h) : null)
  const isInsta = $derived(Boolean(saved?.link?.includes('instagram.com')))
</script>

<div class="stack-lg">
  {#if saved}
    <div class="done">
      <span class="tick"><Icon name="check" size={34} stroke={2.4} /></span>
      <h1>Saved to our list</h1>
      <p class="muted">{saved.name} is on our list{saved.link ? ` with the ${isInsta ? 'post' : 'link'} attached` : ''}{d != null ? `, ${distText(d)} from ${h.short}` : ''}.</p>
      <a class="btn big primary" href="#/list">Open our list</a>
      {#if saved.link && isInsta}<a class="btn big" href={saved.link}>Back to Instagram</a>{/if}
    </div>
  {:else}
    <div class="page-head">
      <h1>Save to Laneway</h1>
      <p class="small muted">From a shared post or link. Check what it found, then save.</p>
    </div>
    {#if reading}
      <p class="muted" aria-live="polite">Reading the post…</p>
    {:else if draft}
      <div class="card src">
        <span class="thumb"><Icon name={draft.source === 'instagram' ? 'insta' : 'pin'} /></span>
        <span class="stack" style="gap: 2px; min-width: 0">
          <span class="small" style="font-weight: 600">{draft.source === 'instagram' ? `Post from ${draft.handle ?? 'Instagram'}` : draft.source === 'maps' ? 'Google Maps link' : 'Shared link'}</span>
          <span class="tiny muted">
            {draft.source === 'instagram'
              ? `${draft.caption ? 'Read the caption' : "Instagram didn't share the caption, so fill in the name"}${draft.lat != null ? ' and the location' : ''}`
              : `Read the name${draft.lat != null ? ' and the location' : ''} from the link`}
          </span>
        </span>
      </div>
      <PlaceForm {draft} source="share" ondone={(p) => (saved = p ?? null)} />
    {/if}
  {/if}
</div>

<style>
  .src {
    padding: 10px;
  }
  .thumb {
    width: 52px;
    height: 52px;
    border-radius: 10px;
    background: var(--food-bg);
    color: var(--food-fg);
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }
  .done {
    padding-top: 32px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    text-align: center;
  }
  .tick {
    width: 72px;
    height: 72px;
    border-radius: 36px;
    background: var(--accent);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
  }
</style>
