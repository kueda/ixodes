<script lang="ts">
  import inatjs from "inaturalistjs";
  import { onMount } from "svelte";
  import ObservationFilters from './ObservationFilters.svelte';
  import ObservationCard from '$lib/components/ObservationCard.svelte';
  import ObservationTable from './ObservationTable.svelte';
  import ViewSwitcher from './ViewSwitcher.svelte';
  import { updateHash, initializeFromHash } from './hashState.svelte.js';
  import type { ApiResponse, Observation } from '$lib/types/inaturalist';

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
  let fieldGroupsExpanded: Record<string, boolean> = {};
  let initialExpanded = $state<Record<string, boolean>>({});
  let mainElement: HTMLElement;
  let isInitialized = $state(false);

  function handleExpandedChange(expanded: Record<string, boolean>) {
    fieldGroupsExpanded = expanded;
  }

  $effect(() => {
    if (isInitialized) {
      updateHash(params, currentView, fieldGroupsExpanded);
    }
  });

  onMount(() => {
    const hashState = initializeFromHash();
    params = { ...params, ...hashState.params };
    currentView = hashState.view;
    initialExpanded = hashState.expanded;
    isInitialized = true;
    search();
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
      response = await inatjs.observations.search(params);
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
    if (loadingMore || !hasMore || loading) return;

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

      const nextResponse = await inatjs.observations.search(nextParams);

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
    const scrolledToBottom =
      element.scrollHeight - element.scrollTop <= element.clientHeight + 500;

    if (scrolledToBottom && hasMore && !loadingMore && !loading) {
      loadMore();
    }
  }
</script>

<div class="h-screen">
  <header class="p-4 shrink">
    <h1 class="h1">Observations</h1>
  </header>

  <div class="flex flex-row">
    <aside class="sticky top-0 self-start grid content-start pt-4 pl-4 w-1/4 gap-4 h-screen overflow-y-auto">
      <ObservationFilters
        bind:params
        onSearch={search}
        {initialExpanded}
        onExpandedChange={handleExpandedChange}
      />
    </aside>

    <main
      bind:this={mainElement}
      class="flex flex-col px-4 pb-4 w-3/4 h-screen overflow-y-auto"
      onscroll={handleScroll}
    >
      <div class="sticky top-0 py-4 z-1 bg-white">
        <div id="status" class="card preset-tonal-secondary p-4">
          {#if loading}
            Loading...
          {:else}
            {(response.total_results ?? 0).toLocaleString()} observations
            {#if loadingMore}
              <span class="ml-2">Loading more...</span>
            {/if}
          {/if}
        </div>
      </div>
      {#if currentView === 'cards'}
        <div class="observations grid grid-cols-5 gap-2">
          {#each observations as obs (obs.id)}
            <ObservationCard observation={obs} />
          {/each}
        </div>
      {:else if currentView === 'table'}
        <ObservationTable {observations} />
      {/if}
      {#if loadingMore}
        <div class="text-center py-4">Loading more observations...</div>
      {/if}
      {#if !hasMore && observations.length > 0}
        <div class="text-center py-4 text-surface-500">No more observations</div>
      {/if}
    </main>
  </div>
  <ViewSwitcher bind:view={currentView} />
</div>
