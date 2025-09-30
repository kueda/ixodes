<script>
  import SearchChooser from './SearchChooser.svelte';

  let { taxonId = $bindable(), onChange } = $props();

  const mapTaxonResult = (result) => {
    const taxon = result.taxon || result.record;
    return {
      label: taxon.preferred_common_name || taxon.name,
      value: taxon.id.toString(),
      item: taxon
    };
  };
</script>

<SearchChooser
  bind:selectedId={taxonId}
  {onChange}
  source="taxa"
  mapResultFn={mapTaxonResult}
  placeholder="Search for a taxon..."
>
  {#snippet thumbnail({selectedItem})}
    {#if selectedItem}
      {#if selectedItem.default_photo}
        <img
          src={selectedItem.default_photo.medium_url}
          alt={selectedItem.name}
          class="aspect-square h-9 object-cover rounded"
        />
      {:else}
        <div class="aspect-square h-9 bg-surface-200-800 rounded"></div>
      {/if}
    {:else}
      <div class="aspect-square h-9 bg-surface-200-800 rounded"></div>
    {/if}
  {/snippet}

  {#snippet itemContent({item})}
    <div class="flex w-full gap-2">
      {#if item.item?.default_photo}
        <img
          src={item.item.default_photo.medium_url}
          alt={item.item.name}
          class="w-12 h-12 object-cover rounded"
        />
      {:else}
        <div class="w-12 h-12 bg-surface-200-800 rounded"></div>
      {/if}
      <div class="flex-1 items-start">
        {#if item.item?.preferred_common_name}
          <div class="line-clamp-1 text-ellipsis font-semibold">
            {item.item.preferred_common_name}
          </div>
        {/if}
        <div class="line-clamp-1 text-ellipsis text-sm italic">
          {item.item?.name || item.label}
        </div>
      </div>
    </div>
  {/snippet}
</SearchChooser>
