<script>
  import inatjs from "inaturalistjs";
  import { onMount } from "svelte";
  import { slide } from "svelte/transition";
  import { Avatar } from '@skeletonlabs/skeleton-svelte/composed';
  import TaxonChooser from '$lib/components/TaxonChooser.svelte';
  import UserChooser from '$lib/components/UserChooser.svelte';
  import PlaceChooser from '$lib/components/PlaceChooser.svelte';
  import ProjectChooser from '$lib/components/ProjectChooser.svelte';
  import MultiChooser from '$lib/components/MultiChooser.svelte';
  import TriStateRadio from '$lib/components/TriStateRadio.svelte';
  import TriStateRadioRow from '$lib/components/TriStateRadioRow.svelte';

  let response = $state({});
  let observations = $derived(response.results);
  let params = $state({});
  let loading = $state(false);
  let fieldGroupsExpanded = $state({
    'taxon-fields': false,
    'place-fields': false,
    'user-fields': false,
    'date-fields': false,
    'project-fields': false,
    'attribute-fields': false,
    'other-fields': false
  });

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

  function toggleFieldGroup(groupName) {
    fieldGroupsExpanded[groupName] = !fieldGroupsExpanded[groupName];
  }

  onMount(search);
</script>

<div class="h-screen">
  <header class="p-4 shrink">
    <h1 class="h1">Observations</h1>
  </header>

  <div class="flex flex-row">
    <aside id="controls" class="sticky top-0 self-start grid content-start pt-4 pl-4 w-1/4 gap-4 h-screen overflow-y-auto">
      <div class="taxon-fields field-group grid gap-4 card">
        <MultiChooser
          chooserComponent={TaxonChooser}
          bind:paramValue={params.taxon_id}
          onChange={search}
        />

        {#if fieldGroupsExpanded['taxon-fields']}
          <div transition:slide class="grid gap-4">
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

            <div class="grid grid-cols-2 gap-2">
              <label class="label">
                <span class="label-text">Highest rank</span>
                <select class="select" bind:value={params.hrank} onchange={() => search()}>
                  <option value="">Any</option>
                  <option value="kingdom">Kingdom</option>
                  <option value="phylum">Phylum</option>
                  <option value="class">Class</option>
                  <option value="order">Order</option>
                  <option value="family">Family</option>
                  <option value="genus">Genus</option>
                  <option value="species">Species</option>
                  <option value="subspecies">Subspecies</option>
                </select>
              </label>

              <label class="label">
                <span class="label-text">Lowest rank</span>
                <select class="select" bind:value={params.lrank} onchange={() => search()}>
                  <option value="">Any</option>
                  <option value="kingdom">Kingdom</option>
                  <option value="phylum">Phylum</option>
                  <option value="class">Class</option>
                  <option value="order">Order</option>
                  <option value="family">Family</option>
                  <option value="genus">Genus</option>
                  <option value="species">Species</option>
                  <option value="subspecies">Subspecies</option>
                </select>
              </label>
            </div>

            <label class="label">
              <span class="label-text">Exact rank</span>
              <select class="select" bind:value={params.rank} onchange={() => search()}>
                <option value="">Any</option>
                <option value="kingdom">Kingdom</option>
                <option value="phylum">Phylum</option>
                <option value="class">Class</option>
                <option value="order">Order</option>
                <option value="family">Family</option>
                <option value="genus">Genus</option>
                <option value="species">Species</option>
                <option value="subspecies">Subspecies</option>
              </select>
            </label>
          </div>
        {/if}

        <button
          type="button"
          class="btn btn-sm"
          onclick={() => toggleFieldGroup('taxon-fields')}
        >
          {fieldGroupsExpanded['taxon-fields'] ? '- Hide other taxon fields' : '+ Show other taxon fields'}
        </button>
      </div>

      <div class="place-fields field-group grid gap-4 card">
        <MultiChooser
          chooserComponent={PlaceChooser}
          bind:paramValue={params.place_id}
          onChange={search}
        />

        {#if fieldGroupsExpanded['place-fields']}
          <div transition:slide class="grid gap-4">
            <div class="grid grid-cols-2 gap-2">
              <label class="label">
                <span class="label-text">Latitude</span>
                <input type="number" class="input" step="any" bind:value={params.lat} onchange={() => search()} />
              </label>

              <label class="label">
                <span class="label-text">Longitude</span>
                <input type="number" class="input" step="any" bind:value={params.lng} onchange={() => search()} />
              </label>
            </div>

            <label class="label">
              <span class="label-text">Radius (km)</span>
              <input type="number" class="input" step="any" bind:value={params.radius} onchange={() => search()} />
            </label>

            <div class="grid grid-cols-2 gap-2">
              <label class="label">
                <span class="label-text">NE Latitude</span>
                <input type="number" class="input" step="any" bind:value={params.nelat} onchange={() => search()} />
              </label>

              <label class="label">
                <span class="label-text">NE Longitude</span>
                <input type="number" class="input" step="any" bind:value={params.nelng} onchange={() => search()} />
              </label>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <label class="label">
                <span class="label-text">SW Latitude</span>
                <input type="number" class="input" step="any" bind:value={params.swlat} onchange={() => search()} />
              </label>

              <label class="label">
                <span class="label-text">SW Longitude</span>
                <input type="number" class="input" step="any" bind:value={params.swlng} onchange={() => search()} />
              </label>
            </div>
          </div>
        {/if}

        <button
          type="button"
          class="btn btn-sm"
          onclick={() => toggleFieldGroup('place-fields')}
        >
          {fieldGroupsExpanded['place-fields'] ? '- Hide other place fields' : '+ Show other place fields'}
        </button>
      </div>

      <div class="user-fields field-group grid gap-4 card">
        <MultiChooser
          chooserComponent={UserChooser}
          bind:paramValue={params.user_id}
          onChange={search}
          label="Observer"
        />

        {#if fieldGroupsExpanded['user-fields']}
          <div transition:slide class="grid gap-4">
            <span class="label-text">Identifier</span>
            <MultiChooser
              chooserComponent={UserChooser}
              bind:paramValue={params.ident_user_id}
              onChange={search}
              label="Identifier"
            />
          </div>
        {/if}

        <button
          type="button"
          class="btn btn-sm"
          onclick={() => toggleFieldGroup('user-fields')}
        >
          {fieldGroupsExpanded['user-fields'] ? '- Hide other user fields' : '+ Show other user fields'}
        </button>
      </div>

      <div class="date-fields field-group grid gap-4 card">
        <label class="label">
          <span class="label-text">Observed on</span>
          <input type="date" class="input" bind:value={params.observed_on} onchange={() => search()} />
        </label>

        {#if fieldGroupsExpanded['date-fields']}
          <div transition:slide class="grid gap-4">
            <div class="grid grid-cols-2 gap-2">
              <label class="label">
                <span class="label-text">Observed from</span>
                <input type="date" class="input" bind:value={params.d1} onchange={() => search()} />
              </label>

              <label class="label">
                <span class="label-text">Observed to</span>
                <input type="date" class="input" bind:value={params.d2} onchange={() => search()} />
              </label>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <label class="label">
                <span class="label-text">Created from</span>
                <input type="date" class="input" bind:value={params.created_d1} onchange={() => search()} />
              </label>

              <label class="label">
                <span class="label-text">Created to</span>
                <input type="date" class="input" bind:value={params.created_d2} onchange={() => search()} />
              </label>
            </div>

            <div class="grid grid-cols-3 gap-2">
              <label class="label">
                <span class="label-text">Day</span>
                <input type="number" class="input" min="1" max="31" bind:value={params.day} onchange={() => search()} />
              </label>

              <label class="label">
                <span class="label-text">Month</span>
                <select class="select" bind:value={params.month} onchange={() => search()}>
                  <option value="">Any</option>
                  <option value="1">January</option>
                  <option value="2">February</option>
                  <option value="3">March</option>
                  <option value="4">April</option>
                  <option value="5">May</option>
                  <option value="6">June</option>
                  <option value="7">July</option>
                  <option value="8">August</option>
                  <option value="9">September</option>
                  <option value="10">October</option>
                  <option value="11">November</option>
                  <option value="12">December</option>
                </select>
              </label>

              <label class="label">
                <span class="label-text">Year</span>
                <input type="number" class="input" bind:value={params.year} onchange={() => search()} />
              </label>
            </div>
          </div>
        {/if}

        <button
          type="button"
          class="btn btn-sm"
          onclick={() => toggleFieldGroup('date-fields')}
        >
          {fieldGroupsExpanded['date-fields'] ? '- Hide other date fields' : '+ Show other date fields'}
        </button>
      </div>

      <div class="project-fields field-group grid gap-4 card">
        <MultiChooser
          chooserComponent={ProjectChooser}
          bind:paramValue={params.project_id}
          onChange={search}
          label="Project"
        />

        {#if fieldGroupsExpanded['project-fields']}
          <div transition:slide class="grid gap-4">
            <span class="label-text">Not in project</span>
            <MultiChooser
              chooserComponent={ProjectChooser}
              bind:paramValue={params.not_in_project}
              onChange={search}
              label="Not in project"
            />
          </div>
        {/if}

        <button
          type="button"
          class="btn btn-sm"
          onclick={() => toggleFieldGroup('project-fields')}
        >
          {fieldGroupsExpanded['project-fields'] ? '- Hide other project fields' : '+ Show other project fields'}
        </button>
      </div>

      <div class="attribute-fields field-group grid gap-4 card">
        <div class="label">
          <span class="label-text">Quality Grade</span>
          <div class="flex gap-4">
            <label class="flex items-center gap-1">
              <input type="radio" class="radio" bind:group={params.quality_grade} value="" onchange={() => search()} />
              <span class="text-ellipsis line-clamp-1">Any</span>
            </label>
            <label class="flex items-center gap-1">
              <input type="radio" class="radio" bind:group={params.quality_grade} value="research" onchange={() => search()} />
              <span class="text-ellipsis line-clamp-1">RG</span>
            </label>
            <label class="flex items-center gap-1">
              <input type="radio" class="radio" bind:group={params.quality_grade} value="needs_id" onchange={() => search()} />
              <span class="text-ellipsis line-clamp-1">Needs ID</span>
            </label>
            <label class="flex items-center gap-1">
              <input type="radio" class="radio" bind:group={params.quality_grade} value="casual" onchange={() => search()} />
              <span class="text-ellipsis line-clamp-1">Casual</span>
            </label>
          </div>
        </div>

        {#if fieldGroupsExpanded['attribute-fields']}
          <div transition:slide class="grid gap-4">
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
          </div>
        {/if}

        <button
          type="button"
          class="btn btn-sm"
          onclick={() => toggleFieldGroup('attribute-fields')}
        >
          {fieldGroupsExpanded['attribute-fields'] ? '- Hide other attribute fields' : '+ Show other attribute fields'}
        </button>
      </div>

      <div class="other-fields field-group grid gap-4 card">
        <div class="grid grid-cols-2 gap-2">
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
        </div>

        {#if fieldGroupsExpanded['other-fields']}
          <div transition:slide class="grid gap-4">
            <div class="grid grid-cols-2 gap-2">
              <label class="label">
                <span class="label-text">Annotation term ID</span>
                <input type="text" class="input" bind:value={params.term_id} onchange={() => search()} />
              </label>

              <label class="label">
                <span class="label-text">Annotation value ID</span>
                <input type="text" class="input" bind:value={params.term_value_id} onchange={() => search()} />
              </label>
            </div>

            <label class="label">
              <span class="label-text">Identifications</span>
              <select class="select" bind:value={params.identifications} onchange={() => search()}>
                <option value="">Any</option>
                <option value="most_agree">Most agree</option>
                <option value="some_agree">Some agree</option>
                <option value="most_disagree">Most disagree</option>
              </select>
            </label>
          </div>
        {/if}

        <button
          type="button"
          class="btn btn-sm"
          onclick={() => toggleFieldGroup('other-fields')}
        >
          {fieldGroupsExpanded['other-fields'] ? '- Hide extra fields' : '+ Show extra fields'}
        </button>
      </div>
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
