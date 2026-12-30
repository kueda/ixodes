<script lang="ts" module>
  import { createRateLimiter, runQueue } from '$lib/utils/runQueue';

  // iNat asks API clients to stay at or below 60 requests per minute, and throttles them above 100.
  // This is shared so that leaving the page and coming back doesn't start the count over.
  const limiter = createRateLimiter(60, 60_000);
</script>

<script lang="ts">
  import inatjs from 'inaturalistjs';
  import { SegmentedControl, Switch } from '@skeletonlabs/skeleton-svelte';
  import ScientificName from '$lib/components/ScientificName.svelte';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import {
    addIdentification,
    fetchUnreadUpdates,
    InatError,
    markObservationViewed,
    setIdentificationCurrent
  } from '$lib/inat';
  import type { Observation, Taxon } from '$lib/types/inaturalist';
  import {
    clusterByTaxonPair,
    groupByObservation,
    groupByUser,
    identifierKey,
    prioritize,
    resolveNotifications,
    taxonLabel,
    type NotificationGroup,
    type NotificationItem,
    type Outcome
  } from '$lib/utils/notifications';
  import { refreshUnreadCounts, unreadCounts } from '$lib/unreadCounts.svelte';
  import { speciesOf } from '$lib/utils/taxonomy';
  import AttentionRow from './AttentionRow.svelte';
  import NotificationRow from './NotificationRow.svelte';

  // The most observations iNat will return at once
  const MAX_OBSERVATIONS = 200;
  // iNat can take a second or more to mark an observation as viewed, so do several at once
  const MARK_CONCURRENCY = 5;
  // Nobody is waiting for these, so go slowly and leave room for marking things as read
  const ID_COUNT_DELAY_MS = 1000;

  let { data } = $props();

  let items = $state.raw<NotificationItem[]>([]);
  let loading = $state(false);
  let loaded = $state(false);
  let loadError = $state('');
  let atLimit = $state(false);
  let loginExpired = $state(false);
  let progress = $state<{ done: number; total: number; waiting: boolean } | null>(null);
  let failedCount = $state(0);
  let confirmingRest = $state(false);
  // These are all keyed by observation ID
  let outcomes = $state<Record<number, Outcome>>({});
  let actionErrors = $state<Record<number, string>>({});
  let pending = $state<Record<number, boolean>>({});
  let controller: AbortController | undefined;
  // How many times people have identified a species for others, by identifierKey
  let idCounts = $state<Record<string, number>>({});
  let idCountsController: AbortController | undefined;

  let loggedIn = $derived(data.userId !== undefined && !loginExpired);
  let view = $derived<'observation' | 'user'>(
    page.url.searchParams.get('by') === 'observation' ? 'observation' : 'user'
  );
  let onlyMine = $derived(page.url.searchParams.get('mine') === 'true');
  let prioritized = $derived(prioritize(items));
  let clusters = $derived(clusterByTaxonPair(prioritized.attention));
  let attentionCount = $derived(
    prioritized.attention.filter(g => !outcomes[g.observationIds[0]]?.done).length
  );
  // Things that need a look are important no matter whose observations they're about
  let rest = $derived(onlyMine ? prioritized.rest.filter(i => i.mine) : prioritized.rest);
  let restGroups = $derived(view === 'user' ? groupByUser(rest) : groupByObservation(rest));
  let restObservationIds = $derived([...new Set(rest.map(i => i.observationId))]);
  let busy = $derived(loading || progress !== null);
  let isEmpty = $derived(loaded && !busy && items.length === 0);

  onMount(() => {
    if (loggedIn) load();
    return () => {
      controller?.abort();
      idCountsController?.abort();
    };
  });

  async function fetchObservations(ids: number[]): Promise<Observation[]> {
    const observations: Observation[] = [];
    for (let i = 0; i < ids.length; i += MAX_OBSERVATIONS) {
      const response = await inatjs.observations.fetch(
        ids.slice(i, i + MAX_OBSERVATIONS),
        // The API rejects requests for more IDs than per_page, which defaults to 30
        { per_page: MAX_OBSERVATIONS }
      );
      observations.push(...response.results);
    }
    return observations;
  }

  /** Link to this page with a different grouping or filter, keeping the other one */
  function viewUrl(changes: { by?: 'observation' | 'user'; mine?: boolean }) {
    const { by, mine } = { by: view, mine: onlyMine, ...changes };
    const params = new URLSearchParams({
      ...(by === 'observation' && { by }),
      ...(mine && { mine: 'true' })
    });
    return params.size > 0 ? `/notifications?${params}` : '/notifications';
  }

  function isSignedOut(e: unknown) {
    return e instanceof InatError && e.status === 401;
  }

  async function load() {
    if (data.userId === undefined) return;
    loading = true;
    loadError = '';
    try {
      const unread = await fetchUnreadUpdates();
      const ids = [...new Set(unread.updates.map(u => Number(u.resource_id)))];
      const observations = await fetchObservations(ids);
      items = resolveNotifications(unread.updates, observations, data.userId);
      atLimit = unread.atLimit;
      outcomes = {};
      actionErrors = {};
      loaded = true;
      loadIdCounts();
    } catch (e) {
      if (isSignedOut(e)) {
        loginExpired = true;
        return;
      }
      console.error('Error loading notifications:', e);
      loadError = (e as Error).message || 'Something went wrong';
    } finally {
      loading = false;
    }
  }

  function refresh() {
    load();
    refreshUnreadCounts();
  }

  /** Find out how familiar the people who disagree with me are with what they suggested */
  async function loadIdCounts() {
    idCountsController?.abort();
    idCountsController = new AbortController();
    const lookups = new Map(clusters.flatMap(c => c.groups).flatMap(g => g.items).flatMap(
      ({ myIdentification, taxon, user }) => {
        if (!myIdentification || !taxon || !user) return [];
        const key = identifierKey(user, taxon);
        return key in idCounts ? [] : [[key, { user, taxon: speciesOf(taxon) }] as const];
      }
    ));
    await runQueue([...lookups], async ([key, { user, taxon }]) => {
      const response = await inatjs.identifications.identifiers({
        user_id: user.id, taxon_id: taxon.id, own_observation: false
      });
      // There are no results if they've never identified this for someone else
      idCounts[key] = response.results[0]?.count ?? 0;
    }, { delayMs: ID_COUNT_DELAY_MS, limiter, signal: idCountsController.signal });
  }

  async function markViewed(observationId: number) {
    try {
      await markObservationViewed(observationId);
    } catch (e) {
      if (isSignedOut(e)) {
        loginExpired = true;
        controller?.abort();
      }
      throw e;
    }
  }

  function setMyIdentificationCurrent(group: NotificationGroup, current: boolean) {
    const id = group.items.find(i => i.myIdentification)?.myIdentification?.id;
    if (id === undefined) throw new Error("Couldn't find your ID");
    return setIdentificationCurrent(id, current);
  }

  /** Do something to an observation, ignoring repeated clicks until it's done */
  async function act(observationId: number, action: () => Promise<void>) {
    if (pending[observationId]) return;
    pending[observationId] = true;
    actionErrors[observationId] = '';
    try {
      await action();
    } catch (e) {
      if (isSignedOut(e)) loginExpired = true;
      actionErrors[observationId] = `That didn't work: ${(e as Error).message}`;
    } finally {
      pending[observationId] = false;
    }
  }

  async function changeIdentification(
    group: NotificationGroup,
    message: string,
    change: () => Promise<void>
  ) {
    const observationId = group.observationIds[0];
    await act(observationId, async () => {
      await change();
      // Messages and mentions might still need a response, so leave those unread
      if (group.items.some(i => i.reason && i.reason !== 'disagreement')) {
        outcomes[observationId] = { message, done: false };
        return;
      }
      try {
        await markViewed(observationId);
        refreshUnreadCounts();
        outcomes[observationId] = { message: `${message} Marked as read.`, done: true };
      } catch {
        outcomes[observationId] = { message: `${message} Couldn't mark it as read.`, done: false };
      }
    });
  }

  function withdraw(group: NotificationGroup) {
    return changeIdentification(group, 'You withdrew your ID.', () => (
      setMyIdentificationCurrent(group, false)
    ));
  }

  function identify(group: NotificationGroup, taxon: Taxon, disagreement?: boolean) {
    return changeIdentification(group, `You changed your ID to ${taxonLabel(taxon)}.`, () => (
      addIdentification({
        observationId: group.observationIds[0], taxonId: taxon.id, disagreement
      })
    ));
  }

  // iNat withdraws whatever else I've added when it restores an ID
  function undo(group: NotificationGroup) {
    const observationId = group.observationIds[0];
    return act(observationId, async () => {
      await setMyIdentificationCurrent(group, true);
      delete outcomes[observationId];
    });
  }

  async function markRead(observationIds: number[]) {
    if (progress) return;
    controller = new AbortController();
    // Looking these up would use some of the requests iNat allows us
    idCountsController?.abort();
    failedCount = 0;
    progress = { done: 0, total: observationIds.length, waiting: false };
    const { failed, stopped } = await runQueue(observationIds, id => {
      if (progress) progress.waiting = false;
      return markViewed(id);
    }, {
      concurrency: MARK_CONCURRENCY,
      limiter,
      signal: controller.signal,
      onWait: () => { if (progress) progress.waiting = true; },
      onSuccess: id => {
        items = items.filter(i => i.observationId !== id);
        if (progress) progress.done += 1;
      }
    });
    await refreshUnreadCounts();
    progress = null;
    failedCount = failed.length;
    // There may be more unread notifications than we could load the first time
    if (atLimit && !stopped && !loginExpired) {
      await load();
    } else {
      loadIdCounts();
    }
  }
