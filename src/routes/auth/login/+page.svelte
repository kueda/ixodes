<script lang="ts">
  import { onMount } from 'svelte';
  import { startLogin } from '$lib/auth';

  let error = $state('');

  onMount(async () => {
    try {
      await startLogin();
    } catch (e) {
      console.error('Error starting sign-in:', e);
      error = (e as Error).message;
    }
  });
</script>

<svelte:head>
  <title>Signing in | Ixodes</title>
</svelte:head>

{#if error}
  <p class="m-4 card preset-tonal-error p-3" role="alert">Couldn't sign in: {error}</p>
{:else}
  <p class="p-4" role="status">Going to iNaturalist...</p>
{/if}
