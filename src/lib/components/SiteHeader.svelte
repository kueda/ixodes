<script lang="ts">
  import LogOut from '@lucide/svelte/icons/log-out';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { signOut } from '$lib/auth';
  import AboutDialog from '$lib/components/AboutDialog.svelte';
  import Tick from '$lib/components/Tick.svelte';
  import { notificationCount, refreshNotificationCount } from '$lib/notificationCount.svelte';

  let { signedIn }: { signedIn: boolean } = $props();

  const REFRESH_MS = 5 * 60_000;

  let count = $derived(signedIn ? notificationCount.value ?? 0 : 0);

  async function handleSignOut() {
    signOut();
    notificationCount.value = undefined;
    await goto('/observations', { invalidateAll: true });
  }

  $effect(() => {
    if (!signedIn) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') refreshNotificationCount();
    };
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  });
</script>

{#snippet navLink(href: string, label: string, unread = 0)}
  <a
    {href}
    class="flex h-full items-center gap-1.5 border-y-3 border-transparent
      hover:border-b-surface-300-700 aria-[current=page]:border-b-tick
      aria-[current=page]:font-semibold"
    aria-current={page.url.pathname.startsWith(href) ? 'page' : undefined}
  >
    {label}
    {#if unread > 0}
      <span class="rounded-full bg-tick px-1.5 text-xs leading-5 font-semibold text-white tabular-nums">
        {unread.toLocaleString('en')}<span class="sr-only"> unread</span>
      </span>
    {/if}
  </a>
{/snippet}

<header
  class="flex h-(--header-height) items-center gap-3 border-b border-surface-200-800 px-4 text-sm
    sm:gap-6 sm:text-base"
>
  <a href="/observations" class="flex items-center gap-1.5" aria-label="Ixodes">
    <Tick {count} />
    <!-- Italic because it's a genus -->
    <i class="hidden text-xl font-semibold sm:inline">Ixodes</i>
  </a>
  <nav class="flex h-full gap-3 sm:gap-5" aria-label="Main">
    {@render navLink('/observations', 'Observations')}
    {@render navLink('/notifications', 'Notifications', count)}
  </nav>
  <div class="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
    <AboutDialog />
    {#if signedIn}
      <button
        class="btn btn-sm px-1 hover:preset-tonal sm:px-2"
        aria-label="Sign out"
        title="Sign out"
        onclick={handleSignOut}
      >
        <LogOut class="sm:hidden" />
        <span class="hidden sm:inline">Sign out</span>
      </button>
    {:else}
      <a class="btn btn-sm preset-filled" href="/auth/login">Sign in</a>
    {/if}
  </div>
</header>
