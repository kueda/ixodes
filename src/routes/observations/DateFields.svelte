<script>
  import FieldGroup from '$lib/components/FieldGroup.svelte';

  let { params = $bindable(), onSearch, expanded = $bindable(false) } = $props();
</script>

<FieldGroup bind:expanded expandLabel="Show other date fields" collapseLabel="Hide other date fields">
  {#snippet children()}
    <label class="label">
      <span class="label-text">Observed on</span>
      <input type="date" class="input" bind:value={params.observed_on} onchange={onSearch} />
    </label>
  {/snippet}

  {#snippet expandedContent()}
    <div class="grid grid-cols-2 gap-2">
      <label class="label">
        <span class="label-text">Observed from</span>
        <input type="date" class="input" bind:value={params.d1} onchange={onSearch} />
      </label>

      <label class="label">
        <span class="label-text">Observed to</span>
        <input type="date" class="input" bind:value={params.d2} onchange={onSearch} />
      </label>
    </div>

    <div class="grid grid-cols-2 gap-2">
      <label class="label">
        <span class="label-text">Created from</span>
        <input type="date" class="input" bind:value={params.created_d1} onchange={onSearch} />
      </label>

      <label class="label">
        <span class="label-text">Created to</span>
        <input type="date" class="input" bind:value={params.created_d2} onchange={onSearch} />
      </label>
    </div>

    <div class="grid grid-cols-3 gap-2">
      <label class="label">
        <span class="label-text">Day</span>
        <input type="number" class="input" min="1" max="31" bind:value={params.day} onchange={onSearch} />
      </label>

      <label class="label">
        <span class="label-text">Month</span>
        <select class="select" bind:value={params.month} onchange={onSearch}>
          <option value="">Any</option>
          <option value="1">January</option>
          <option value="2">February</option>
          <option value="3">March</option>
          <option value="4">April</option>
          <option value="5">May</option>
          <option value="6">June</option>
          <option value="7">July</option>
          <option value="8">August</option>
          <option value="9">September</option>
          <option value="10">October</option>
          <option value="11">November</option>
          <option value="12">December</option>
        </select>
      </label>

      <label class="label">
        <span class="label-text">Year</span>
        <input type="number" class="input" bind:value={params.year} onchange={onSearch} />
      </label>
    </div>
  {/snippet}
</FieldGroup>
