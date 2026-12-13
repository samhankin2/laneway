<script lang="ts">
  import { untrack } from 'svelte'
  import Sheet from './Sheet.svelte'
  import { api } from '../lib/api'
  import { act, toast, ui } from '../lib/state.svelte'
  import type { Sit } from '../lib/types'

  let { sit = undefined }: { sit?: Sit } = $props()
  // Fields start from the prop once; the sheet is keyed by sit.
  const seed = untrack(() => ({ sit }))
  let name = $state(seed.sit?.name ?? '')
  let address = $state(seed.sit?.address ?? '')
  let start = $state(seed.sit?.start ?? '')
  let end = $state(seed.sit?.end ?? '')
  let note = $state(seed.sit?.note ?? '')
  let busy = $state(false)
  const close = (): void => {
    ui.overlay = null
  }

  async function save(event: SubmitEvent): Promise<void> {
    event.preventDefault()
    busy = true
    const body = { name: name.trim(), address: address.trim() || null, start, end, note: note.trim() || null }
    const r = sit ? await act(() => api.updateSit(sit.id, body), 'Sit saved') : await act(() => api.addSit(body), 'Sit added')
    busy = false
    if (r) {
      if (r.sit.lat == null) toast("Saved, but couldn't find that address on the map, so no distances from it. Try the street and suburb.")
      close()
    }
  }

  function remove(): void {
    if (!sit) return
    ui.confirm = { message: `Delete the ${sit.name} sit?`, yes: 'Delete', no: 'Keep', onYes: () => act(() => api.removeSit(sit.id), 'Sit deleted').then(close) }
  }
</script>

<Sheet title={sit ? `${sit.name} sit` : 'Add a sit'} onclose={close}>
  <form class="stack-lg" onsubmit={save}>
    <label class="field">Suburb or name<input bind:value={name} placeholder="Brunswick" maxlength="80" required /></label>
    <label class="field">Address <span class="hint">Distances are worked out from here. Only the two of you see it.</span><input bind:value={address} placeholder="Street, suburb" maxlength="300" autocomplete="street-address" /></label>
    <div class="two">
      <label class="field">From<input type="date" bind:value={start} required /></label>
      <label class="field">To<input type="date" bind:value={end} min={start} required /></label>
    </div>
    <label class="field">Note<textarea bind:value={note} maxlength="1000" placeholder="Feed the cat at 7"></textarea></label>
    <button class="btn big primary" type="submit" disabled={busy}>{sit ? 'Save' : 'Add the sit'}</button>
    {#if sit}<button type="button" class="btn danger" onclick={remove}>Delete this sit</button>{/if}
  </form>
</Sheet>
