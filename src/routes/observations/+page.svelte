<script>
  import inatjs from "inaturalistjs";
  import { onMount } from "svelte";
  import { Avatar } from '@skeletonlabs/skeleton-svelte/composed';
  import TaxonChooser from '$lib/components/TaxonChooser.svelte';
  import UserChooser from '$lib/components/UserChooser.svelte';
  import PlaceChooser from '$lib/components/PlaceChooser.svelte';

  let response = $state({});
  let observations = $derived(response.results);
  let params = $state({});
  let loading = $state(false);
  async function search() {
    try {
      loading = true;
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
    <aside id="controls" class="sticky top-0 self-start grid content-start pt-4 pl-4 w-1/4 gap-4 h-screen overflow-y-auto">
      <UserChooser
        bind:userId={params.user_id}
        onChange={() => search()}
      />
      <TaxonChooser
        bind:taxonId={params.taxon_id}
        onChange={() => search()}
      />
      <PlaceChooser
        bind:placeId={params.place_id}
        onChange={() => search()}
      />
    </aside>

    <main class="grid p-4 w-3/4">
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
          <div class="observation card preset-filled-surface-100-900 border-surface-200-800 divide-surface-200-800 max-w-m10 divide-y">
            <header class="overflow-hidden aspect-square bg-black">
              {#if obs.photos.length > 0}
                <img
                  alt={obs.species_guess}
                  src={obs.photos[0].photoUrl("medium")}
                  class="w-full h-full object-cover"
                />
              {/if}
            </header>
            <article class="space-y-4 p-4">
              <div>
                {#if obs.taxon}
                  <h2 class="h7 text-ellipsis line-clamp-1">{obs.taxon.preferred_common_name}&nbsp;</h2>
                  <h3 class="h8 text-sm text-ellipsis line-clamp-1"><i>{obs.taxon.name}</i>&nbsp;</h3>
                {:else}
                  <h2 aria-hidden class="h7">&nbsp;</h2>
                  <h3 aria-hidden="true" class="h8">&nbsp;</h3>
                {/if}
              </div>
              <!-- <p>{obs.description}</p> -->
            </article>
            <footer class="p-4">
              <small class="flex items-center gap-2">
                <Avatar class="size-8">
                  <Avatar.Image src={obs.user.icon?.replace('thumb', 'medium')} />
                  <Avatar.Fallback>{obs.user.login[0]}</Avatar.Fallback>
                </Avatar>
                {obs.user.login}
              </small>
              <small>Observed on: {obs.observed_on}</small>
            </footer>
          </div>
        {/each}
      </div>
    </main>
  </div>
</div>
