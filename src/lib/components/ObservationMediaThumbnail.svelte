<script lang="ts">
  import AudioLines from '@lucide/svelte/icons/audio-lines';
  import ImageOff from '@lucide/svelte/icons/image-off';
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';

  let {
    observation,
    smallIconSize = 16,
    smallIconClass = ''
  } = $props();

  let imageLoaded = $state(false);
  let mediumSrc = $state('');
  let containerElement: HTMLDivElement;

  onMount(() => {
    if (observation.photos.length > 0) {
      // Watch the contents of the thumbnail for when they intersect the
      // viewport, and only load the larger photo then
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const img = new Image();
            mediumSrc = observation.photos[0].photoUrl("medium");
            img.onload = () => {
              imageLoaded = true;
            };
            img.src = mediumSrc;
            observer.disconnect();
          }
        });
      }, {
        rootMargin: '100%'
      });

      observer.observe(containerElement);

      return () => {
        observer.disconnect();
      };
    }
  });
</script>

<div bind:this={containerElement} class="aspect-square preset-filled-surface-200-800 flex justify-center items-center relative">
  {#if observation.photos.length > 0}
    {#if observation.sounds.length > 0}
      <div class="aspect-square preset-filled-surface-200-800 top-0 right-0 p-2 absolute rounded-bl-md {smallIconClass}">
        <AudioLines size={smallIconSize} aria-label="Sound recording" />
      </div>
    {/if}
    <img
      alt={observation.species_guess}
      src={observation.photos[0].photoUrl("square")}
      class="w-full h-full object-cover absolute inset-0"
    />
    {#if imageLoaded}
      <img
        alt={observation.species_guess}
        src={mediumSrc}
        class="w-full h-full object-cover absolute inset-0"
        transition:fade={{ duration: 200 }}
      />
    {/if}
  {:else if observation.sounds.length > 0}
    <AudioLines size={46} aria-label="Sound recording" />
  {:else}
    <ImageOff size={46} aria-label="No photo" />
  {/if}
</div>
