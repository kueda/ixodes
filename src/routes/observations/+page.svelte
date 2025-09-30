<script>
  import inatjs from "inaturalistjs";
  import { onMount } from "svelte";
  import ObservationFilters from './ObservationFilters.svelte';
  import ObservationCard from '$lib/components/ObservationCard.svelte';

  let response = $state({});
  let observations = $derived(response.results);
  let params = $state({});
  let loading = $state(false);

  async function search() {
    try {
      loading = true;
      console.log('[+page.svelte] before search params.taxon_id: ', params.taxon_id)
      console.log('[+page.svelte] params', JSON.stringify(params))
      response = await inatjs.observations.search(params);
    } catch ( e ) {
      alert(e.message);
    } finally {
      loading = false;
    }
  }

  onMount(search);
</script>

<div class="h-screen">
  <header class="p-4 shrink">
    <h1 class="h1">Observations</h1>
  </header>

  <div class="flex flex-row">
    <aside class="sticky top-0 self-start grid content-start pt-4 pl-4 w-1/4 gap-4 h-screen overflow-y-auto">
      <ObservationFilters bind:params onSearch={search} />
    </aside>

    <main class="flex flex-col p-4 w-3/4">
      <div class="sticky top-0 py-4 z-1 bg-white">
        <div id="status" class="card preset-tonal-secondary p-4">
          {#if loading}
            Loading...
          {:else}
            {(response.total_results ?? 0).toLocaleString()} observations
          {/if}
        </div>
      </div>
      <div class="observations grid grid-cols-5 gap-2">
        {#each observations as obs}
          <ObservationCard observation={obs} />
        {/each}
      </div>
    </main>
  </div>
</div>
