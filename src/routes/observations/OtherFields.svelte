<script>
  import FieldGroup from '$lib/components/FieldGroup.svelte';

  let { params = $bindable(), onSearch, expanded = $bindable(false) } = $props();
</script>

<FieldGroup bind:expanded expandLabel="Show extra fields" collapseLabel="Hide extra fields">
  {#snippet children()}
    <div class="grid grid-cols-2 gap-2">
      <label class="label">
        <span class="label-text">Order by</span>
        <select class="select" bind:value={params.order_by} onchange={onSearch}>
          <option value={undefined}>Default</option>
          <option value="created_at">Date added</option>
          <option value="observed_on">Date observed</option>
          <option value="updated_at">Date updated</option>
          <option value="species_guess">Species</option>
          <option value="votes">Votes</option>
          <option value="geo_score">Geomodel score</option>
          <option value="random">Random</option>
          <option value="id">ID</option>
        </select>
      </label>

      <label class="label">
        <span class="label-text">Order</span>
        <select class="select" bind:value={params.order} onchange={onSearch}>
          <option value={undefined}>Default</option>
          <option value="desc">Descending</option>
          <option value="asc">Ascending</option>
        </select>
      </label>
    </div>
  {/snippet}

  {#snippet expandedContent()}
    <div class="grid grid-cols-2 gap-2">
      <label class="label">
        <span class="label-text">Annotation term ID</span>
        <input type="text" class="input" bind:value={params.term_id} onchange={onSearch} />
      </label>

      <label class="label">
        <span class="label-text">Annotation value ID</span>
        <input type="text" class="input" bind:value={params.term_value_id} onchange={onSearch} />
      </label>
    </div>

    <label class="label">
      <span class="label-text">Identifications</span>
      <select class="select" bind:value={params.identifications} onchange={onSearch}>
        <option value={undefined}>Any</option>
        <option value="most_agree">Most agree</option>
        <option value="some_agree">Some agree</option>
        <option value="most_disagree">Most disagree</option>
      </select>
    </label>
  {/snippet}
</FieldGroup>
