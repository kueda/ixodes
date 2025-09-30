<script>
  import SearchChooser from './SearchChooser.svelte';

  let { projectId = $bindable(), onChange, label = "Project" } = $props();

  const mapProjectResult = (result) => {
    const project = result.project || result.record;
    return {
      label: project.title,
      value: project.id.toString(),
      item: project
    };
  };
</script>

<SearchChooser
  bind:selectedId={projectId}
  {onChange}
  {label}
  source="projects"
  mapResultFn={mapProjectResult}
  placeholder={label}
>
  {#snippet thumbnail({selectedItem})}
    {#if selectedItem}
      {#if selectedItem.icon}
        <img
          src={selectedItem.icon}
          alt={selectedItem.title}
          class="aspect-square h-9 object-cover rounded"
        />
      {:else}
        <div class="aspect-square h-9 bg-surface-200-800 rounded"></div>
      {/if}
    {:else}
      <div class="aspect-square h-9 bg-surface-200-800 rounded"></div>
    {/if}
  {/snippet}

  {#snippet itemContent({item})}
    <div class="flex w-full gap-2 items-center">
      {#if item.item?.icon}
        <img
          src={item.item.icon}
          alt={item.item.title}
          class="w-12 h-12 object-cover rounded"
        />
      {:else}
        <div class="w-12 h-12 bg-surface-200-800 rounded"></div>
      {/if}
      <div class="flex-1">
        <div class="line-clamp-1 text-ellipsis font-semibold">
          {item.item?.title || item.label}
        </div>
        {#if item.item?.place_name}
          <div class="line-clamp-1 text-ellipsis text-sm">
            {item.item.place_name}
          </div>
        {/if}
      </div>
    </div>
  {/snippet}
</SearchChooser>
