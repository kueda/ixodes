<script lang="ts">
  import { Segment } from '@skeletonlabs/skeleton-svelte';

  let { view = $bindable('cards') }: { view: string } = $props();
</script>

<div class="fixed bottom-6 right-6 z-50">
  <Segment
    value={view}
    onValueChange={(e: { value: string | null }) => (view = e.value || 'cards')}
    background="bg-white shadow-lg"
  >
    <Segment.Item value="cards">Cards</Segment.Item>
    <Segment.Item value="table">Table</Segment.Item>
  </Segment>
</div>
