<script lang="ts">
  import LogOut from '@lucide/svelte/icons/log-out';
  import Mail from '@lucide/svelte/icons/mail';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { signOut } from '$lib/auth';
  import AboutDialog from '$lib/components/AboutDialog.svelte';
  import Tick from '$lib/components/Tick.svelte';
  import { clearUnreadCounts, refreshUnreadCounts, unreadCounts } from '$lib/unreadCounts.svelte';

  let { signedIn }: { signedIn: boolean } = $props();

  const REFRESH_MS = 5 * 60_000;

  let count = $derived(signedIn ? unreadCounts.notifications ?? 0 : 0);
  let messageCount = $derived(signedIn ? unreadCounts.messages ?? 0 : 0);

  async function handleSignOut() {
    signOut();
    clearUnreadCounts();
    await goto('/observations', { invalidateAll: true });
  }

  $effect(() => {
    if (!signedIn) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') refreshUnreadCounts();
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

{#snippet badge(unread: number)}
  <span
    class="rounded-full bg-tick px-1 text-xs leading-5 font-semibold text-white tabular-nums sm:px-1.5"
  >
    {unread.toLocaleString('en')}<span class="sr-only"> unread</span>
  </span>
{/snippet}

{#snippet navLink(href: string, label: string, unread = 0)}
  <a
    {href}
    class="flex h-full items-center gap-1 border-y-3 border-transparent sm:gap-1.5
      hover:border-b-surface-300-700 aria-[current=page]:border-b-tick
      aria-[current=page]:font-semibold"
    aria-current={page.url.pathname.startsWith(href) ? 'page' : undefined}
  >
    {label}
    {#if unread > 0}
      {@render badge(unread)}
    {/if}
  </a>
{/snippet}

<header
  class="flex h-(--header-height) items-center gap-2 border-b border-surface-200-800 px-2 text-sm
    sm:gap-6 sm:px-4 sm:text-base"
>
  <a href="/observations" class="flex items-center gap-1.5" aria-label="Ixodes">
    <Tick {count} />
    <!-- Italic because it's a genus -->
    <i class="hidden text-xl font-semibold sm:inline">Ixodes</i>
  </a>
  <nav class="flex h-full gap-2 sm:gap-5" aria-label="Main">
    {@render navLink('/observations', 'Observations')}
    {@render navLink('/notifications', 'Notifications', count)}
  </nav>
  <div class="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
    {#if messageCount > 0}
      <!-- Ixodes can't show messages, so this goes to iNat -->
      <a
        class="btn btn-sm relative gap-1 px-1 hover:preset-tonal sm:px-2"
        href="https://www.inaturalist.org/messages"
        title="Messages on iNaturalist"
      >
        <Mail aria-hidden="true" />
        <span class="sr-only">Messages</span>
        <!-- There's no room beside the icon on a phone -->
        <span class="absolute -top-1.5 -right-1 sm:static">{@render badge(messageCount)}</span>
      </a>
    {/if}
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
