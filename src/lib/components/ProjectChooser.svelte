<script lang="ts">
  import SearchChooser from './SearchChooser.svelte';
  import type { SearchResult, Project } from '$lib/types/inaturalist';
  import type { ComboboxItem } from '$lib/types/ui';

  let {
    selectedId = $bindable(),
    onChange,
    label = "Project"
  }: {
    selectedId?: number | null;
    onChange?: () => void;
    label?: string;
  } = $props();

  const mapProjectResult = (result: SearchResult): ComboboxItem => {
    const project = (result.project || result.record) as Project;
    return {
      label: project.title,
      value: project.id.toString(),
      item: project
    };
  };
</script>

<SearchChooser
  bind:selectedId
  {onChange}
  {label}
  source="projects"
  mapResultFn={mapProjectResult}
  placeholder={label}
>
  {#snippet thumbnail({selectedItem}: { selectedItem: Project | null })}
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

  {#snippet itemContent({item}: { item: ComboboxItem })}
    {@const project = item.item as Project}
    <div class="flex w-full gap-2 items-center">
      {#if project?.icon}
        <img
          src={project.icon}
          alt={project.title}
          class="w-12 h-12 object-cover rounded"
        />
      {:else}
        <div class="w-12 h-12 bg-surface-200-800 rounded"></div>
      {/if}
      <div class="flex-1">
        <div class="line-clamp-1 text-ellipsis font-semibold">
          {project?.title || item.label}
        </div>
        {#if project?.project_type}
          <div class="line-clamp-1 text-ellipsis text-sm">
            {project.project_type}
          </div>
        {/if}
      </div>
    </div>
  {/snippet}
</SearchChooser>
