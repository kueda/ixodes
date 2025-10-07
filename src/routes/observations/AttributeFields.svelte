<script>
  import TriStateRadioRow from '$lib/components/TriStateRadioRow.svelte';
  import FieldGroup from '$lib/components/FieldGroup.svelte';

  let { params = $bindable(), onSearch, expanded = $bindable(false) } = $props();
</script>

<FieldGroup bind:expanded expandLabel="Show other attribute fields" collapseLabel="Hide other attribute fields">
  {#snippet children()}
    <div class="label">
      <span class="label-text">Quality Grade</span>
      <div class="flex gap-4">
        <label class="flex items-center gap-1">
          <input type="radio" class="radio" bind:group={params.quality_grade} value={undefined} onchange={onSearch} />
          <span class="text-ellipsis line-clamp-1">Any</span>
        </label>
        <label class="flex items-center gap-1">
          <input type="radio" class="radio" bind:group={params.quality_grade} value="research" onchange={onSearch} />
          <span class="text-ellipsis line-clamp-1">RG</span>
        </label>
        <label class="flex items-center gap-1">
          <input type="radio" class="radio" bind:group={params.quality_grade} value="needs_id" onchange={onSearch} />
          <span class="text-ellipsis line-clamp-1">Needs ID</span>
        </label>
        <label class="flex items-center gap-1">
          <input type="radio" class="radio" bind:group={params.quality_grade} value="casual" onchange={onSearch} />
          <span class="text-ellipsis line-clamp-1">Casual</span>
        </label>
      </div>
    </div>
  {/snippet}

  {#snippet expandedContent()}
    <table class="table-auto w-full text-sm">
      <tbody>
        <TriStateRadioRow bind:value={params.photos} label="Has photos" onChange={onSearch} />
        <TriStateRadioRow bind:value={params.sounds} label="Has sounds" onChange={onSearch} />
        <TriStateRadioRow bind:value={params.identified} label="Has identification" onChange={onSearch} />
        <TriStateRadioRow bind:value={params.verifiable} label="Verifiable" onChange={onSearch} />
        <TriStateRadioRow bind:value={params.endemic} label="Endemic" onChange={onSearch} />
        <TriStateRadioRow bind:value={params.introduced} label="Introduced" onChange={onSearch} />
        <TriStateRadioRow bind:value={params.native} label="Native" onChange={onSearch} />
        <TriStateRadioRow bind:value={params.threatened} label="Threatened" onChange={onSearch} />
        <TriStateRadioRow bind:value={params.popular} label="Popular" onChange={onSearch} />
        <TriStateRadioRow bind:value={params.captive} label="Captive/Cultivated" onChange={onSearch} />
        <TriStateRadioRow bind:value={params.geo} label="Has coordinates" onChange={onSearch} />
        <TriStateRadioRow bind:value={params.licensed} label="Licensed" onChange={onSearch} />
      </tbody>
    </table>
  {/snippet}
</FieldGroup>
