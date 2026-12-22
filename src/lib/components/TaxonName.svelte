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

  let isTwoLines = $derived(numLines > 1 && !!taxon?.preferred_common_name);
  let firstLineClass = $derived(isTwoLines ? `${firstClass} line-clamp-1` : firstClass);
  let secondLineClass = $derived(
    isTwoLines ? `${secondClass} text-xs line-clamp-1` : secondClass
  );
  let wrapperClass = $derived(numLines > 0 ? `${className} line-clamp-${numLines}` : className);
</script>

<div class={wrapperClass}>
  {#if taxon}
    {#if taxon.preferred_common_name && taxon.preferred_common_name.length > 0}
      <div class={firstLineClass}>
        {#if sciFirst}
          <ScientificName {taxon} />
        {:else}
          {taxon.preferred_common_name}
        {/if}
      </div>
      <div class={secondLineClass}>
        {#if sciFirst}
          {taxon.preferred_common_name}
        {:else}
          <ScientificName {taxon} />
        {/if}
      </div>
    {:else}
      <div class={firstLineClass}>
        <ScientificName {taxon} />
      </div>
    {/if}
  {:else if numLines > 1}
    <div class={firstLineClass}>Unknown</div>
  {/if}
</div>
