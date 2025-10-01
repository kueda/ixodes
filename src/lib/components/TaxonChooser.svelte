<script lang="ts">
  import SearchChooser from './SearchChooser.svelte';
  import type { SearchResult, Taxon } from '$lib/types/inaturalist';
  import type { ComboboxItem } from '$lib/types/ui';

  let {
    selectedId = $bindable(),
    onChange
  }: {
    selectedId?: number | null;
    onChange?: () => void;
  } = $props();

  const mapTaxonResult = (result: SearchResult): ComboboxItem => {
    const taxon = (result.taxon || result.record) as Taxon;
    return {
      label: taxon.preferred_common_name || taxon.name,
      value: taxon.id.toString(),
      item: taxon
    };
  };
</script>

<SearchChooser
  bind:selectedId
  {onChange}
  source="taxa"
  mapResultFn={mapTaxonResult}
  placeholder="Taxon"
>
  {#snippet thumbnail({selectedItem}: { selectedItem: Taxon | null })}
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

  {#snippet itemContent({item}: { item: ComboboxItem })}
    {@const taxon = item.item as Taxon}
    <div class="flex w-full gap-2">
      {#if taxon?.default_photo}
        <img
          src={taxon.default_photo.medium_url}
          alt={taxon.name}
          class="w-12 h-12 object-cover rounded"
        />
      {:else}
        <div class="w-12 h-12 bg-surface-200-800 rounded"></div>
      {/if}
      <div class="flex-1 items-start">
        {#if taxon?.preferred_common_name}
          <div class="line-clamp-1 text-ellipsis font-semibold">
            {taxon.preferred_common_name}
          </div>
        {/if}
        <div class="line-clamp-1 text-ellipsis text-sm italic">
          {taxon?.name || item.label}
        </div>
      </div>
    </div>
  {/snippet}
</SearchChooser>
