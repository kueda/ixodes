<script lang="ts">
  import type { Taxon } from '$lib/types/inaturalist';

  let {
    taxon,
    class: className = '',
    firstClass = '',
    secondClass = '',
    numLines = 0,
    sciFirst = false
  } = $props();

  if (numLines > 1 && taxon?.preferred_common_name) {
    firstClass += " line-clamp-1";
    secondClass += " text-xs line-clamp-1";
  }

  if (numLines > 0) {
    className += ` line-clamp-${numLines}`;
  }
</script>

{#snippet scientificName(taxon: Taxon)}
  {#if taxon.rank_level && taxon.rank_level > 10}
    <span class="capitalize">{taxon.rank}</span>
  {/if}
  {#if taxon.rank_level && taxon.rank_level <= 20}
    <i>{taxon.name}</i>
  {:else}
    {taxon.name}
  {/if}
{/snippet}

<div class={className}>
  {#if taxon}
    {#if taxon.preferred_common_name && taxon.preferred_common_name.length > 0}
      <div class={firstClass}>
        {#if sciFirst}
          {@render scientificName(taxon)}
        {:else}
          {taxon.preferred_common_name}
        {/if}
      </div>
      <div class={secondClass}>
        {#if sciFirst}
          {taxon.preferred_common_name}
        {:else}
          {@render scientificName(taxon)}
        {/if}
      </div>
    {:else}
      <div class={firstClass}>
        {@render scientificName(taxon)}
      </div>
    {/if}
  {:else if numLines > 1}
    <div class={firstClass}>Unknown</div>
  {/if}
</div>
