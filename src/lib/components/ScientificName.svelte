<script lang="ts">
  import type { Taxon } from '$lib/types/inaturalist';

  let { taxon }: { taxon: Taxon } = $props();

  // iNat leaves these out of the name itself
  const INFRASPECIFIC_RANKS: Record<string, string> = {
    subspecies: 'ssp.',
    variety: 'var.',
    form: 'f.'
  };

  let infraspecificRank = $derived(INFRASPECIFIC_RANKS[taxon.rank]);
  let lastSpace = $derived(taxon.name.lastIndexOf(' '));
</script>

<!-- No whitespace between blocks, so this can directly follow punctuation like an open paren -->
{#if taxon.rank_level && taxon.rank_level > 10}
  <span class="capitalize">{taxon.rank}</span>{' '}
{/if}{#if infraspecificRank && lastSpace > 0}
  <i>{taxon.name.slice(0, lastSpace)}</i> {infraspecificRank} <i>{taxon.name.slice(lastSpace + 1)}</i>
{:else if taxon.rank_level && taxon.rank_level <= 20}
  <i>{taxon.name}</i>
{:else}
  {taxon.name}
{/if}
