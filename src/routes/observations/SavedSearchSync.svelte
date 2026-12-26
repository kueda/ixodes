<script lang="ts">
  import Info from '@lucide/svelte/icons/info';
  import { onMount } from 'svelte';
  import { startLogin } from '$lib/atproto/session';
  import { savedSearches, syncSavedSearches, unlinkAccount } from '$lib/savedSearches.svelte.js';

  let choosing = $state(false);
  let account = $state('');
  let connecting = $state(false);
  let disconnecting = $state(false);
  let connectError = $state('');
  let error = $derived(connectError || savedSearches.syncError);

  onMount(syncSavedSearches);

  function handleVisibilityChange() {
    if (document.visibilityState === 'visible') syncSavedSearches();
  }

  async function connect(to: string) {
    connecting = true;
    connectError = '';
    try {
      await startLogin(to);
    } catch (e) {
      console.error('Error connecting to atproto:', e);
      connectError = (e as Error).message;
    }
    // Even when it worked, since people can come back to this page without connecting
    connecting = false;
  }

  async function disconnect() {
    disconnecting = true;
    connectError = '';
    try {
      await unlinkAccount();
    } catch (e) {
      connectError = `Couldn't disconnect: ${(e as Error).message}`;
    }
    disconnecting = false;
  }

  function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    if (account.trim()) connect(account);
  }

  function close() {
    choosing = false;
    connectError = '';
  }
</script>

<svelte:document onvisibilitychange={handleVisibilityChange} />

<div class="grid grid-cols-1 gap-2 text-sm">
  {#if savedSearches.link}
    <div class="flex items-center gap-2">
      <span class="min-w-0 grow truncate" title={savedSearches.link.handle}>
        Synced with {savedSearches.link.handle}
      </span>
      <button
        type="button"
        class="btn btn-sm shrink-0"
        disabled={disconnecting}
        onclick={disconnect}
      >
        {disconnecting ? 'Disconnecting...' : 'Disconnect'}
      </button>
    </div>
  {:else if choosing}
    <form class="grid gap-2" onsubmit={handleSubmit}>
      <label class="label">
        <span class="label-text">Atmosphere handle</span>
        <input
          type="text"
          class="input"
          placeholder="you.bsky.social"
          autocapitalize="none"
          autocomplete="username"
          autocorrect="off"
          spellcheck="false"
          bind:value={account}
          onkeydown={e => { if (e.key === 'Escape') close(); }}
          {@attach input => input.focus()}
        />
      </label>
      <p>
        This is the same as your Bluesky handle, if you have one. Your searches won't be public, but
        whoever hosts your account could read them.
      </p>
      <div class="flex gap-2">
        <button
          type="submit"
          class="btn btn-sm preset-filled"
          disabled={!account.trim() || connecting}
        >
          {connecting ? 'Connecting...' : 'Connect'}
        </button>
        <button type="button" class="btn btn-sm" onclick={close}>Cancel</button>
      </div>
    </form>
  {:else}
    <div class="flex items-center justify-center gap-1">
      <button type="button" class="btn btn-sm" onclick={() => (choosing = true)}>
        Sync with Atmosphere
      </button>
      <a
        class="btn-icon btn-icon-sm shrink-0"
        href="https://atmosphereaccount.com"
        target="_blank"
        rel="noreferrer"
        aria-label="About Atmosphere accounts"
        title="About Atmosphere accounts"
      >
        <Info />
      </a>
    </div>
  {/if}

  {#if error}
    <p class="card preset-tonal-error p-2 wrap-anywhere" role="alert">{error}</p>
  {/if}
  {#if savedSearches.link && savedSearches.needsSignIn}
    <button
      type="button"
      class="btn btn-sm preset-filled"
      disabled={connecting}
      onclick={() => savedSearches.link && connect(savedSearches.link.did)}
    >
      Sign in again
    </button>
  {/if}
</div>
