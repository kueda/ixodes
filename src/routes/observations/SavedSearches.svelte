<script lang="ts">
  import BookmarkPlus from '@lucide/svelte/icons/bookmark-plus';
  import Save from '@lucide/svelte/icons/save';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import X from '@lucide/svelte/icons/x';
  import { onMount } from 'svelte';
  import {
    SearchChangedError,
    savedSearches,
    loadSavedSearches,
    saveSearch,
    deleteSearch,
    LINK_KEY,
    STORAGE_KEY
  } from '$lib/savedSearches.svelte.js';
  import SavedSearchSync from './SavedSearchSync.svelte';

  let { query, onSelect, onClear }: {
    /** The current filters. Empty when there aren't any. */
    query: string;
    onSelect: (query: string) => void;
    onClear: () => void;
  } = $props();

  let naming = $state(false);
  let name = $state('');
  let saving = $state(false);
  let trimmedName = $derived(name.trim());
  let replacing = $derived(savedSearches.list.some(search => search.name === trimmedName));
  let alreadySaved = $derived(savedSearches.list.some(search => search.query === query));

  onMount(loadSavedSearches);

  function handleStorage(e: StorageEvent) {
    // The key is null when everything was cleared
    if (e.key === null || [STORAGE_KEY, LINK_KEY].includes(e.key)) loadSavedSearches();
  }

  function close() {
    naming = false;
    name = '';
  }

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    if (!trimmedName || !query || saving) return;
    if (await save(trimmedName)) close();
  }

  async function save(searchName: string): Promise<boolean> {
    saving = true;
    try {
      await saveSearch({ name: searchName, query });
      return true;
    } catch (error) {
      if (!(error instanceof SearchChangedError)) {
        alert(`Couldn't save this search: ${(error as Error).message}`);
        return false;
      }
    } finally {
      saving = false;
    }
    return confirm(
      `"${searchName}" has different filters on another device. Replace them with the current ones?`
    ) && save(searchName);
  }

  function handleUpdate(searchName: string) {
    if (confirm(`Replace the filters in "${searchName}" with the current ones?`)) {
      save(searchName);
    }
  }

  async function handleDelete(searchName: string) {
    if (!confirm(`Delete the saved search "${searchName}"?`)) return;
    try {
      await deleteSearch(searchName);
    } catch (error) {
      alert(`Couldn't delete this search: ${(error as Error).message}`);
    }
  }
</script>

<svelte:window onstorage={handleStorage} />

<!-- Without min-w-0, long names make a fieldset wider -->
<fieldset class="fieldset grid min-w-0 grid-cols-1 gap-2 p-2">
  <legend class="legend">Saved searches</legend>
  {#if savedSearches.list.length > 0}
    <ul class="grid grid-cols-1 gap-2">
      {#each savedSearches.list as search (search.name)}
        <li class="flex items-center gap-1">
          <button
            type="button"
            class="btn btn-sm min-w-0 grow justify-start {search.query === query
              ? 'preset-filled'
              : 'preset-tonal'}"
            aria-current={search.query === query ? 'true' : undefined}
            title={search.name}
            onclick={() => onSelect(search.query)}
          >
            <span class="truncate">{search.name}</span>
          </button>
          <button
            type="button"
            class="btn-icon btn-icon-sm shrink-0"
            aria-label="Stop using {search.name}"
            title="Clear filters"
            disabled={search.query !== query}
            onclick={onClear}
          >
            <X />
          </button>
          <button
            type="button"
            class="btn-icon btn-icon-sm shrink-0"
            aria-label="Update {search.name}"
            title="Update with the current filters"
            disabled={!query || search.query === query}
            onclick={() => handleUpdate(search.name)}
          >
            <Save />
          </button>
          <button
            type="button"
            class="btn-icon btn-icon-sm shrink-0"
            aria-label="Delete {search.name}"
            title="Delete"
            onclick={() => handleDelete(search.name)}
          >
            <Trash2 />
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  {#if naming}
    <form class="grid gap-2" onsubmit={handleSubmit}>
      <label class="label">
        <span class="label-text">Name</span>
        <input
          type="text"
          class="input"
          bind:value={name}
          onkeydown={e => { if (e.key === 'Escape') close(); }}
          {@attach input => input.focus()}
        />
      </label>
      <div class="flex gap-2">
        <button
          type="submit"
          class="btn btn-sm preset-filled"
          disabled={!trimmedName || !query || saving}
        >
          {replacing ? 'Replace' : 'Save'}
        </button>
        <button type="button" class="btn btn-sm" onclick={close}>Cancel</button>
      </div>
    </form>
  {:else}
    <button
      type="button"
      class="btn btn-sm preset-tonal"
      disabled={!query || alreadySaved}
      onclick={() => (naming = true)}
    >
      <BookmarkPlus />
      Save this search
    </button>
  {/if}

  <SavedSearchSync />
</fieldset>
