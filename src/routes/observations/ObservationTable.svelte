<script>
  import { Avatar } from '@skeletonlabs/skeleton-svelte/composed';

  let { observations } = $props();
</script>

<div class="overflow-x-auto">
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
            <div class="w-16 h-16 bg-black overflow-hidden rounded">
              {#if obs.photos.length > 0}
                <img
                  alt={obs.species_guess}
                  src={obs.photos[0].photoUrl("square")}
                  class="w-full h-full object-cover"
                />
              {/if}
            </div>
          </td>
          <td>
            {#if obs.taxon}
              <div>
                <div class="font-semibold">{obs.taxon.preferred_common_name}</div>
                <div class="text-sm italic text-surface-600-400">{obs.taxon.name}</div>
              </div>
            {:else}
              <div class="text-surface-500">Unknown</div>
            {/if}
          </td>
          <td>
            <div class="flex items-center gap-2">
              <Avatar class="size-8">
                <Avatar.Image src={obs.user.icon?.replace('thumb', 'medium')} />
                <Avatar.Fallback>{obs.user.login[0]}</Avatar.Fallback>
              </Avatar>
              <span>{obs.user.login}</span>
            </div>
          </td>
          <td>
            <span class="whitespace-nowrap">
              {obs.time_observed_at || obs.observed_on}
            </span>
          </td>
          <td>
            <span class="whitespace-nowrap">
              {obs.created_at}
            </span>
          </td>
          <td>
            {#if obs.quality_grade === 'research'}
              <span class="badge variant-filled-success">Research</span>
            {:else if obs.quality_grade === 'needs_id'}
              <span class="badge variant-filled-warning">Needs ID</span>
            {:else}
              <span class="badge variant-filled-surface">Casual</span>
            {/if}
          </td>
          <td>{obs.place_guess}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
