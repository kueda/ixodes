<script lang="ts">
  import MapPin from '@lucide/svelte/icons/map-pin';
  import SearchChooser from './SearchChooser.svelte';
  import { PLACE_TYPES } from '$lib/placeTypes';
  import type { SearchResult, Place } from '$lib/types/inaturalist';
  import type { ComboboxItem } from '$lib/types/ui';

  let {
    selectedId = $bindable(),
    onChange
  }: {
    selectedId?: number | null;
    onChange?: () => void;
  } = $props();

  const mapPlaceResult = (result: SearchResult): ComboboxItem => {
    const place = (result.place || result.record) as Place;
    return {
      label: place.display_name,
      value: place.id.toString(),
      item: place
    };
  };
</script>

<SearchChooser
  bind:selectedId
  {onChange}
  source="places"
  mapResultFn={mapPlaceResult}
  placeholder="Place"
>
  {#snippet thumbnail({selectedItem}: { selectedItem: Place | null })}
    {#if selectedItem}
      <div class="aspect-square h-9 bg-surface-500 rounded flex items-center justify-center text-primary-contrast-500">
        <MapPin size={16} />
      </div>
    {:else}
      <div class="aspect-square h-9 bg-surface-200-800 rounded flex items-center justify-center text-primary-contrast-200">
        <MapPin size={16} />
      </div>
    {/if}
  {/snippet}

  {#snippet itemContent({item}: { item: ComboboxItem })}
    {@const place = item.item as Place}
    <div class="flex w-full gap-2 items-center">
      <div class="aspect-square h-9 bg-surface-200-800 rounded flex items-center justify-center text-primary-contrast-200">
        <MapPin size={16} />
      </div>
      <div class="flex-1">
        <div class="line-clamp-1 text-ellipsis font-semibold">
          {place?.display_name || item.label}
        </div>
        {#if place?.place_type && PLACE_TYPES[place.place_type]}
          <div class="line-clamp-1 text-ellipsis text-sm">
            {PLACE_TYPES[place.place_type]}
          </div>
        {/if}
      </div>
    </div>
  {/snippet}
</SearchChooser>
