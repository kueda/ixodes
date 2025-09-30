<script>
  import TaxonFields from './TaxonFields.svelte';
  import PlaceFields from './PlaceFields.svelte';
  import UserFields from './UserFields.svelte';
  import DateFields from './DateFields.svelte';
  import ProjectFields from './ProjectFields.svelte';
  import AttributeFields from './AttributeFields.svelte';
  import OtherFields from './OtherFields.svelte';

  let { params = $bindable(), onSearch } = $props();

  let fieldGroupsExpanded = $state({
    'taxon-fields': false,
    'place-fields': false,
    'user-fields': false,
    'date-fields': false,
    'project-fields': false,
    'attribute-fields': false,
    'other-fields': false
  });
</script>


<TaxonFields bind:params {onSearch} bind:expanded={fieldGroupsExpanded['taxon-fields']} />
<PlaceFields bind:params {onSearch} bind:expanded={fieldGroupsExpanded['place-fields']} />
<UserFields bind:params {onSearch} bind:expanded={fieldGroupsExpanded['user-fields']} />
<DateFields bind:params {onSearch} bind:expanded={fieldGroupsExpanded['date-fields']} />
<ProjectFields bind:params {onSearch} bind:expanded={fieldGroupsExpanded['project-fields']} />
<AttributeFields bind:params {onSearch} bind:expanded={fieldGroupsExpanded['attribute-fields']} />
<OtherFields bind:params {onSearch} bind:expanded={fieldGroupsExpanded['other-fields']} />
