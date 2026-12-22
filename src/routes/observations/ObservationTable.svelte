<script>
  import ObservationMediaThumbnail from '$lib/components/ObservationMediaThumbnail.svelte';
  import TaxonName from '$lib/components/TaxonName.svelte';
  import ObservationDateTime from '$lib/components/ObservationDateTime.svelte';
  import { Avatar } from '@skeletonlabs/skeleton-svelte';

  let { observations } = $props();
</script>

<table class="table table-hover">
  <thead>
    <tr>
      <th class="w-20">Photo</th>
      <th>Taxon</th>
      <th>Observer</th>
      <th>Observed</th>
      <th>Created</th>
      <th>Quality</th>
      <th>Place</th>
    </tr>
  </thead>
  <tbody>
    {#each observations as obs (obs.id)}
      <tr>
        <td>
          <a
            href="https://www.inaturalist.org/observations/{obs.id}"
            class="block w-16 h-16 overflow-hidden rounded"
          >
            <ObservationMediaThumbnail observation={obs} smallIconClass="rounded-bl-sm" smallIconSize={12} />
          </a>
        </td>
        <td>
          <a href="https://www.inaturalist.org/observations/{obs.id}">
            <TaxonName
              taxon={obs.taxon}
              numLines={2}
              firstClass="text-ellipsis"
              secondClass="text-ellipsis"
            />
          </a>
        </td>
        <td>
          <div class="flex items-center gap-2">
            <a href="https://www.inaturalist.org/people/{obs.user.login}">
              <Avatar class="size-8 preset-filled-surface-400-600">
                <Avatar.Image src={obs.user.icon?.replace('thumb', 'medium')} />
                <Avatar.Fallback>{obs.user.login[0]}</Avatar.Fallback>
              </Avatar>
            </a>
            <a href="https://www.inaturalist.org/people/{obs.user.login}">
              {obs.user.login}
            </a>
          </div>
        </td>
        <td>
          <ObservationDateTime datetime={obs.time_observed_at || obs.observed_on} />
        </td>
        <td>
          <ObservationDateTime datetime={obs.created_at} mode="created" />
        </td>
        <td>
          {#if obs.quality_grade === 'research'}
            <span class="badge text-xs variant-filled-success">Research</span>
          {:else if obs.quality_grade === 'needs_id'}
            <span class="badge text-xs variant-filled-warning">Needs ID</span>
          {:else}
            <span class="badge text-xs variant-filled-surface">Casual</span>
          {/if}
        </td>
        <td>{obs.place_guess}</td>
      </tr>
    {/each}
  </tbody>
</table>
