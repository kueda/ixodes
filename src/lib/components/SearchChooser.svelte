<script lang="ts">
  import { Combobox } from '@skeletonlabs/skeleton-svelte';
  import { useInatSearch } from '$lib/composables/useInatSearch.svelte.js';
  import type { SourceType, SearchResult } from '$lib/types/inaturalist';
  import type { ComboboxItem } from '$lib/types/ui';

  let {
    selectedId = $bindable(),
    onChange,
    source,
    mapResultFn,
    placeholder,
    label,
    thumbnail,
    itemContent
  }: {
    selectedId?: number | string | null;
    onChange?: () => void;
    source: SourceType;
    mapResultFn: (result: SearchResult) => ComboboxItem;
    placeholder?: string;
    label?: string;
    thumbnail: any;
    itemContent: any;
  } = $props();

  const search = useInatSearch(source, mapResultFn);

  // If we receive an ID but we don't yet have the actual object corresponding
  // to that ID, we need to fetch it from the API
  $effect(() => {
    if (selectedId && !search.selectedItem) {
      search.loadById(selectedId);
    }
  });

  function handleValueChange(e: { value: string[] }) {
    search.handleValueChange(e, (selected) => {
      selectedId = selected?.id ?? null;
      if (onChange) {
        onChange();
      }
    });
  }

  function handleClear(e: MouseEvent) {
    e.stopPropagation();
    search.clearSelection();
    selectedId = null;
    if (onChange) {
      onChange();
    }
  }
</script>

<div class="label">
  <div class="flex flex-row gap-2">
    {@render thumbnail({selectedItem: search.selectedItem})}
    <Combobox
      data={search.comboboxData}
      value={search.selectedValue}
      onValueChange={handleValueChange}
      onInputValueChange={search.handleInputValueChange}
      {placeholder}
      {...{ class: "w-full" }}
      optionBase="text-start w-full"
      onclick={e => {
        if (search.selectedItem) {
          e.stopPropagation();
          e.preventDefault();
          handleClear(e as MouseEvent);
        }
      }}
    >
      {#snippet item(item)}
        {@render itemContent({item})}
      {/snippet}
      {#snippet arrow()}
        <div class="w-5 h-5 flex items-center justify-center">
          {#if search.selectedItem}
            ×
          {:else}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              class="w-full h-full"
            >
              <path
                fill-rule="evenodd"
                d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                clip-rule="evenodd"
              />
            </svg>
          {/if}
        </div>
      {/snippet}
    </Combobox>
  </div>
</div>
