<script lang="ts">
  import TriStateRadioRow from '$lib/components/TriStateRadioRow.svelte';
  import FieldGroup from '$lib/components/FieldGroup.svelte';

  let { params = $bindable(), onSearch, expanded = $bindable(false) } = $props();

  const QUALITY_GRADES = [
    { value: 'research', label: 'RG' },
    { value: 'needs_id', label: 'Needs ID' },
    { value: 'casual', label: 'Casual' }
  ];

  // None of them means any of them
  let selectedGrades = $derived((params.quality_grade ?? '').split(','));

  function toggleGrade(grade: string, checked: boolean) {
    // Always in the same order, so that this matches saved searches
    const grades = QUALITY_GRADES
      .map(({ value }) => value)
      .filter(value => (value === grade ? checked : selectedGrades.includes(value)));
    params.quality_grade = grades.length > 0 ? grades.join(',') : undefined;
    onSearch();
  }
</script>

<FieldGroup bind:expanded expandLabel="Show other attribute fields" collapseLabel="Hide other attribute fields">
  {#snippet children()}
    <div class="label" role="group" aria-labelledby="quality-grade-label">
      <span class="label-text" id="quality-grade-label">Quality Grade</span>
      <div class="flex gap-4">
        {#each QUALITY_GRADES as { value, label } (value)}
          <label class="flex items-center gap-1">
            <input
              type="checkbox"
              class="checkbox"
              checked={selectedGrades.includes(value)}
              onchange={e => toggleGrade(value, e.currentTarget.checked)}
            />
            <span>{label}</span>
          </label>
        {/each}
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