</script>

<svelte:head>
  <title>Notifications | Ixodes</title>
</svelte:head>

<main class="mx-auto max-w-3xl space-y-4 p-4">
  <!-- The site header shows which page this is -->
  <h1 class="sr-only">Notifications</h1>

  {#if !loggedIn}
    {#if loginExpired}
      <p class="card preset-tonal-warning p-3" role="alert">Your sign-in has expired.</p>
    {/if}
    <p>Sign in with iNaturalist to see unread activity on observations you follow.</p>
    <a class="btn preset-filled" href="/auth/login">
      Sign in with iNaturalist
    </a>
  {:else}
    {#if atLimit}
      <p class="card preset-tonal p-3 text-sm">
        You have more unread notifications than iNaturalist will return at once. More will load as
        you mark these as read. Marking an observation as read also clears any older
        notifications on it that aren't shown here.
      </p>
    {/if}

    {#if progress}
      <div
        class="card preset-filled-surface-100-900 sticky top-2 z-10 flex items-center gap-3 p-3
          shadow-lg"
        role="status"
      >
        <span class="shrink-0">
          Marked {progress.done} of {progress.total} observations
          {#if progress.waiting}
            <span class="block text-sm opacity-70">Waiting for iNaturalist's rate limit</span>
          {/if}
        </span>
        <progress class="progress grow" value={progress.done} max={progress.total}></progress>
        <button
          type="button"
          class="btn btn-sm preset-outlined"
          onclick={() => controller?.abort()}
        >
          Stop
        </button>
      </div>
    {/if}

    {#if failedCount > 0}
      <p class="card preset-tonal-error p-3" role="alert">
        {failedCount} {failedCount === 1 ? 'observation' : 'observations'} couldn't be marked as
        read. Their notifications are still unread, so you can try again.
      </p>
    {/if}

    {#if loadError}
      <p class="card preset-tonal-error p-3" role="alert">
        Couldn't load notifications: {loadError}
      </p>
    {/if}

    <div class="flex items-center gap-4">
      {#if prioritized.attention.length > 0}
        <h2 class="h3" id="attention-heading">
          Needs a look ({attentionCount})
        </h2>
      {:else if prioritized.rest.length > 0}
        <p>Nothing here looks like it needs a response.</p>
      {:else if loading}
        <p role="status">Loading notifications…</p>
      {:else if isEmpty}
        <p>No unread notifications.</p>
      {/if}
      <button
        type="button"
        class="btn btn-sm preset-tonal ml-auto shrink-0"
        disabled={busy}
        onclick={refresh}
      >
        Refresh
      </button>
    </div>

    {#if isEmpty && unreadCounts.notifications}
      <p>
        iNaturalist has {unreadCounts.notifications.toLocaleString('en')} more that this page can't
        show, because they aren't about observations.
        <a class="anchor" href="https://www.inaturalist.org/home">See them on iNaturalist</a>
      </p>
    {/if}

    {#if prioritized.attention.length > 0}
      <section class="space-y-2" class:opacity-50={loading} aria-labelledby="attention-heading">
        <ul class="space-y-2">
          {#each clusters as { key, pair, groups } (key)}
            {@const remaining = groups.filter(g => !outcomes[g.observationIds[0]]?.done)}
            <li class="space-y-2">
              {#if pair && groups.length > 1}
                <h3 class="pt-2 font-bold">
                  <ScientificName taxon={pair.mine} /> or <ScientificName taxon={pair.theirs} />?
                  <span class="font-normal opacity-70">
                    {remaining.length} {remaining.length === 1 ? 'observation' : 'observations'}
                  </span>
                </h3>
              {/if}
              <ul class="space-y-2">
                {#each groups as group (group.key)}
                  {@const id = group.observationIds[0]}
                  <AttentionRow
                    {group}
                    disabled={busy || pending[id]}
                    outcome={outcomes[id]}
                    error={actionErrors[id]}
                    {idCounts}
                    comparisonOpen={group === remaining[0]}
                    onMarkRead={markRead}
                    onWithdraw={() => withdraw(group)}
                    onIdentify={(taxon, disagreement) => identify(group, taxon, disagreement)}
                    onUndo={() => undo(group)}
                  />
                {/each}
              </ul>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if prioritized.rest.length > 0}
      <section class="space-y-2" class:opacity-50={loading} aria-labelledby="rest-heading">
        <h2 class="h3" id="rest-heading">Everything else</h2>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <SegmentedControl
            value={view}
            onValueChange={e => goto(viewUrl({ by: e.value === 'observation' ? e.value : 'user' }), {
              noScroll: true, keepFocus: true
            })}
          >
            <SegmentedControl.Label class="sr-only">Group notifications</SegmentedControl.Label>
            <SegmentedControl.Control class="gap-1 p-1">
              <SegmentedControl.Indicator />
              {#each [['user', 'By user'], ['observation', 'By observation']] as [value, label] (value)}
                <SegmentedControl.Item {value} class="btn-sm">
                  <SegmentedControl.ItemText>{label}</SegmentedControl.ItemText>
                  <SegmentedControl.ItemHiddenInput />
                </SegmentedControl.Item>
              {/each}
            </SegmentedControl.Control>
          </SegmentedControl>
          <Switch
            class="mr-auto sm:ml-2"
            checked={onlyMine}
            onCheckedChange={e => goto(viewUrl({ mine: e.checked }), {
              noScroll: true, keepFocus: true
            })}
          >
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label class="text-sm font-normal">Only your observations</Switch.Label>
            <Switch.HiddenInput />
          </Switch>
          {#if rest.length === 0}
            <!-- There's nothing to mark as read -->
          {:else if confirmingRest}
            <div class="flex items-center gap-2" role="alert">
              <button
                type="button"
                class="btn btn-sm preset-filled"
                disabled={busy}
                onclick={() => {
                  confirmingRest = false;
                  markRead(restObservationIds);
                }}
              >
                Mark {restObservationIds.length}
                {restObservationIds.length === 1 ? 'observation' : 'observations'} as read
              </button>
              <button type="button" class="btn btn-sm" onclick={() => (confirmingRest = false)}>
                Cancel
              </button>
            </div>
          {:else}
            <button
              type="button"
              class="btn btn-sm preset-tonal"
              disabled={busy}
              onclick={() => (confirmingRest = true)}
            >
              {onlyMine ? 'Mark these read' : 'Mark everything else read'}
            </button>
          {/if}
        </div>
        {#if rest.length === 0}
          <p>Nothing else is about your observations.</p>
        {/if}
        <ul class="space-y-2">
          {#each restGroups as group (group.key)}
            <NotificationRow
              {group}
              {view}
              allItems={rest}
              disabled={busy}
              onMarkRead={markRead}
            />
          {/each}
        </ul>
      </section>
    {/if}
  {/if}
</main>
