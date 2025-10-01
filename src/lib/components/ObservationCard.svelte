<script lang="ts">
  import { Avatar } from '@skeletonlabs/skeleton-svelte/composed';
  import TaxonName from '$lib/components/TaxonName.svelte';
  import ObservationMediaThumbnail from '$lib/components/ObservationMediaThumbnail.svelte';
  import { MessageSquare, HandHelping, Heart } from '@lucide/svelte';
  import type { Identification } from '$lib/types/inaturalist';
  import { formatRelativeDate } from '$lib/utils/formatRelativeDate';

  let { observation } = $props();
</script>

<div class="observation card preset-filled-surface-100-900 border-surface-200-800 rounded-md border-2 divide-surface-200-800 w-46 divide-y">
  <header class="overflow-hidden h-[180px] rounded-t-sm">
    <ObservationMediaThumbnail observation={observation} />
  </header>
  <article class="space-y-4 p-2 h-[59px]">
    <TaxonName taxon={observation.taxon} numLines={2} />
  </article>
  <footer class="flex flex-col">
    <div class="p-2 flex flex-row items-center justify-between">
      <small class="flex shrink items-center gap-2">
        {#if observation.user.icon}
          <img class="w-6 h-6 rounded-full aspect-square object-cover" src={observation.user.icon?.replace('thumb', 'medium')} alt={observation.user.login} />
        {:else}
          <span class="w-6 h-6 rounded-full aspect-square object-cover preset-filled-surface-500 text-center leading-5.5">{observation.user.login[0]}</span>
        {/if}
        <span
          class="truncate"
          title={observation.user.login}
        >
          {observation.user.login}
        </span>
      </small>
      <small title={observation.time_observed_at || observation.observed_on}>
        {formatRelativeDate(observation.time_observed_at || observation.observed_on)}
      </small>
    </div>
    <div class="flex flex-row justify-between items-center text-xs leading-4 preset-filled-surface-200-800 rounded-b-sm overflow-hidden">
      <div class="grow p-2 grid grid-cols-2 text-center {observation.comments.length > 0 ? 'preset-filled-surface-500' : ''}">
        <MessageSquare size={16} />
        <span>{observation.comments.length}</span>
      </div>
      <div class="grow p-2 grid grid-cols-2 text-center {observation.votes.length > 0 ? 'preset-filled-surface-500' : ''}">
        <Heart size={16} />
        <span>{observation.votes.length}</span>
      </div>
      <div class="grow p-2 grid grid-cols-2 text-center {observation.identifications.find((i: Identification) => (i?.body && i.body.length > 0)) ? 'preset-filled-surface-500' : ''}">
        <HandHelping size={16} />
        <span>{observation.identifications.length}</span>
      </div>
      <div class="grow p-2">
        {#if observation.quality_grade === "research"}
          <abbr title="Research Grade">RG</abbr>
        {:else if observation.quality_grade === "needs_id"}
          <abbr title="Needs ID">NI</abbr>
        {:else}
          <abbr title="Casual">C</abbr>
        {/if}
      </div>
    </div>
  </footer>
</div>
