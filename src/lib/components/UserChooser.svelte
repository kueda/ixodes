<script lang="ts">
  import SearchChooser from './SearchChooser.svelte';
  import type { SearchResult, User } from '$lib/types/inaturalist';
  import type { ComboboxItem } from '$lib/types/ui';

  let {
    selectedId = $bindable(),
    onChange,
    label = "User"
  }: {
    selectedId?: number | null;
    onChange?: () => void;
    label?: string;
  } = $props();

  const mapUserResult = (result: SearchResult): ComboboxItem => {
    const user = (result.user || result.record) as User;
    return {
      label: user.login,
      value: user.id.toString(),
      item: user
    };
  };
</script>

<SearchChooser
  bind:selectedId
  {onChange}
  {label}
  source="users"
  mapResultFn={mapUserResult}
  placeholder={label}
>
  {#snippet thumbnail({selectedItem}: { selectedItem: User | null })}
    {#if selectedItem}
      {#if selectedItem.icon}
        <img
          src={selectedItem.icon.replace('thumb', 'medium')}
          alt={selectedItem.login}
          class="aspect-square h-9 object-cover rounded-full"
        />
      {:else}
        <div class="aspect-square h-9 bg-surface-200-800 rounded-full"></div>
      {/if}
    {:else}
      <div class="aspect-square h-9 bg-surface-200-800 rounded-full"></div>
    {/if}
  {/snippet}

  {#snippet itemContent({item}: { item: ComboboxItem })}
    {@const user = item.item as User}
    <div class="flex w-full gap-2 items-center">
      {#if user?.icon}
        <img
          src={user.icon.replace('thumb', 'medium')}
          alt={user.login}
          class="w-12 h-12 object-cover rounded-full"
        />
      {:else}
        <div class="w-12 h-12 bg-surface-200-800 rounded-full"></div>
      {/if}
      <div class="flex-1">
        <div class="line-clamp-1 text-ellipsis font-semibold">
          {user?.login || item.label}
        </div>
        {#if user?.name}
          <div class="line-clamp-1 text-ellipsis text-sm">
            {user.name}
          </div>
        {/if}
      </div>
    </div>
  {/snippet}
</SearchChooser>
