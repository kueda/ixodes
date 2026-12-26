<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { finishLogin } from '$lib/auth';

  let error = $state('');

  onMount(async () => {
    try {
      await finishLogin(page.url.searchParams);
    } catch (e) {
      console.error('iNaturalist login failed:', e);
      error = (e as Error).message;
      return;
    }
    // The layout needs to find out who just signed in
    await goto('/notifications', { replaceState: true, invalidateAll: true });
  });
</script>

<svelte:head>
  <title>Signing in | Ixodes</title>
</svelte:head>

<main class="p-4">
  {#if error}
    <div class="space-y-4">
      <p class="card preset-tonal-error p-3" role="alert">Couldn't sign in: {error}</p>
      <a class="btn preset-filled" href="/auth/login">Try again</a>
    </div>
  {:else}
    <p role="status">Signing in...</p>
  {/if}
</main>
