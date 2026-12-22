<script lang="ts">
  let { count = 0 }: { count?: number } = $props();

  const FULL_AT = 200;
  const MAX_SCALE = 1.7;

  // Logarithmic, so that the first few make a visible difference
  let fullness = $derived(Math.min(1, Math.log1p(count) / Math.log1p(FULL_AT)));
  let scale = $derived(1 + fullness * (MAX_SCALE - 1));
</script>

{#snippet legs()}
  <path d="M18 11 22 7.5 23.5 2.5M19 13 25 10.5 29 7M19 15.5 25.5 17 29 21.5M18.5 18 23.5 22 25 28" />
{/snippet}

<!-- A female Ixodes from above. She fills up as notifications do. -->
<svg viewBox="0 0 32 32" class="size-8 shrink-0" fill="none" aria-hidden="true">
  <g stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    {@render legs()}
    <g transform="matrix(-1 0 0 1 32 0)">{@render legs()}</g>
    <path d="M15 9.5V6M17 9.5V6" />
  </g>
  <ellipse class="abdomen" cx="16" cy="15" rx="4.6" ry="6" style:transform="scale({scale})" />
  <ellipse cx="16" cy="12.4" rx="2.9" ry="3.4" fill="currentColor" />
</svg>

<style>
  .abdomen {
    fill: var(--color-tick);
    /* Her front end stays put */
    transform-origin: 16px 9px;
    transition: transform 600ms ease-out;
  }

  @media (prefers-reduced-motion: reduce) {
    .abdomen { transition: none; }
  }
</style>
