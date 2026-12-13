<script lang="ts">
  import Sheet from './Sheet.svelte'
  import { ui } from '../lib/state.svelte'

  const android = /android/i.test(navigator.userAgent)
  const standalone = window.matchMedia('(display-mode: standalone)').matches
  let pasted = $state('')

  async function paste(): Promise<void> {
    try {
      pasted = (await navigator.clipboard.readText()).trim()
    } catch {
      pasted = ''
    }
    if (pasted) go()
  }
  function go(): void {
    if (!pasted.trim()) return
    ui.overlay = null
    window.location.hash = `#/share?url=${encodeURIComponent(pasted.trim())}`
  }
</script>

<Sheet title="Share from Instagram" onclose={() => (ui.overlay = null)}>
  {#if android}
    <ol class="steps">
      {#if !standalone}<li>Add Laneway to your home screen first (browser menu, Install app). Then it shows up in the share sheet.</li>{/if}
      <li>In Instagram, tap Share on the post (the paper plane).</li>
      <li>Tap Share to... and pick Laneway.</li>
      <li>Check the name and type, then Save to our list.</li>
    </ol>
  {:else}
    <ol class="steps">
      <li>In Instagram, tap Share on the post, then Copy link.</li>
      <li>Come back here and tap Paste the link below.</li>
      <li>Check the name and type, then Save to our list.</li>
    </ol>
    <p class="small muted">iPhones don't let web apps appear in the share sheet, so copying the link is the way in.</p>
  {/if}
  <button type="button" class="btn big primary" onclick={paste}>Paste the link</button>
  <form class="stack" onsubmit={(e) => (e.preventDefault(), go())}>
    <label class="field">Or type it<input type="url" bind:value={pasted} placeholder="https://www.instagram.com/p/..." /></label>
    {#if pasted}<button class="btn outline" type="submit">Read it</button>{/if}
  </form>
</Sheet>

<style>
  .steps {
    margin: 0;
    padding-left: 22px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 15px;
    line-height: 1.4;
  }
</style>
