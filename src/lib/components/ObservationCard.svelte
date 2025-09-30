<script>
  import { Avatar } from '@skeletonlabs/skeleton-svelte/composed';

  let { observation } = $props();
</script>

<div class="observation card preset-filled-surface-100-900 border-surface-200-800 divide-surface-200-800 max-w-m10 divide-y">
  <header class="overflow-hidden aspect-square bg-black">
    {#if observation.photos.length > 0}
      <img
        alt={observation.species_guess}
        src={observation.photos[0].photoUrl("medium")}
        class="w-full h-full object-cover"
      />
    {/if}
  </header>
  <article class="space-y-4 p-4">
    <div>
      {#if observation.taxon}
        <h2 class="h7 text-ellipsis line-clamp-1">{observation.taxon.preferred_common_name}&nbsp;</h2>
        <h3 class="h8 text-sm text-ellipsis line-clamp-1"><i>{observation.taxon.name}</i>&nbsp;</h3>
      {:else}
        <h2 aria-hidden class="h7">&nbsp;</h2>
        <h3 aria-hidden="true" class="h8">&nbsp;</h3>
      {/if}
    </div>
  </article>
  <footer class="p-4">
    <small class="flex items-center gap-2">
      <Avatar class="size-8">
        <Avatar.Image src={observation.user.icon?.replace('thumb', 'medium')} />
        <Avatar.Fallback>{observation.user.login[0]}</Avatar.Fallback>
      </Avatar>
      {observation.user.login}
    </small>
    <small>Observed on: {observation.observed_on}</small>
  </footer>
</div>
