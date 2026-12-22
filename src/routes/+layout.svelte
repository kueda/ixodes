<script>
  import '../app.css';
  // The file exists, this is just some TS nonsense
  // @ts-ignore
  import favicon from '$lib/assets/favicon.svg';

  let { children } = $props();
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
</svelte:head>

<nav>
  <a href="/">Home</a>
  <a href="/observations">Observations</a>
  <a href="/notifications">Notifications</a>
</nav>

{@render children?.()}
