<script lang="ts">
  import { AudioLines, ImageOff } from '@lucide/svelte';

  let {
    observation,
    smallIconSize = 16,
    smallIconClass = ''
  } = $props();
</script>

<div class="aspect-square preset-filled-surface-200-800 flex justify-center items-center relative">
  {#if observation.photos.length > 0}
    {#if observation.sounds.length > 0}
      <div class="aspect-square preset-filled-surface-200-800 top-0 right-0 p-2 absolute rounded-bl-md {smallIconClass}">
        <AudioLines size={smallIconSize} aria-label="Sound recording" />
      </div>
    {/if}
    <img
      alt={observation.species_guess}
      src={observation.photos[0].photoUrl("medium")}
      class="w-full h-full object-cover"
    />
  {:else if observation.sounds.length > 0}
    <AudioLines size={46} aria-label="Sound recording" />
  {:else}
    <ImageOff size={46} aria-label="No photo" />
  {/if}
</div>
