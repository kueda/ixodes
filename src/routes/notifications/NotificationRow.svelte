<script lang="ts">
  import CheckCheck from '@lucide/svelte/icons/check-check';
  import MessageSquare from '@lucide/svelte/icons/message-square';
  import InlineTaxonName from '$lib/components/InlineTaxonName.svelte';
  import ObservationMediaThumbnail from '$lib/components/ObservationMediaThumbnail.svelte';
  import TaxonName from '$lib/components/TaxonName.svelte';
  import type { User } from '$lib/types/inaturalist';
  import { formatRelativeDate } from '$lib/utils/formatRelativeDate';
  import {
    countOtherNotifications,
    observationIdsToMark,
    summarizeCounts,
    taxonLabel,
    type NotificationGroup,
    type NotificationItem
  } from '$lib/utils/notifications';

  let {
    group,
    view,
    allItems,
    disabled = false,
    onMarkRead
  }: {
    group: NotificationGroup;
    view: 'observation' | 'user';
    allItems: NotificationItem[];
    disabled?: boolean;
    onMarkRead: (observationIds: number[]) => void;
  } = $props();

  const MAX_NAMES = 3;

  let confirming = $state(false);
  let user = $derived(group.users[0] as User | undefined);
  let observation = $derived(group.items[0].observation);
  let otherCount = $derived(countOtherNotifications(group, allItems));
  let unsharedIds = $derived(observationIdsToMark(group, allItems, true));
  let actorNames = $derived.by(() => {
    if (group.users.length === 0) return 'unknown user';
    const names = group.users.slice(0, MAX_NAMES).map(u => u.login);
    const hidden = group.users.length - names.length;
    if (hidden > 0) names.push(`${hidden} more`);
    return new Intl.ListFormat('en').format(names);
  });
  let label = $derived(
    view === 'user'
      ? user?.login ?? 'unknown user'
      : taxonLabel(observation?.taxon) || `observation ${group.observationIds[0]}`
  );

  let url = $derived(`https://www.inaturalist.org/observations/${group.observationIds[0]}`);

  // One person can add a lot at once, so start with anything they wrote. An observation's
  // notifications stay in order, since they can be a conversation.
  let entries = $derived(
    view === 'user'
      ? [...group.items.filter(hasText), ...group.items.filter(item => !hasText(item))]
      : group.items
  );

  function hasText(item: NotificationItem) {
    return item.kind === 'comment' || !!item.body;
  }

  function handleMarkRead() {
    if (otherCount > 0) {
      confirming = true;
    } else {
      onMarkRead(group.observationIds);
    }
  }

  function confirm(observationIds: number[]) {
    confirming = false;
    onMarkRead(observationIds);
  }

  function plural(count: number, noun: string) {
    return `${count} ${noun}${count === 1 ? '' : 's'}`;
  }
</script>

