<script>
  import VectorSquare from '@lucide/svelte/icons/vector-square';
  import X from '@lucide/svelte/icons/x';
  import PlaceChooser from '$lib/components/PlaceChooser.svelte';
  import MultiChooser from '$lib/components/MultiChooser.svelte';
  import FieldGroup from '$lib/components/FieldGroup.svelte';

  let { params = $bindable(), onSearch, expanded = $bindable(false) } = $props();

  const BOX_PARAMS = ['nelat', 'nelng', 'swlat', 'swlng'];

  // You can only see the box itself on the map, so this says it's there in the other views
  let hasBox = $derived(BOX_PARAMS.every(param => params[param] != null && params[param] !== ''));

  function clearBox() {
    BOX_PARAMS.forEach(param => delete params[param]);
    onSearch();
  }
</script>

<FieldGroup bind:expanded expandLabel="Show other place fields" collapseLabel="Hide other place fields">
  {#snippet children()}
    <MultiChooser
      ChooserComponent={PlaceChooser}
      bind:paramValue={params.place_id}
      onChange={onSearch}
    />
    {#if hasBox}
      <div class="flex items-center gap-2 text-sm">
        <div class="aspect-square h-9 preset-tonal-secondary rounded flex items-center justify-center">
          <VectorSquare size={16} />
        </div>
        <span class="grow">Inside map box</span>
        <button
          type="button"
          class="btn-icon btn-icon-sm"
          aria-label="Clear map box"
          title="Clear map box"
          onclick={clearBox}
        >
          <X />
        </button>
      </div>
    {/if}
  {/snippet}

  {#snippet expandedContent()}
    <div class="grid grid-cols-2 gap-2">
      <label class="label">
        <span class="label-text">Latitude</span>
        <input type="number" class="input" step="any" bind:value={params.lat} onchange={onSearch} />
      </label>

      <label class="label">
        <span class="label-text">Longitude</span>
        <input type="number" class="input" step="any" bind:value={params.lng} onchange={onSearch} />
      </label>
    </div>

    <label class="label">
      <span class="label-text">Radius (km)</span>
      <input type="number" class="input" step="any" bind:value={params.radius} onchange={onSearch} />
    </label>

    <div class="grid grid-cols-2 gap-2">
      <label class="label">
        <span class="label-text">NE Latitude</span>
        <input type="number" class="input" step="any" bind:value={params.nelat} onchange={onSearch} />
      </label>

      <label class="label">
        <span class="label-text">NE Longitude</span>
        <input type="number" class="input" step="any" bind:value={params.nelng} onchange={onSearch} />
      </label>
    </div>

    <div class="grid grid-cols-2 gap-2">
      <label class="label">
        <span class="label-text">SW Latitude</span>
        <input type="number" class="input" step="any" bind:value={params.swlat} onchange={onSearch} />
      </label>

      <label class="label">
        <span class="label-text">SW Longitude</span>
        <input type="number" class="input" step="any" bind:value={params.swlng} onchange={onSearch} />
      </label>
    </div>
  {/snippet}
</FieldGroup>
