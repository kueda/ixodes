<script>
  import UserChooser from '$lib/components/UserChooser.svelte';
  import MultiChooser from '$lib/components/MultiChooser.svelte';
  import FieldGroup from '$lib/components/FieldGroup.svelte';

  let { params = $bindable(), onSearch, expanded = $bindable(false) } = $props();
</script>

<FieldGroup bind:expanded expandLabel="Show other user fields" collapseLabel="Hide other user fields">
  {#snippet children()}
    <MultiChooser
      chooserComponent={UserChooser}
      bind:paramValue={params.user_id}
      onChange={onSearch}
      label="Observer"
    />
  {/snippet}

  {#snippet expandedContent()}
    <span class="label-text">Identifier</span>
    <MultiChooser
      chooserComponent={UserChooser}
      bind:paramValue={params.ident_user_id}
      onChange={onSearch}
      label="Identifier"
    />
  {/snippet}
</FieldGroup>
