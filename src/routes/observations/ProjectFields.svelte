<script>
  import ProjectChooser from '$lib/components/ProjectChooser.svelte';
  import MultiChooser from '$lib/components/MultiChooser.svelte';
  import FieldGroup from '$lib/components/FieldGroup.svelte';

  let { params = $bindable(), onSearch, expanded = $bindable(false) } = $props();
</script>

<FieldGroup bind:expanded expandLabel="Show other project fields" collapseLabel="Hide other project fields">
  {#snippet children()}
    <MultiChooser
      ChooserComponent={ProjectChooser}
      bind:paramValue={params.project_id}
      onChange={onSearch}
      label="Project"
    />
  {/snippet}

  {#snippet expandedContent()}
    <span class="label-text">Not in project</span>
    <MultiChooser
      ChooserComponent={ProjectChooser}
      bind:paramValue={params.not_in_project}
      onChange={onSearch}
      label="Not in project"
    />
  {/snippet}
</FieldGroup>
