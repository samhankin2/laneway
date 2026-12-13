<script lang="ts">
  import Sheet from './Sheet.svelte'
  import PlaceForm from './PlaceForm.svelte'
  import { navigate, ui } from '../lib/state.svelte'
</script>

<Sheet title="Save something to try" onclose={() => (ui.overlay = null)}>
  <PlaceForm
    ondone={() => {
      ui.overlay = null
      navigate('#/list')
    }}
  />
</Sheet>
