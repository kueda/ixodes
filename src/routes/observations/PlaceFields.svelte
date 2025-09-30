<script>
  import PlaceChooser from '$lib/components/PlaceChooser.svelte';
  import MultiChooser from '$lib/components/MultiChooser.svelte';
  import FieldGroup from '$lib/components/FieldGroup.svelte';

  let { params = $bindable(), onSearch, expanded = $bindable(false) } = $props();
</script>

<FieldGroup bind:expanded expandLabel="Show other place fields" collapseLabel="Hide other place fields">
  {#snippet children()}
    <MultiChooser
      chooserComponent={PlaceChooser}
      bind:paramValue={params.place_id}
      onChange={onSearch}
    />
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
