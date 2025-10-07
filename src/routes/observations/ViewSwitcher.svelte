<script lang="ts">
  import { Segment } from '@skeletonlabs/skeleton-svelte';
  import { BookImage, Map, Sheet } from '@lucide/svelte';

  let { view = $bindable('cards') }: { view: string } = $props();
</script>

<Segment
  value={view}
  onValueChange={(e: { value: string | null }) => (view = e.value || 'cards')}
  background="bg-white shadow-lg"
>
  <Segment.Item value="cards">
    <div class="flex flex-row gap-1 justify-center items-center">
      <BookImage size={20} />
      Cards
    </div>
  </Segment.Item>
  <Segment.Item value="table">
    <div class="flex flex-row gap-1 justify-center items-center">
      <Sheet size={20} />
      Table
    </div>
  </Segment.Item>
  <Segment.Item value="map">
    <div class="flex flex-row gap-1 justify-center items-center">
      <Map size={20} />
      Map
    </div>
  </Segment.Item>
</Segment>
