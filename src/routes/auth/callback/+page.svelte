<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { finishLogin } from '$lib/auth';

  onMount(async () => {
    let destination = '/notifications';
    try {
      await finishLogin(page.url.searchParams);
    } catch (e) {
      console.error('iNaturalist login failed:', e);
      destination = '/notifications?login=failed';
    }
    // The layout needs to find out who just signed in
    await goto(destination, { replaceState: true, invalidateAll: true });
  });
</script>

<svelte:head>
  <title>Signing in | Ixodes</title>
</svelte:head>

<p class="p-4" role="status">Signing in...</p>
