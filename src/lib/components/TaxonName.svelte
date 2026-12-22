<script lang="ts">
  import ScientificName from '$lib/components/ScientificName.svelte';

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

<div class={className}>
  {#if taxon}
    {#if taxon.preferred_common_name && taxon.preferred_common_name.length > 0}
      <div class={firstClass}>
        {#if sciFirst}
          <ScientificName {taxon} />
        {:else}
          {taxon.preferred_common_name}
        {/if}
      </div>
      <div class={secondClass}>
        {#if sciFirst}
          {taxon.preferred_common_name}
        {:else}
          <ScientificName {taxon} />
        {/if}
      </div>
    {:else}
      <div class={firstClass}>
        <ScientificName {taxon} />
      </div>
    {/if}
  {:else if numLines > 1}
    <div class={firstClass}>Unknown</div>
  {/if}
</div>
