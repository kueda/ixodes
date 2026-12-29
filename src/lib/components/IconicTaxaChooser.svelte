<script lang="ts">
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import X from '@lucide/svelte/icons/x';
  import { Combobox, Portal, useListCollection } from '@skeletonlabs/skeleton-svelte';

  let {
    paramValue = $bindable(),
    onChange
  }: {
    /** Comma-separated names */
    paramValue?: string;
    onChange?: () => void;
  } = $props();

  const ICONIC_TAXA = [
    { value: 'Amphibia', label: 'Amphibians' },
    { value: 'Animalia', label: 'Animals' },
    { value: 'Arachnida', label: 'Arachnids' },
    { value: 'Aves', label: 'Birds' },
    { value: 'Chromista', label: 'Chromista' },
    { value: 'Fungi', label: 'Fungi' },
    { value: 'Insecta', label: 'Insects' },
    { value: 'Mammalia', label: 'Mammals' },
    { value: 'Mollusca', label: 'Mollusks' },
    { value: 'Plantae', label: 'Plants' },
    { value: 'Protozoa', label: 'Protozoa' },
    { value: 'Reptilia', label: 'Reptiles' },
    { value: 'Actinopterygii', label: 'Ray-finned Fishes' }
  ];

  let filter = $state('');
  const collection = $derived(useListCollection({
    items: ICONIC_TAXA.filter(
      ({ label }) => label.toLowerCase().includes(filter.trim().toLowerCase())
    )
  }));

  // None of them means any of them
  const selected = $derived((paramValue ?? '').split(',').filter(name => name));
  const selectedTaxa = $derived(ICONIC_TAXA.filter(({ value }) => selected.includes(value)));

  function select(names: string[]) {
    // Always in the same order, so that this matches saved searches
    const ordered = ICONIC_TAXA.map(({ value }) => value).filter(value => names.includes(value));
    paramValue = ordered.length > 0 ? ordered.join(',') : undefined;
    onChange?.();
  }
</script>

<Combobox
  class="label"
  multiple
  openOnClick
  {collection}
  value={selected}
  onValueChange={e => select(e.value)}
  onInputValueChange={e => { filter = e.inputValue; }}
  placeholder={selected.length > 0 ? 'Add another' : 'Any'}
>
  <Combobox.Label class="label-text">Iconic Taxa</Combobox.Label>
  {#if selectedTaxa.length > 0}
    <div class="flex flex-wrap gap-1">
      {#each selectedTaxa as { value, label } (value)}
        <button
          type="button"
          class="chip preset-tonal"
          aria-label="Remove {label}"
          onclick={() => select(selected.filter(name => name !== value))}
        >
          {label}
          <X />
        </button>
      {/each}
    </div>
  {/if}
  <Combobox.Control>
    <Combobox.Input class="h-9 pe-9" />
    <Combobox.Trigger><ChevronDown /></Combobox.Trigger>
  </Combobox.Control>
  <Portal>
    <Combobox.Positioner>
      {#if collection.size > 0}
        <Combobox.Content class="max-h-80 overflow-y-auto">
          {#each collection.items as item (item.value)}
            <Combobox.Item {item}>
              <Combobox.ItemText>{item.label}</Combobox.ItemText>
              <Combobox.ItemIndicator />
            </Combobox.Item>
          {/each}
        </Combobox.Content>
      {/if}
    </Combobox.Positioner>
  </Portal>
</Combobox>
