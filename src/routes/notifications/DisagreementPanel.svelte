<script lang="ts">
  import type { Snippet } from 'svelte';
  import InlineTaxonName from '$lib/components/InlineTaxonName.svelte';
  import ScientificName from '$lib/components/ScientificName.svelte';
  import type { Identification, Observation, Taxon } from '$lib/types/inaturalist';
  import { formatRelativeDate } from '$lib/utils/formatRelativeDate';
  import { identifierKey, type NotificationItem } from '$lib/utils/notifications';
  import {
    compareTaxa,
    describeDistance,
    isCoarserThanObservation,
    speciesOf,
    tallyIdentifications
  } from '$lib/utils/taxonomy';

  let {
    observation,
    myIdentification,
    disagreements,
    idCounts,
    open = true,
    disabled = false,
    onWithdraw,
    onIdentify
  }: {
    observation: Observation;
    myIdentification: Identification;
    // Notifications about IDs that conflict with mine
    disagreements: NotificationItem[];
    // How many times people have identified a species for others, by identifierKey
    idCounts: Record<string, number>;
    // Whether to show the comparison
    open?: boolean;
    disabled?: boolean;
    onWithdraw: () => void;
    onIdentify: (taxon: Taxon, disagreement?: boolean) => void;
  } = $props();

  // Set when we need to ask whether a less specific ID is meant as a disagreement
  let questionTaxon = $state<Taxon | null>(null);
  let theirTaxa = $derived([
    ...new Map(disagreements.flatMap(d => d.taxon ? [[d.taxon.id, d.taxon] as const] : [])).values()
  ]);
  let tally = $derived(tallyIdentifications(observation.identifications ?? []));

  function identify(taxon: Taxon) {
    if (isCoarserThanObservation(taxon, observation)) {
      questionTaxon = taxon;
    } else {
      onIdentify(taxon);
    }
  }

  function answer(disagreement: boolean) {
    if (!questionTaxon) return;
    onIdentify(questionTaxon, disagreement);
    questionTaxon = null;
  }
</script>

