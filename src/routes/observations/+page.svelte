<script>
  import inatjs from "inaturalistjs";
  import { onMount } from "svelte";
  import { Avatar } from '@skeletonlabs/skeleton-svelte/composed';
  import TaxonChooser from '$lib/components/TaxonChooser.svelte';
  import UserChooser from '$lib/components/UserChooser.svelte';
  import PlaceChooser from '$lib/components/PlaceChooser.svelte';
  import TriStateRadioRow from '$lib/components/TriStateRadioRow.svelte';

  let response = $state({});
  let observations = $derived(response.results);
  let params = $state({});
  let loading = $state(false);
  async function search() {
    try {
      loading = true;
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

      <label class="label">
        <span class="label-text">Order by</span>
        <select class="select" bind:value={params.order_by} onchange={() => search()}>
          <option value="">Default</option>
          <option value="created_at">Created</option>
          <option value="observed_on">Observed</option>
          <option value="species_guess">Species</option>
          <option value="votes">Votes</option>
          <option value="id">ID</option>
        </select>
      </label>

      <label class="label">
        <span class="label-text">Order</span>
        <select class="select" bind:value={params.order} onchange={() => search()}>
          <option value="">Default</option>
          <option value="desc">Descending</option>
          <option value="asc">Ascending</option>
        </select>
      </label>

      <label class="label">
        <span class="label-text">Quality Grade</span>
        <select class="select" bind:value={params.quality_grade} onchange={() => search()}>
          <option value="">Any</option>
          <option value="research">Research</option>
          <option value="needs_id">Needs ID</option>
          <option value="casual">Casual</option>
        </select>
      </label>

      <table class="table-auto w-full text-sm">
        <tbody>
          <TriStateRadioRow bind:value={params.photos} label="Has photos" onChange={() => search()} />
          <TriStateRadioRow bind:value={params.sounds} label="Has sounds" onChange={() => search()} />
          <TriStateRadioRow bind:value={params.identified} label="Has identification" onChange={() => search()} />
          <TriStateRadioRow bind:value={params.verifiable} label="Verifiable" onChange={() => search()} />
          <TriStateRadioRow bind:value={params.endemic} label="Endemic" onChange={() => search()} />
          <TriStateRadioRow bind:value={params.introduced} label="Introduced" onChange={() => search()} />
          <TriStateRadioRow bind:value={params.native} label="Native" onChange={() => search()} />
          <TriStateRadioRow bind:value={params.threatened} label="Threatened" onChange={() => search()} />
          <TriStateRadioRow bind:value={params.popular} label="Popular" onChange={() => search()} />
          <TriStateRadioRow bind:value={params.captive} label="Captive/Cultivated" onChange={() => search()} />
          <TriStateRadioRow bind:value={params.geo} label="Has coordinates" onChange={() => search()} />
          <TriStateRadioRow bind:value={params.licensed} label="Licensed" onChange={() => search()} />
        </tbody>
      </table>

      <label class="label">
        <span class="label-text">Iconic Taxon</span>
        <select class="select" bind:value={params.iconic_taxa} onchange={() => search()}>
          <option value="">Any</option>
          <option value="Amphibia">Amphibians</option>
          <option value="Animalia">Animals</option>
          <option value="Arachnida">Arachnids</option>
          <option value="Aves">Birds</option>
          <option value="Chromista">Chromista</option>
          <option value="Fungi">Fungi</option>
          <option value="Insecta">Insects</option>
          <option value="Mammalia">Mammals</option>
          <option value="Mollusca">Mollusks</option>
          <option value="Plantae">Plants</option>
          <option value="Protozoa">Protozoa</option>
          <option value="Reptilia">Reptiles</option>
          <option value="Actinopterygii">Ray-finned Fishes</option>
        </select>
      </label>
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
