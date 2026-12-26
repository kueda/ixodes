<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { fetchHandle } from '$lib/atproto/savedSearchSpace';
  import { finishLogin } from '$lib/atproto/session';
  import { linkAccount } from '$lib/savedSearches.svelte.js';

  let error = $state('');

  onMount(async () => {
    try {
      const agent = await finishLogin();
      // It's only for display
      const handle = await fetchHandle(agent).catch(() => agent.did);
      await linkAccount({ handle, agent });
    } catch (e) {
      console.error('atproto login failed:', e);
      error = (e as Error).message;
      return;
    }
    await goto('/observations', { replaceState: true });
  });
</script>

<svelte:head>
  <title>Connecting | Ixodes</title>
</svelte:head>

<main class="p-4">
  {#if error}
    <div class="space-y-4">
      <p class="card preset-tonal-error p-3" role="alert">
        Couldn't sync your saved searches: {error}
      </p>
      <a class="btn preset-filled" href="/observations">Back to observations</a>
    </div>
  {:else}
    <p role="status">Syncing your saved searches...</p>
  {/if}
</main>
