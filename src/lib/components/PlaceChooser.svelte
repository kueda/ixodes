<script>
  import SearchChooser from './SearchChooser.svelte';

  let { placeId = $bindable(), onChange } = $props();

  const mapPlaceResult = (result) => {
    const place = result.place || result.record;
    return {
      label: `${place.display_name} (${place.id})`,
      value: place.id.toString(),
      item: place
    };
  };
</script>

<SearchChooser
  bind:selectedId={placeId}
  {onChange}
  source="places"
  mapResultFn={mapPlaceResult}
  placeholder="Search for a place..."
>
  {#snippet thumbnail({selectedItem})}
    {#if selectedItem}
      <div class="aspect-square h-9 bg-surface-200-800 rounded flex items-center justify-center">
        <span class="text-xs">📍</span>
      </div>
    {:else}
      <div class="aspect-square h-9 bg-surface-200-800 rounded"></div>
    {/if}
  {/snippet}

  {#snippet itemContent({item})}
    <div class="flex w-full gap-2 items-center">
      <div class="w-12 h-12 bg-surface-200-800 rounded flex items-center justify-center">
        <span>📍</span>
      </div>
      <div class="flex-1">
        <div class="line-clamp-1 text-ellipsis font-semibold">
          {item.item?.display_name || item.label}
        </div>
        {#if item.item?.place_type}
          <div class="line-clamp-1 text-ellipsis text-sm capitalize">
            {item.item.place_type}
          </div>
        {/if}
      </div>
    </div>
  {/snippet}
</SearchChooser>
