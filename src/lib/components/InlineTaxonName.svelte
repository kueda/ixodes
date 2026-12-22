<script lang="ts">
  import ScientificName from '$lib/components/ScientificName.svelte';
  import type { Taxon } from '$lib/types/inaturalist';

  let { taxon, truncate = false }: {
    taxon: Taxon;
    // Fit on one line by cutting off the common name, then the scientific name if need be
    truncate?: boolean;
  } = $props();
</script>

<!-- For use in a sentence. TaxonName is for when the name stands alone. -->
{#if truncate}
  <span class="flex min-w-0 gap-1">
    {#if taxon.preferred_common_name}
      <span class="min-w-0 truncate">{taxon.preferred_common_name}</span>
      <span class="max-w-full shrink-0 truncate">(<ScientificName {taxon} />)</span>
    {:else}
      <span class="min-w-0 truncate"><ScientificName {taxon} /></span>
    {/if}
  </span>
{:else if taxon.preferred_common_name}
  {taxon.preferred_common_name} (<ScientificName {taxon} />)
{:else}
  <ScientificName {taxon} />
{/if}
