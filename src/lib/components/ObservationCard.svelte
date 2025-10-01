<script>
  import { Avatar } from '@skeletonlabs/skeleton-svelte/composed';
  import TaxonName from '$lib/components/TaxonName.svelte';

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
  <article class="space-y-4 p-2 h-[59px]">
    <TaxonName taxon={observation.taxon} numLines={2} />
  </article>
  <footer class="p-2">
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