{#snippet nameAndDate(name: string, date: string | undefined)}
  <span class="whitespace-nowrap" title={date}>
    {name}
    <span class="font-normal opacity-70">{formatRelativeDate(date)}</span>
  </span>
{/snippet}

{#snippet who(identification: Identification)}
  {@render nameAndDate(
    identification.id === myIdentification.id ? 'you' : identification.user.login,
    identification.created_at
  )}
{/snippet}

{#snippet taxonLink(taxon: Taxon, truncate = false)}
  <a
    class="anchor min-w-0"
    href="https://www.inaturalist.org/taxa/{taxon.id}"
    target="_blank"
    rel="noreferrer"
    title={truncate
      ? [taxon.preferred_common_name, taxon.name].filter(Boolean).join(', ')
      : undefined}
  >
    <InlineTaxonName {taxon} {truncate} />
  </a>
{/snippet}

{#snippet addIdButton(taxon: Taxon)}
  <!-- Taxa people disagreed with me about have an Agree button instead -->
  {#if !theirTaxa.some(t => t.id === taxon.id)}
    <button
      type="button"
      class="btn btn-xs preset-filled-secondary-50-950 shrink-0"
      aria-label="Add ID: {taxon.name}"
      {disabled}
      onclick={() => identify(taxon)}
    >
      Add ID
    </button>
  {/if}
{/snippet}

{#snippet mine()}
  {@render who(myIdentification)}
{/snippet}

<!-- The photo and name come first so they line up however many identifiers there are -->
{#snippet lineageColumn(identifiers: Snippet, taxon: Taxon, taxa: Taxon[])}
  <div class="min-w-0 space-y-2 break-words">
    {#if taxon.default_photo}
      <img
        class="h-32 w-full rounded-md object-cover"
        src={taxon.default_photo.medium_url}
        alt="Example of {taxon.name}"
        loading="lazy"
      />
    {:else}
      <div class="h-32 w-full rounded-md preset-filled-surface-200-800"></div>
    {/if}
    <h4 class="font-bold">{@render taxonLink(taxon)}</h4>
    <div class="space-y-1">{@render identifiers()}</div>
    <!-- Ancestors we don't have in common, closest first -->
    <ul class="space-y-1">
      {#each taxa.filter(t => t.id !== taxon.id).toReversed() as ancestor (ancestor.id)}
        <li class="flex flex-wrap items-start justify-between gap-x-2 gap-y-1 sm:flex-nowrap">
          {@render taxonLink(ancestor)}
          {@render addIdButton(ancestor)}
        </li>
      {/each}
    </ul>
  </div>
{/snippet}

<div class="disagreement space-y-3 text-sm">
  {#each theirTaxa as theirTaxon (theirTaxon.id)}
    {@const comparison = compareTaxa(myIdentification.taxon, theirTaxon)}
    <details {open}>
      <summary class="cursor-pointer">
        {describeDistance(myIdentification.taxon, theirTaxon)}
        {#if theirTaxa.length > 1}
          (<InlineTaxonName taxon={theirTaxon} />)
        {/if}
      </summary>
      <div class="mt-2 space-y-3 rounded-md preset-tonal p-2 sm:p-3">
        <div class="grid grid-cols-2 gap-2 sm:gap-4">
          {#snippet theirs()}
            {#each disagreements.filter(d => d.taxon?.id === theirTaxon.id) as d (d.id)}
              {@const count = d.user && idCounts[identifierKey(d.user, theirTaxon)]}
              <div>
                {@render nameAndDate(d.user?.login ?? 'Unknown user', d.createdAt)}
                {#if count !== undefined}
                  <div class="text-xs">
                    {count.toLocaleString()} {count === 1 ? 'ID' : 'IDs'} of
                    <ScientificName taxon={speciesOf(theirTaxon)} /> for others
                  </div>
                {/if}
              </div>
            {/each}
          {/snippet}
          {@render lineageColumn(mine, myIdentification.taxon, comparison.mine)}
          {@render lineageColumn(theirs, theirTaxon, comparison.theirs)}
        </div>
        {#if comparison.shared.length > 0}
          <div>
            <h4 class="font-bold">In common</h4>
            <ul class="space-y-1">
              {#each comparison.shared.toReversed() as taxon (taxon.id)}
                <li class="flex items-center justify-between gap-2">
                  {@render taxonLink(taxon, true)}
                  {@render addIdButton(taxon)}
                </li>
              {/each}
            </ul>
          </div>
        {/if}
      </div>
    </details>
  {/each}

  <div>
    <h3 class="font-bold">
      Everyone's IDs
      {#if myIdentification.category === 'maverick'}
        <span class="badge text-xs preset-tonal ml-1">Community disagrees with you</span>
      {/if}
    </h3>
    <!-- The counts share a right-aligned column, so they line up like bullets -->
    <ul class="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
      {#each tally.current as { taxon, identifications } (taxon.id)}
        <li class="col-span-2 grid grid-cols-subgrid">
          <strong class="text-right tabular-nums">{identifications.length}</strong>
          <div class="min-w-0">
            <InlineTaxonName {taxon} />
            <div class="flex flex-wrap gap-x-3">
              {#each identifications as identification (identification.id)}
                {@render who(identification)}
              {/each}
            </div>
          </div>
        </li>
      {/each}
      {#each tally.withdrawn as identification (identification.id)}
        <li class="col-span-2 grid grid-cols-subgrid opacity-60">
          <div class="col-start-2 min-w-0">
            <s><InlineTaxonName taxon={identification.taxon} /></s>
            <div>{@render who(identification)}</div>
          </div>
        </li>
      {/each}
    </ul>
  </div>

  {#if questionTaxon && observation.taxon}
    <!-- The same choice iNat offers when an ID is less specific than the observation's taxon -->
    <div class="space-y-2 rounded-md preset-tonal-warning p-3" role="alert">
      <p>
        Is the evidence enough to confirm this is <InlineTaxonName taxon={observation.taxon} />?
      </p>
      <div class="flex flex-col items-start gap-2">
        <button
          type="button"
          class="btn btn-sm preset-filled h-auto text-left whitespace-normal"
          {disabled}
          onclick={() => answer(false)}
        >
          <span>I don't know, but I'm sure it's <InlineTaxonName taxon={questionTaxon} /></span>
        </button>
        <button
          type="button"
          class="btn btn-sm preset-outlined h-auto text-left whitespace-normal"
          {disabled}
          onclick={() => answer(true)}
        >
          <span>No, but it's a member of <InlineTaxonName taxon={questionTaxon} /></span>
        </button>
        <button type="button" class="btn btn-sm" onclick={() => (questionTaxon = null)}>
          Cancel
        </button>
      </div>
    </div>
  {:else}
    <div class="flex flex-wrap gap-2">
      <button type="button" class="btn btn-sm preset-filled" {disabled} onclick={onWithdraw}>
        Withdraw your ID
      </button>
      {#each theirTaxa as taxon (taxon.id)}
        <button
          type="button"
          class="btn btn-sm preset-outlined h-auto whitespace-normal"
          {disabled}
          onclick={() => identify(taxon)}
        >
          <span>Agree with <InlineTaxonName {taxon} /></span>
        </button>
      {/each}
    </div>
  {/if}
</div>
