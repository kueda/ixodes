<script lang="ts">
  import { User as UserIcon } from '@lucide/svelte';
  import SearchChooser from './SearchChooser.svelte';
  import type { SearchResult, User } from '$lib/types/inaturalist';
  import type { ComboboxItem } from '$lib/types/ui';

  let {
    selectedId = $bindable(),
    onChange,
    label = "User"
  }: {
    selectedId?: number | string | null;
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
        <div class="h-9 rounded-full aspect-square bg-surface-500 flex items-center justify-center text-primary-contrast-500">
          <UserIcon size={16} />
        </div>
      {/if}
    {:else}
      <div class="h-9 rounded-full aspect-square bg-surface-200-800 flex items-center justify-center text-primary-contrast-200">
          <UserIcon size={16} />
        </div>
    {/if}
  {/snippet}

  {#snippet itemContent({item}: { item: ComboboxItem })}
    {@const user = item.item as User}
    <div class="flex w-full gap-2 items-center">
      {#if user?.icon}
        <img
          src={user.icon.replace('thumb', 'medium')}
          alt={user.login}
          class="h-9 rounded-full aspect-square object-cover"
        />
      {:else}
        <!-- <div class="w-12 h-12 bg-surface-200-800 rounded-full"></div> -->
        <div class="h-9 rounded-full aspect-square bg-surface-200-800 flex items-center justify-center text-primary-contrast-200">
          <UserIcon size={16} />
        </div>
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
