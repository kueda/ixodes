<script>
  import inatjs from "inaturalistjs";
  import { Combobox } from '@skeletonlabs/skeleton-svelte';

  let { taxonId = $bindable(), onChange } = $props();

  let comboboxData = $state([]);
  let selectedValue = $state([]);
  // Note that this needs to be separate from taxonId so that taxonId can be bindable
  let selectedTaxon = $state(null);
  let loading = $state(false);
  let debounceTimer;

  async function search(query) {
    if (!query || !query.trim()) {
      comboboxData = [];
      return;
    }

    try {
      loading = true;
      const response = await inatjs.search({
        q: query,
        sources: "taxa",
        per_page: 10
      });

      comboboxData = response.results
        .filter(result => result.type === "Taxon")
        .map(result => {
          const taxon = result.taxon || result.record;
          return {
            label: taxon.preferred_common_name || taxon.name,
            value: taxon.id.toString(),
            taxon: taxon
          };
        });
    } catch (e) {
      console.error("Search error:", e);
      comboboxData = [];
    } finally {
      loading = false;
    }
  }

  function handleInputValueChange(e) {
    const query = e.inputValue;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      search(query);
    }, 300);
  }

  function handleValueChange(e) {
    selectedValue = e.value;
    if (e.value.length > 0) {
      const selected = comboboxData.find(item => item.value === e.value[0]);
      if (selected) {
        selectedTaxon = selected.taxon;
        taxonId = selected.taxon.id;
        if (onChange) {
          onChange();
        }
      }
    } else {
      selectedTaxon = null;
      taxonId = null;
      if (onChange) {
        onChange();
      }
    }
  }
</script>

<div class="flex flex-row gap-2">
  {#if selectedTaxon}
    {#if selectedTaxon.default_photo}
      <img
        src={selectedTaxon.default_photo.medium_url}
        alt={selectedTaxon.name}
        class="w-9 h-9 object-cover rounded"
      />
    {:else}
      <div class="w-11 h-9 bg-surface-200-800 rounded"></div>
    {/if}
  {:else}
    <div class="w-11 h-9 bg-surface-200-800 rounded"></div>
  {/if}
  <Combobox
    data={comboboxData}
    value={selectedValue}
    onValueChange={handleValueChange}
    onInputValueChange={handleInputValueChange}
    placeholder="Search for a taxon..."
    class="w-full"
    optionBase="text-start"
  >
    {#snippet item(item)}
      <div class="flex w-full gap-2">
        {#if item.taxon?.default_photo}
          <img
            src={item.taxon.default_photo.medium_url}
            alt={item.taxon.name}
            class="w-12 h-12 object-cover rounded"
          />
        {:else}
          <div class="w-12 h-12 bg-surface-200-800 rounded"></div>
        {/if}
        <div class="flex-1 items-start">
          {#if item.taxon?.preferred_common_name}
            <div class="line-clamp-1 text-ellipsis font-semibold">{item.taxon.preferred_common_name}</div>
          {/if}
          <div class="line-clamp-1 text-ellipsis text-sm italic">{item.taxon?.name || item.label}</div>
        </div>
      </div>
    {/snippet}
  </Combobox>
</div>
