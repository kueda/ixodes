<script>
  import SearchChooser from './SearchChooser.svelte';

  let { userId = $bindable(), onChange, label = "User" } = $props();

  const mapUserResult = (result) => {
    const user = result.user || result.record;
    return {
      label: user.login,
      value: user.id.toString(),
      item: user
    };
  };
</script>

<SearchChooser
  bind:selectedId={userId}
  {onChange}
  {label}
  source="users"
  mapResultFn={mapUserResult}
  placeholder={label}
>
  {#snippet thumbnail({selectedItem})}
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

  {#snippet itemContent({item})}
    <div class="flex w-full gap-2 items-center">
      {#if item.item?.icon}
        <img
          src={item.item.icon.replace('thumb', 'medium')}
          alt={item.item.login}
          class="w-12 h-12 object-cover rounded-full"
        />
      {:else}
        <div class="w-12 h-12 bg-surface-200-800 rounded-full"></div>
      {/if}
      <div class="flex-1">
        <div class="line-clamp-1 text-ellipsis font-semibold">
          {item.item?.login || item.label}
        </div>
        {#if item.item?.name}
          <div class="line-clamp-1 text-ellipsis text-sm">
            {item.item.name}
          </div>
        {/if}
      </div>
    </div>
  {/snippet}
</SearchChooser>
