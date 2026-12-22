<script lang="ts">
  import CheckCheck from '@lucide/svelte/icons/check-check';
  import InlineTaxonName from '$lib/components/InlineTaxonName.svelte';
  import ObservationMediaThumbnail from '$lib/components/ObservationMediaThumbnail.svelte';
  import type { Taxon } from '$lib/types/inaturalist';
  import { formatRelativeDate } from '$lib/utils/formatRelativeDate';
  import {
    summarizeCounts,
    taxonLabel,
    type NotificationGroup,
    type NotificationItem,
    type Outcome,
    type Reason
  } from '$lib/utils/notifications';
  import DisagreementPanel from './DisagreementPanel.svelte';

  let {
    group,
    disabled = false,
    outcome,
    error = '',
    idCounts,
    comparisonOpen = true,
    onMarkRead,
    onWithdraw,
    onIdentify,
    onUndo
  }: {
    group: NotificationGroup;
    disabled?: boolean;
    outcome?: Outcome;
    error?: string;
    idCounts: Record<string, number>;
    comparisonOpen?: boolean;
    onMarkRead: (observationIds: number[]) => void;
    onWithdraw: () => void;
    onIdentify: (taxon: Taxon, disagreement?: boolean) => void;
    onUndo: () => void;
  } = $props();

  const REASON_LABELS: Record<Reason, string> = {
    message: 'Message',
    mention: 'Mentioned you',
    disagreement: 'Disagrees with you',
    unclear: "Couldn't load details"
  };
  const REASON_CLASSES: Record<Reason, string> = {
    message: 'preset-filled-primary-500',
    mention: 'preset-filled-tertiary-500',
    disagreement: 'bg-warning-200 text-warning-950',
    unclear: 'preset-tonal'
  };

  let observation = $derived(group.items[0].observation);
  let label = $derived(
    taxonLabel(observation?.taxon) || `observation ${group.observationIds[0]}`
  );
  let url = $derived(`https://www.inaturalist.org/observations/${group.observationIds[0]}`);
  let important = $derived(group.items.filter(i => i.reason));
  let myIdentification = $derived(important.find(i => i.myIdentification)?.myIdentification);
  let disagreements = $derived(important.filter(i => i.myIdentification && i.taxon));
  // The comparison covers plain disagreements, so only list the ones where someone wrote something
  let listed = $derived(important.filter(i => i.reason !== 'disagreement' || i.body));
  let unlisted = $derived(important.filter(i => !listed.includes(i)));
  let others = $derived(group.items.filter(i => !i.reason));
</script>

{#snippet description(item: NotificationItem)}
  {#if item.kind === 'identification'}
    {#if item.taxon}
      identified as <InlineTaxonName taxon={item.taxon} />
    {:else}
      added an identification
    {/if}
  {:else if item.kind === 'comment'}
    commented
  {:else}
    mentioned you
  {/if}
{/snippet}

{#snippet outcomeMessage(message: string)}
  <p class="flex flex-wrap items-center gap-2 text-sm" role="status">
    {message}
    <button type="button" class="btn btn-sm preset-tonal" {disabled} onclick={onUndo}>
      Undo
    </button>
  </p>
{/snippet}

{#if outcome?.done}
  <li
    class="attention-done card preset-tonal flex flex-wrap items-center justify-between gap-2 p-3"
  >
    <a class="font-bold hover:underline" href={url}>{label}</a>
    {@render outcomeMessage(outcome.message)}
    {#if error}<p class="w-full text-error-700-300" role="alert">{error}</p>{/if}
  </li>
{:else}
  <li class="attention-group card preset-outlined-surface-200-800 flex items-start gap-3 p-3">
    <a class="w-12 shrink-0 overflow-hidden rounded-md sm:w-20" href={url} aria-label="View {label}">
      {#if observation}
        <ObservationMediaThumbnail {observation} />
      {:else}
        <div class="aspect-square w-full preset-filled-surface-200-800"></div>
      {/if}
    </a>

    <div class="min-w-0 grow space-y-3">
      <div class="flex flex-wrap items-center gap-2">
        <a class="font-bold hover:underline" href={url}>{label}</a>
        {#if unlisted.length > 0}
          <span class="badge text-xs {REASON_CLASSES.disagreement}">{REASON_LABELS.disagreement}</span>
          {#if unlisted.some(i => i.replied)}
            <span class="badge text-xs preset-tonal-success">You replied</span>
          {/if}
        {/if}
      </div>
      <ul class="space-y-3 empty:hidden">
        {#each listed as item (item.id)}
          <li class="space-y-1">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              {#if item.reason}
                <span class="badge text-xs {REASON_CLASSES[item.reason]}">{REASON_LABELS[item.reason]}</span>
              {/if}
              <span>
                <strong>{item.user?.login ?? 'Unknown user'}</strong>
                {@render description(item)}
              </span>
              <time class="opacity-70" datetime={item.createdAt} title={item.createdAt}>
                {formatRelativeDate(item.createdAt)}
              </time>
              {#if item.replied}
                <span class="badge text-xs preset-tonal-success">You replied</span>
              {/if}
            </div>
            {#if item.body}
              <p class="border-l-2 border-surface-300-700 pl-2 break-words whitespace-pre-line">
                {item.body}
              </p>
            {/if}
          </li>
        {/each}
      </ul>
      {#if outcome}
        {@render outcomeMessage(outcome.message)}
      {:else if observation && myIdentification && disagreements.length > 0}
        <DisagreementPanel
          {observation}
          {myIdentification}
          {disagreements}
          {idCounts}
          open={comparisonOpen}
          {disabled}
          {onWithdraw}
          {onIdentify}
        />
      {/if}
      {#if error}<p class="text-error-700-300" role="alert">{error}</p>{/if}
      {#if others.length > 0}
        <p class="text-sm opacity-70">Also {summarizeCounts(others)}</p>
      {/if}
    </div>

    <button
      type="button"
      class="btn btn-sm preset-tonal shrink-0"
      aria-label="Mark {label} as read"
      {disabled}
      onclick={() => onMarkRead(group.observationIds)}
    >
      <CheckCheck />
      <span class="hidden sm:inline">Mark read</span>
    </button>
  </li>
{/if}
