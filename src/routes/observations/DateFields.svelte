<script>
  import FieldGroup from '$lib/components/FieldGroup.svelte';
  import DateRangeFields from '$lib/components/DateRangeFields.svelte';

  let { params = $bindable(), onSearch, expanded = $bindable(false) } = $props();

  // These would contradict each other, so whichever was set last wins
  const EXACT_PARAMS = ['observed_on', 'd1', 'd2'];

  function handleRecentChange() {
    if (params.observed_within) EXACT_PARAMS.forEach(param => delete params[param]);
    onSearch();
  }

  function handleExactChange() {
    if (EXACT_PARAMS.some(param => params[param])) delete params.observed_within;
    onSearch();
  }
</script>

<FieldGroup bind:expanded expandLabel="Show other date fields" collapseLabel="Hide other date fields">
  {#snippet children()}
    <label class="label">
      <span class="label-text">Recently observed</span>
      <select class="select" bind:value={params.observed_within} onchange={handleRecentChange}>
        <option value={undefined}>Any time</option>
        <option value="7">Last 7 days</option>
        <option value="14">Last 2 weeks</option>
        <option value="30">Last 30 days</option>
        <option value="90">Last 90 days</option>
        <option value="365">Last 365 days</option>
      </select>
    </label>

    <label class="label">
      <span class="label-text">Observed on</span>
      <input
        type="date"
        class="input"
        bind:value={params.observed_on}
        onchange={handleExactChange}
      />
    </label>
  {/snippet}

  {#snippet expandedContent()}
    <div class="space-y-4">
      <div class="space-y-2">
        <h4 class="text-sm font-semibold">Observed</h4>
        <DateRangeFields
          bind:from={params.d1}
          bind:to={params.d2}
          bind:day={params.day}
          bind:month={params.month}
          bind:year={params.year}
          onSearch={handleExactChange}
        />
      </div>

      <div class="space-y-2">
        <h4 class="text-sm font-semibold">Created</h4>

        <label class="label">
          <span class="label-text">Created on</span>
          <input type="date" class="input" bind:value={params.created_on} onchange={onSearch} />
        </label>

        <DateRangeFields
          bind:from={params.created_d1}
          bind:to={params.created_d2}
          bind:day={params.created_day}
          bind:month={params.created_month}
          bind:year={params.created_year}
          {onSearch}
        />
      </div>
    </div>
  {/snippet}
</FieldGroup>