{#snippet itemDescription(item: NotificationItem)}
  {#if view === 'observation'}
    <strong>{item.user?.login ?? 'Unknown user'}</strong>
  {/if}
  {#if item.kind === 'identification'}
    identified
    {#if item.taxon}as <InlineTaxonName taxon={item.taxon} />{/if}
  {:else if item.kind === 'comment'}
    commented
  {:else if item.kind === 'fave'}
    faved
  {:else}
    updated
  {/if}
  <!-- No need to say what the observation is if that's what they identified it as -->
  {#if view === 'user' && !(item.taxon && item.taxon.id === item.observation?.taxon?.id)}
    {#if item.kind !== 'fave'}on{/if}
    {taxonLabel(item.observation?.taxon) || `observation ${item.observationId}`}
  {/if}
{/snippet}

<li class="notification-group card preset-outlined-surface-200-800 p-3">
  <div class="flex items-start gap-3">
    {#if view === 'user'}
      <div class="w-14 shrink-0 overflow-hidden rounded-md">
        {#if user?.icon || user?.icon_url}
          <img
            class="aspect-square w-full object-cover"
            src={(user.icon || user.icon_url)?.replace('thumb', 'medium')}
            alt=""
          />
        {:else}
          <div
            class="aspect-square w-full preset-filled-surface-500 text-center text-2xl leading-14"
            aria-hidden="true"
          >
            {user?.login[0] ?? '?'}
          </div>
        {/if}
      </div>
    {:else}
      <a class="w-14 shrink-0 overflow-hidden rounded-md" href={url} aria-label="View {label}">
        {#if observation}
          <ObservationMediaThumbnail {observation} />
        {:else}
          <div class="aspect-square w-full preset-filled-surface-200-800"></div>
        {/if}
      </a>
    {/if}

    <details class="group min-w-0 grow">
      <!-- Text can wrap underneath the browser's own triangle, so this has one in its own column -->
      <summary
        class="flex cursor-pointer list-none items-start gap-2 [&::-webkit-details-marker]:hidden"
      >
        <svg
          viewBox="0 0 10 10"
          class="mt-[calc(0.5lh-5px)] size-2.5 shrink-0 group-open:rotate-90"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M1 0.5 9.5 5 1 9.5Z" />
        </svg>
        <div class="min-w-0">
          {#if view === 'user'}
            <strong>{user?.login ?? 'Unknown user'}</strong>
            added {summarizeCounts(group.items)}
          {:else}
            <!-- Only as wide as the name, so tapping anywhere else still opens the details -->
            <a class="block w-fit max-w-full hover:underline" href={url}>
              {#if observation}
                <TaxonName taxon={observation.taxon} numLines={2} firstClass="font-bold" />
              {:else}
                <strong>Observation {group.observationIds[0]}</strong>
              {/if}
            </a>
            <div class="text-sm">{summarizeCounts(group.items)} from {actorNames}</div>
          {/if}
        </div>
      </summary>
      <ul class="mt-3 space-y-2 text-sm">
        {#each entries as item (item.id)}
          <li>
            <div class="flex items-center gap-2">
              <!-- Only for what people wrote, so it's easy to spot in a long list -->
              <span class="w-4 shrink-0 text-primary-500">
                {#if hasText(item)}<MessageSquare size={16} />{/if}
              </span>
              <a
                class="min-w-0 truncate hover:underline"
                href="https://www.inaturalist.org/observations/{item.observationId}"
              >
                {@render itemDescription(item)}
              </a>
              <time
                class="ml-auto shrink-0 opacity-70"
                datetime={item.createdAt}
                title={item.createdAt}
              >
                {formatRelativeDate(item.createdAt)}
              </time>
            </div>
            {#if item.body}
              <p class="ml-6 line-clamp-3 border-l-2 border-surface-300-700 pl-2">{item.body}</p>
            {/if}
          </li>
        {/each}
      </ul>
    </details>

    <time
      class="shrink-0 text-sm leading-8 opacity-70"
      datetime={group.items[0].createdAt}
      title={group.items[0].createdAt}
    >
      {formatRelativeDate(group.items[0].createdAt)}
    </time>
    <button
      type="button"
      class="btn btn-sm preset-tonal shrink-0"
      aria-label="Mark {label} as read"
      disabled={disabled || confirming}
      onclick={handleMarkRead}
    >
      <CheckCheck />
      <span class="hidden sm:inline">Mark read</span>
    </button>
  </div>

  {#if confirming}
    <div class="mt-3 space-y-2 rounded-md preset-tonal-warning p-3" role="alert">
      <p>
        iNaturalist can only mark whole observations as read. This would also clear
        {plural(otherCount, 'notification')} from other people.
      </p>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="btn btn-sm preset-filled"
          {disabled}
          onclick={() => confirm(group.observationIds)}
        >
          Mark all ({plural(group.observationIds.length, 'observation')})
        </button>
        {#if unsharedIds.length > 0}
          <button
            type="button"
            class="btn btn-sm preset-outlined"
            {disabled}
            onclick={() => confirm(unsharedIds)}
          >
            Skip shared observations (mark {unsharedIds.length})
          </button>
        {/if}
        <button type="button" class="btn btn-sm" onclick={() => (confirming = false)}>
          Cancel
        </button>
      </div>
    </div>
  {/if}
</li>
