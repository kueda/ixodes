<script>
  import FieldGroup from '$lib/components/FieldGroup.svelte';
  import DateRangeFields from '$lib/components/DateRangeFields.svelte';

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
    <div class="space-y-4">
      <div class="space-y-2">
        <h4 class="text-sm font-semibold">Observed</h4>
        <DateRangeFields
          bind:from={params.d1}
          bind:to={params.d2}
          bind:day={params.day}
          bind:month={params.month}
          bind:year={params.year}
          {onSearch}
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
