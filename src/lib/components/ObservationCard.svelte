<script lang="ts">
  import TaxonName from '$lib/components/TaxonName.svelte';
  import ObservationMediaThumbnail from '$lib/components/ObservationMediaThumbnail.svelte';
  import MessageSquare from '@lucide/svelte/icons/message-square';
  import HandHelping from '@lucide/svelte/icons/hand-helping';
  import Heart from '@lucide/svelte/icons/heart';
  import type { Identification } from '$lib/types/inaturalist';
  import { formatRelativeDate } from '$lib/utils/formatRelativeDate';

  let {
    observation,
    layout = 'vertical',
    headerClass = ''
  }: {
    observation: any;
    layout?: 'vertical' | 'horizontal';
    headerClass?: string;
  } = $props();
</script>

<div class="observation card preset-filled-surface-100-900 border-surface-200-800 rounded-md border-2 divide-surface-200-800 {layout === 'horizontal' ? 'flex flex-row' : 'w-full min-w-0 divide-y md:w-46'}">
  <header class="overflow-hidden {headerClass} {layout === 'horizontal' ? 'shrink-0 rounded-l-sm' : 'rounded-t-sm'}">
    <a class="block" href="https://www.inaturalist.org/observations/{observation.id}">
      <ObservationMediaThumbnail observation={observation} />
    </a>
  </header>
  <div class="{layout === 'horizontal' ? 'flex flex-col flex-grow divide-y divide-surface-200-800' : ''}">
    <article class="space-y-4 p-2 {layout === 'horizontal' ? 'flex-grow' : 'h-[59px]'}">
      <a href="https://www.inaturalist.org/observations/{observation.id}">
        <TaxonName taxon={observation.taxon} numLines={2} />
      </a>
    </article>
    <footer class="flex flex-col">
      <div class="p-2 flex flex-row items-center justify-between gap-2 overflow-hidden">
        <small class="flex min-w-0 items-center gap-2">
          {#if observation.user.icon}
            <a class="shrink-0" href="https://www.inaturalist.org/people/{observation.user.login}">
              <img class="w-6 h-6 rounded-full aspect-square object-cover" src={observation.user.icon?.replace('thumb', 'medium')} alt={observation.user.login} />
            </a>
          {:else}
            <a
              href="https://www.inaturalist.org/people/{observation.user.login}"
              class="w-6 h-6 shrink-0 rounded-full aspect-square object-cover preset-filled-surface-500 text-center leading-5.5"
            >
              {observation.user.login[0]}
            </a>
          {/if}
          <a
            class="truncate"
            title={observation.user.login}
            href="https://www.inaturalist.org/people/{observation.user.login}"
          >
            {observation.user.login}
          </a>
        </small>
        <small class="shrink-0" title={observation.time_observed_at || observation.observed_on}>
          {formatRelativeDate(observation.time_observed_at || observation.observed_on)}
        </small>
      </div>
      <a
        href="https://www.inaturalist.org/observations/{observation.id}"
        class="flex flex-row justify-between items-center text-xs leading-4 preset-filled-surface-200-800 rounded-b-sm overflow-hidden"
      >
        <div class="grow px-1 py-2 md:px-2 flex justify-center gap-1 {observation.comments.length > 0 ? 'preset-filled-surface-500' : ''}">
          <MessageSquare size={16} />
          <span>{observation.comments.length}</span>
        </div>
        <div class="grow px-1 py-2 md:px-2 flex justify-center gap-1 {observation.votes.length > 0 ? 'preset-filled-surface-500' : ''}">
          <Heart size={16} />
          <span>{observation.votes.length}</span>
        </div>
        <div class="grow px-1 py-2 md:px-2 flex justify-center gap-1 {observation.identifications.find((i: Identification) => (i?.body && i.body.length > 0)) ? 'preset-filled-surface-500' : ''}">
          <HandHelping size={16} />
          <span>{observation.identifications.length}</span>
        </div>
        <div class="grow px-1 py-2 text-center md:px-2">
          {#if observation.quality_grade === "research"}
            <abbr title="Research Grade">RG</abbr>
          {:else if observation.quality_grade === "needs_id"}
            <abbr title="Needs ID">NI</abbr>
          {:else}
            <abbr title="Casual">C</abbr>
          {/if}
        </div>
      </a>
    </footer>
  </div>
</div>
