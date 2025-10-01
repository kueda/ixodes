<script>
  let { chooserComponent, paramValue = $bindable(), onChange, ...restProps } = $props();

  let nextKey = 1;
  let items = $state([{ key: 0, id: null }]);
  let isInitialized = false;

  // paramValue is either a single ID or a comma-separated list of IDs, so
  // here we map that into items
  $effect(() => {
    if (!isInitialized && paramValue) {
      const ids = paramValue.split(',').filter(id => id);
      if (ids.length > 0) {
        items = ids.map((id, index) => ({ key: index, id: Number(id) }));
        nextKey = ids.length;
      }
      isInitialized = true;
    }
  });

  // This is the reverse, mapping items into a valid paramValue
  function updateParam() {
    const validIds = items.filter(item => item.id != null).map(item => item.id);
    paramValue = validIds.length > 0 ? validIds.join(',') : undefined;
  }

  function addChooser() {
    items = [...items, { key: nextKey++, id: null }];
  }

  function removeChooser(key) {
    items = items.filter(item => item.key !== key);
    updateParam();
    onChange?.();
  }
</script>

{#each items as item, i (item.key)}
  <div class="flex gap-2 items-start">
    <div class="flex-1">
      <svelte:component
        this={chooserComponent}
        bind:selectedId={item.id}
        onChange={() => {
          updateParam();
          onChange?.();
        }}
        {...restProps}
      />
    </div>
    {#if i === items.length - 1}
      <button
        type="button"
        class="btn btn-sm h-full aspect-square"
        onclick={addChooser}
        aria-label="Add"
      >
        +
      </button>
    {:else}
      <button
        type="button"
        class="btn btn-sm h-full aspect-square"
        onclick={() => removeChooser(item.key)}
        aria-label="Remove"
      >
        -
      </button>
    {/if}
  </div>
{/each}
