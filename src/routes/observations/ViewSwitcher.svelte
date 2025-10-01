<script>
  import { Segment } from '@skeletonlabs/skeleton-svelte';

  let { view = $bindable('cards') } = $props();
</script>

<div class="fixed bottom-6 right-6 z-50">
  <Segment
    value={view}
    onValueChange={(e) => (view = e.value)}
    background="bg-white shadow-lg"
  >
    <Segment.Item value="cards">Cards</Segment.Item>
    <Segment.Item value="table">Table</Segment.Item>
  </Segment>
</div>
