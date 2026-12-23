<script lang="ts">
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import X from '@lucide/svelte/icons/x';
  import { Combobox, Portal, useListCollection } from '@skeletonlabs/skeleton-svelte';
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

  const search = useInatSearch(() => source, result => mapResultFn(result));
  const collection = $derived(useListCollection({ items: search.comboboxData }));

  // The ID of what we're showing. This might be a username, so it can't be
  // compared with the ID of the selected item.
  let shownId: number | string | null = null;

  // If we receive an ID but we don't yet have the actual object corresponding
  // to that ID, we need to fetch it from the API
  $effect(() => {
    const id = selectedId ?? null;
    if (id === shownId) return;
    shownId = id;
    if (id) {
      search.loadById(id);
    } else {
      search.clearSelection();
    }
  });

  function handleValueChange(e: { value: string[] }) {
    search.handleValueChange(e, (selected) => {
      selectedId = selected?.id ?? null;
      shownId = selectedId;
      if (onChange) {
        onChange();
      }
    });
  }
</script>

<div class="label">
  <div class="flex flex-row gap-2">
    {@render thumbnail({selectedItem: search.selectedItem})}
    <Combobox
      {collection}
      value={search.selectedValue}
      onValueChange={handleValueChange}
      onInputValueChange={search.handleInputValueChange}
      {placeholder}
    >
      <Combobox.Control>
        <Combobox.Input class="h-9 pe-9" />
        {#if search.selectedItem}
          <Combobox.ClearTrigger
            class="btn-icon btn-icon-xs absolute end-1.5 top-1/2 -translate-y-1/2"
          >
            <X />
          </Combobox.ClearTrigger>
        {:else}
          <Combobox.Trigger><ChevronDown /></Combobox.Trigger>
        {/if}
      </Combobox.Control>
      <Portal>
        <Combobox.Positioner>
          {#if search.comboboxData.length > 0}
            <Combobox.Content class="max-h-80 overflow-y-auto">
              {#each search.comboboxData as item (item.value)}
                <Combobox.Item {item}>
                  {@render itemContent({item})}
                </Combobox.Item>
              {/each}
            </Combobox.Content>
          {/if}
        </Combobox.Positioner>
      </Portal>
    </Combobox>
  </div>
</div>
