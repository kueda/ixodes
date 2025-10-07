<script lang="ts">
  import type { Component } from 'svelte';

  type ChooserItem = {
    key: number;
    id: number | string | null;
  };

  let {
    ChooserComponent,
    paramValue = $bindable(),
    onChange,
    ...restProps
  }: {
    ChooserComponent: Component;
    paramValue?: string;
    onChange?: () => void;
    [key: string]: any;
  } = $props();

  let nextKey = 1;
  let items = $state<ChooserItem[]>([{ key: 0, id: null }]);
  let lastParamValue = '';
  let isUpdatingFromParam = false;

  // paramValue is either a single ID or a comma-separated list of IDs, so
  // here we map that into items. IDs can be numeric or strings (e.g., user login)
  $effect(() => {
    const currentParamValue = paramValue || '';
    if (currentParamValue !== lastParamValue && !isUpdatingFromParam) {
      lastParamValue = currentParamValue;
      if (paramValue) {
        const ids = paramValue.split(',').filter((id: string) => id);
        if (ids.length > 0) {
          items = ids.map((id: string, index: number) => {
            const numericId = Number(id);
            return { key: index, id: isNaN(numericId) ? id : numericId };
          });
          nextKey = ids.length;
        }
      } else {
        items = [{ key: 0, id: null }];
        nextKey = 1;
      }
    }
  });

  // This is the reverse, mapping items into a valid paramValue
  function updateParam() {
    isUpdatingFromParam = true;
    const validIds = items.filter(item => item.id != null).map(item => item.id);
    const newParamValue = validIds.length > 0 ? validIds.join(',') : undefined;
    paramValue = newParamValue;
    lastParamValue = newParamValue || '';
    queueMicrotask(() => {
      isUpdatingFromParam = false;
    });
  }

  function addChooser() {
    items = [...items, { key: nextKey++, id: null }];
  }

  function removeChooser(key: number) {
    items = items.filter(item => item.key !== key);
    updateParam();
    onChange?.();
  }
</script>

{#each items as item, i (item.key)}
  <div class="flex gap-2 items-start">
    <div class="flex-1">
      <ChooserComponent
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
