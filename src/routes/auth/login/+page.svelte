<script lang="ts">
  import { startLogin } from '$lib/auth';

  let keepSignedIn = $state(false);
  let error = $state('');

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    error = '';
    try {
      await startLogin({ keepSignedIn });
    } catch (e) {
      console.error('Error starting sign-in:', e);
      error = (e as Error).message;
    }
  }
</script>

<svelte:head>
  <title>Sign in | Ixodes</title>
</svelte:head>

<main class="mx-auto max-w-md p-4">
  <form class="space-y-4" onsubmit={handleSubmit}>
    <h1 class="text-xl font-semibold">Sign in</h1>
    {#if error}
      <p class="card preset-tonal-error p-3" role="alert">Couldn't sign in: {error}</p>
    {/if}
    <div>
      <label class="flex items-center gap-2">
        <input
          type="checkbox"
          class="checkbox"
          bind:checked={keepSignedIn}
          aria-describedby="keep-signed-in-help"
        />
        Keep me signed in
      </label>
      <p id="keep-signed-in-help" class="mt-1 text-sm opacity-70">
        Otherwise you'll need to sign in again after about a day. This saves a key to your
        iNaturalist account in this browser that works until you sign out, so don't use it on a
        shared device.
      </p>
    </div>
    <button class="btn preset-filled">Continue to iNaturalist</button>
  </form>
</main>
