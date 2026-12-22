<script lang="ts">
  import { SegmentedControl } from '@skeletonlabs/skeleton-svelte';
  import BookImage from '@lucide/svelte/icons/book-image';
  import Map from '@lucide/svelte/icons/map';
  import Sheet from '@lucide/svelte/icons/sheet';

  let { view = $bindable('cards') }: { view: string } = $props();

  const views = [
    { value: 'cards', label: 'Cards', Icon: BookImage },
    { value: 'table', label: 'Table', Icon: Sheet },
    { value: 'map', label: 'Map', Icon: Map }
  ];
</script>

<SegmentedControl value={view} onValueChange={e => (view = e.value || 'cards')}>
  <SegmentedControl.Control class="bg-surface-50-950 shadow-lg">
    <SegmentedControl.Indicator />
    {#each views as { value, label, Icon } (value)}
      <SegmentedControl.Item {value}>
        <SegmentedControl.ItemText class="flex flex-row gap-1 justify-center items-center">
          <Icon size={20} />
          {label}
        </SegmentedControl.ItemText>
        <SegmentedControl.ItemHiddenInput />
      </SegmentedControl.Item>
    {/each}
  </SegmentedControl.Control>
</SegmentedControl>
