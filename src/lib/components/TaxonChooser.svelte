<script lang="ts">
  import Leaf from '@lucide/svelte/icons/leaf';
  import SearchChooser from './SearchChooser.svelte';
  import type { SearchResult, Taxon } from '$lib/types/inaturalist';
  import type { ComboboxItem } from '$lib/types/ui';
  import TaxonName from './TaxonName.svelte';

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
      label: `${taxon.preferred_common_name || taxon.name} (${taxon.preferred_common_name ? taxon.name : taxon.iconic_taxon_name})`,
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
        <div class="aspect-square h-9 bg-surface-500 rounded flex items-center justify-center text-primary-contrast-500">
          <Leaf size={16} />
        </div>
      {/if}
    {:else}
      <div class="aspect-square h-9 bg-surface-200-800 rounded flex items-center justify-center text-primary-contrast-200">
        <Leaf size={16} />
      </div>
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
        <TaxonName taxon={taxon} numLines={2} />
      </div>
    </div>
  {/snippet}
</SearchChooser>
