<script lang="ts">
  import inatjs from "inaturalistjs";
  import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
  import { onMount, untrack } from "svelte";
  import ObservationFilters from './ObservationFilters.svelte';
  import ObservationCard from '$lib/components/ObservationCard.svelte';
  import ObservationTable from './ObservationTable.svelte';
  import ObservationMap from './ObservationMap.svelte';
  import ViewSwitcher from './ViewSwitcher.svelte';
  import SavedSearches from './SavedSearches.svelte';
  import {
    updateHash,
    updateMapPosition,
    initializeFromHash,
    restoreHash,
    filterQuery,
    parseHashParams
  } from './hashState.svelte.js';
  import { toApiParams } from '$lib/utils/observationParams';
  import type { ApiResponse, Observation } from '$lib/types/inaturalist';
    import { slide } from "svelte/transition";

  type ObservationParams = {
    per_page?: number;
    page?: number;
    id_below?: number;
    id_above?: number;
    order_by?: string;
    order?: string;
    [key: string]: unknown;
  };

  let response = $state<Partial<ApiResponse<Observation>>>({});
  let allObservations = $state<Observation[]>([]);
  let observationIds = new Set<number>();
  let observations = $derived(allObservations);
  let params = $state<ObservationParams>({ per_page: 200 });
  let loading = $state(false);
  let loadingMore = $state(false);
  let hasMore = $state(true);
  let currentView = $state('cards');
  // Where the user left the map, and the filters it was showing at the time
  let movedMap = $state.raw<{ position: string; query: string }>();
  // With other filters, the map should move to show the new results
  let mapPosition = $derived(
    movedMap?.query === filterQuery(params) ? movedMap?.position : undefined
  );
  let fieldGroupsExpanded: Record<string, boolean> = {};
  let initialExpanded = $state<Record<string, boolean>>({});
  let mainElement: HTMLElement;
  let isInitialized = $state(false);
  // Only matters on small screens, where there isn't room for the filters and the observations
  let showFilters = $state(false);
  let isUpdatingHash = false;

  function handleExpandedChange(expanded: Record<string, boolean>) {
    fieldGroupsExpanded = expanded;
  }

  $effect(() => {
    if (isInitialized) {
      isUpdatingHash = true;
      // Moving the map updates the hash on its own
      updateHash(params, currentView, fieldGroupsExpanded, untrack(() => mapPosition));
      // Reset flag in next tick to allow hashchange event to be ignored
      queueMicrotask(() => {
        isUpdatingHash = false;
      });
    }
  });

  function restoreMap({ params, mapPosition }: ReturnType<typeof initializeFromHash>) {
    movedMap = mapPosition ? { position: mapPosition, query: filterQuery(params) } : undefined;
  }

  function handleMapMove(position: string) {
    movedMap = { position, query: filterQuery(params) };
    updateMapPosition(position);
  }

  function handleHashChange() {
    // Ignore hash changes that we just made ourselves
    if (isUpdatingHash) return;

    const hashState = initializeFromHash();

    // Check if params actually changed (not just view or expanded state)
    const oldParamsStr = JSON.stringify(params);
    const newParams = { per_page: params.per_page, ...hashState.params };
    const newParamsStr = JSON.stringify(newParams);
    const paramsChanged = oldParamsStr !== newParamsStr;

    // Replace params entirely with hash state, keeping only per_page
    params = newParams;
    restoreMap(hashState);
    currentView = hashState.view;
    fieldGroupsExpanded = { ...fieldGroupsExpanded, ...hashState.expanded };

    // Only search if params actually changed
    if (paramsChanged) {
      search();
    }
  }

  function replaceFilters(query: string) {
    // handleHashChange does the rest
    updateHash(parseHashParams(query), currentView, fieldGroupsExpanded);
  }

  function runSavedSearch(query: string) {
    replaceFilters(query);
    showFilters = false;
  }

  onMount(() => {
    restoreHash();
    const hashState = initializeFromHash();
    params = { ...params, ...hashState.params };
    restoreMap(hashState);
    currentView = hashState.view;
    initialExpanded = hashState.expanded;
    isInitialized = true;
    search();

    window.addEventListener('hashchange', handleHashChange);

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  });

  async function search() {
    try {
      loading = true;
      allObservations = [];
      observationIds.clear();
      hasMore = true;
      delete params.page;
      delete params.id_below;
      delete params.id_above;
      response = await inatjs.observations.search(toApiParams(params));
      const results = response.results || [];
      allObservations = results;
      results.forEach(obs => observationIds.add(obs.id));
      hasMore = results.length > 0;
    } catch (e) {
      const error = e as Error;
      alert(error.message);
    } finally {
      loading = false;
    }
  }

  async function loadMore() {
    if (loadingMore || !hasMore || loading || currentView === 'map') return;

    try {
      loadingMore = true;
      const lastObs = allObservations[allObservations.length - 1];
      if (!lastObs) return;

      const nextParams = { ...params };

      const orderBy = params.order_by || 'id';
      const order = params.order || 'desc';

      if (orderBy === 'id' || orderBy === 'created_at') {
        if (order === 'asc') {
          nextParams.id_above = lastObs.id;
        } else {
          nextParams.id_below = lastObs.id;
        }
        delete nextParams.page;
      } else {
        const currentPage = params.page || 1;
        nextParams.page = currentPage + 1;
      }

      const nextResponse = await inatjs.observations.search(toApiParams(nextParams));

      if (nextResponse.results && nextResponse.results.length > 0) {
        const newObservations = nextResponse.results.filter(
          (obs: Observation) => !observationIds.has(obs.id)
        );

        if (newObservations.length > 0) {
          allObservations = [...allObservations, ...newObservations];
          newObservations.forEach((obs: Observation) => observationIds.add(obs.id));
          params = nextParams;
        } else {
          hasMore = false;
        }
      } else {
        hasMore = false;
      }
    } catch (e) {
      console.error('Error loading more observations:', e);
    } finally {
      loadingMore = false;
    }
  }

  function handleScroll(e: Event) {
    const element = e.target as HTMLElement;
    const scrolledToBottom = (
      element.scrollHeight - element.scrollTop <= element.clientHeight + 500
    );

    if (scrolledToBottom && hasMore && !loadingMore && !loading) {
      loadMore();
    }
  }

  function handleBoundingBoxChange(
    bounds: { nelat: number; nelng: number; swlat: number; swlng: number } | null
  ) {
    if (bounds) {
      params.nelat = bounds.nelat;
      params.nelng = bounds.nelng;
      params.swlat = bounds.swlat;
      params.swlng = bounds.swlng;
    } else {
      delete params.nelat;
      delete params.nelng;
      delete params.swlat;
      delete params.swlng;
    }
    search();
  }
