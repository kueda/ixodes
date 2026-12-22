<script lang="ts">
  import '../app.css';
  import favicon from '$lib/assets/favicon.svg';
  import SiteHeader from '$lib/components/SiteHeader.svelte';

  let { children, data } = $props();
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
</svelte:head>

<SiteHeader signedIn={data.userId !== undefined} />

{@render children?.()}
