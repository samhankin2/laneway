<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import { app, signIn } from '../lib/state.svelte'

  let email = $state('')
  let password = $state('')
  let busy = $state(false)
  let error = $state('')

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault()
    busy = true
    error = ''
    try {
      await signIn(email.trim(), password)
    } catch (e) {
      error = e instanceof Error ? e.message : String(e)
    } finally {
      busy = false
    }
  }
</script>

<main class="login">
  <div class="panel">
    <span class="mark"><Icon name="pin" size={30} stroke={2} /></span>
    <h1>Laneway</h1>
    <p class="muted">Our Melbourne list: places to try, our sits and plans.</p>
    <form onsubmit={submit} class="stack-lg">
      <label class="field">Email<input type="email" autocomplete="email" required bind:value={email} /></label>
      <label class="field">Password<input type="password" autocomplete="current-password" required bind:value={password} /></label>
      {#if error || app.error}<p class="error" role="alert">{error || app.error}</p>{/if}
      <button class="btn big primary" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
    <p class="muted small">Use your HealthLog email and password.</p>
  </div>
</main>

<style>
  .login {
    min-height: 100dvh;
    display: grid;
    align-items: center;
    padding: 1.5rem 1.25rem;
  }
  .panel {
    width: min(100%, 380px);
    margin: 0 auto;
    display: grid;
    gap: 12px;
  }
  .mark {
    width: 56px;
    height: 56px;
    border-radius: 16px;
    background: var(--accent);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  h1 {
    font-size: 36px;
    letter-spacing: -0.02em;
  }
  form {
    margin-top: 8px;
  }
</style>