</script>

<svelte:head>
  <title>Observations | Ixodes</title>
</svelte:head>

{#snippet status()}
  {#if loading}
    Loading...
  {:else}
    {(response.total_results ?? 0).toLocaleString()} observations
    {#if loadingMore}
      <span class="ml-2">Loading...</span>
    {/if}
  {/if}
{/snippet}

<div class="h-[calc(100dvh-var(--header-height))] flex flex-col">
  <!-- The site header shows which page this is -->
  <h1 class="sr-only">Observations</h1>

  <div class="flex items-center justify-between gap-4 px-4 pt-3 text-sm md:hidden">
    <button
      type="button"
      class="btn btn-sm {showFilters ? 'preset-filled' : 'preset-tonal'}"
      aria-expanded={showFilters}
      aria-controls="observation-filters"
      onclick={() => (showFilters = !showFilters)}
    >
      <SlidersHorizontal />
      Filters
    </button>
    <span>{@render status()}</span>
  </div>

  <div class="flex flex-row grow overflow-hidden">
    <!-- Any narrower than w-80 and the fields don't fit -->
    <aside
      id="observation-filters"
      class="flex flex-col max-md:w-full md:w-80 md:shrink-0 xl:w-1/4
        {showFilters ? '' : 'max-md:hidden'}"
    >
      <div class="grid grow content-start gap-4 overflow-y-auto p-4">
        <SavedSearches
          query={filterQuery(params)}
          onSelect={runSavedSearch}
          onClear={() => replaceFilters('')}
        />
        <ObservationFilters
          bind:params
          onSearch={search}
          {initialExpanded}
          onExpandedChange={handleExpandedChange}
        />
      </div>
      <div class="border-t border-surface-200-800 px-4 py-3">
        <button
          type="button"
          class="btn btn-sm w-full preset-tonal"
          disabled={!filterQuery(params)}
          onclick={() => replaceFilters('')}
        >
          Clear filters
        </button>
      </div>
    </aside>

    <main
      bind:this={mainElement}
      class="relative min-w-0 grow overflow-hidden {showFilters ? 'max-md:hidden' : ''}"
    >
      <!-- Cards view -->
      <div
        class="absolute inset-0 p-4 md:pl-0 overflow-y-auto"
        class:hidden={currentView !== 'cards'}
        onscroll={handleScroll}
      >
        <div
          class="observations mb-20 flex flex-wrap gap-2 max-md:grid
            max-md:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))]"
        >
          {#each observations as obs (obs.id)}
            <ObservationCard observation={obs} headerClass="md:h-[180px]" />
          {/each}
        </div>
        {#if !hasMore && observations.length > 0}
          <div class="text-center py-4 text-surface-500">No more observations</div>
        {/if}
      </div>

      <!-- Table view -->
      <div
        class="absolute inset-0 p-4 md:pl-0 overflow-y-auto"
        class:hidden={currentView !== 'table'}
        onscroll={handleScroll}
      >
        <ObservationTable {observations} />
        {#if !hasMore && observations.length > 0}
          <div class="text-center py-4 text-surface-500">No more observations</div>
        {/if}
      </div>

      <!-- Map view -->
      <div class="absolute inset-0 p-4 md:pl-0" class:hidden={currentView !== 'map'}>
        <ObservationMap
          {params}
          position={mapPosition}
          onMove={handleMapMove}
          onBoundingBoxChange={handleBoundingBoxChange}
        />
      </div>

      <div class="fixed bottom-10 translate-x-2 translate-y-4 z-50 max-md:hidden max-lg:bottom-26">
        <div id="status" class="card preset-tonal-secondary p-3.5 shadow-lg">
          {@render status()}
        </div>
      </div>

      <div class="fixed bottom-6 right-6 z-50">
        <ViewSwitcher bind:view={currentView} />
      </div>
    </main>
  </div>
  
</div>
