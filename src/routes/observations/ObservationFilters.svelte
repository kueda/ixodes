<script>
  import TaxonFields from './TaxonFields.svelte';
  import PlaceFields from './PlaceFields.svelte';
  import UserFields from './UserFields.svelte';
  import DateFields from './DateFields.svelte';
  import ProjectFields from './ProjectFields.svelte';
  import AttributeFields from './AttributeFields.svelte';
  import OtherFields from './OtherFields.svelte';

  let {
    params = $bindable(),
    onSearch,
    initialExpanded = {},
    onExpandedChange
  } = $props();

  let fieldGroupsExpanded = $state({
    'taxon-fields': false,
    'place-fields': false,
    'user-fields': false,
    'date-fields': false,
    'project-fields': false,
    'attribute-fields': false,
    'other-fields': false
  });

  let isInitialized = $state(false);

  // Expand the relevant field groups when the component first initializes and
  // we have values for the groups that need to be initially expanded. We
  // can't use onMount for this b/c the component might receive
  // initialExpanded values after being mounted.
  $effect(() => {
    if (!isInitialized && Object.keys(initialExpanded).length > 0) {
      fieldGroupsExpanded = { ...fieldGroupsExpanded, ...initialExpanded };
      isInitialized = true;
    }
  });

  // Separately, we want to fire a callback whenever the field groups are
  // expanded or closed
  $effect(() => {
    onExpandedChange?.(fieldGroupsExpanded);
  });
</script>


<TaxonFields bind:params {onSearch} bind:expanded={fieldGroupsExpanded['taxon-fields']} />
<PlaceFields bind:params {onSearch} bind:expanded={fieldGroupsExpanded['place-fields']} />
<UserFields bind:params {onSearch} bind:expanded={fieldGroupsExpanded['user-fields']} />
<DateFields bind:params {onSearch} bind:expanded={fieldGroupsExpanded['date-fields']} />
<ProjectFields bind:params {onSearch} bind:expanded={fieldGroupsExpanded['project-fields']} />
<AttributeFields bind:params {onSearch} bind:expanded={fieldGroupsExpanded['attribute-fields']} />
<OtherFields bind:params {onSearch} bind:expanded={fieldGroupsExpanded['other-fields']} />
