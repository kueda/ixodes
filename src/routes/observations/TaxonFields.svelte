<script>
  import TaxonChooser from '$lib/components/TaxonChooser.svelte';
  import MultiChooser from '$lib/components/MultiChooser.svelte';
  import FieldGroup from '$lib/components/FieldGroup.svelte';

  let { params = $bindable(), onSearch, expanded = $bindable(false) } = $props();
</script>

<FieldGroup bind:expanded expandLabel="Show other taxon fields" collapseLabel="Hide other taxon fields">
  {#snippet children()}
    <MultiChooser
      ChooserComponent={TaxonChooser}
      bind:paramValue={params.taxon_id}
      onChange={onSearch}
    />
  {/snippet}

  {#snippet expandedContent()}
    <label class="label">
      <span class="label-text">Iconic Taxon</span>
      <select class="select" bind:value={params.iconic_taxa} onchange={onSearch}>
        <option value={undefined}>Any</option>
        <option value="Amphibia">Amphibians</option>
        <option value="Animalia">Animals</option>
        <option value="Arachnida">Arachnids</option>
        <option value="Aves">Birds</option>
        <option value="Chromista">Chromista</option>
        <option value="Fungi">Fungi</option>
        <option value="Insecta">Insects</option>
        <option value="Mammalia">Mammals</option>
        <option value="Mollusca">Mollusks</option>
        <option value="Plantae">Plants</option>
        <option value="Protozoa">Protozoa</option>
        <option value="Reptilia">Reptiles</option>
        <option value="Actinopterygii">Ray-finned Fishes</option>
      </select>
    </label>

    <div class="grid grid-cols-2 gap-2">
      <label class="label">
        <span class="label-text">Highest rank</span>
        <select class="select" bind:value={params.hrank} onchange={onSearch}>
          <option value={undefined}>Any</option>
          <option value="kingdom">Kingdom</option>
          <option value="phylum">Phylum</option>
          <option value="class">Class</option>
          <option value="order">Order</option>
          <option value="family">Family</option>
          <option value="genus">Genus</option>
          <option value="species">Species</option>
          <option value="subspecies">Subspecies</option>
        </select>
      </label>

      <label class="label">
        <span class="label-text">Lowest rank</span>
        <select class="select" bind:value={params.lrank} onchange={onSearch}>
          <option value={undefined}>Any</option>
          <option value="kingdom">Kingdom</option>
          <option value="phylum">Phylum</option>
          <option value="class">Class</option>
          <option value="order">Order</option>
          <option value="family">Family</option>
          <option value="genus">Genus</option>
          <option value="species">Species</option>
          <option value="subspecies">Subspecies</option>
        </select>
      </label>
    </div>

    <label class="label">
      <span class="label-text">Exact rank</span>
      <select class="select" bind:value={params.rank} onchange={onSearch}>
        <option value={undefined}>Any</option>
        <option value="kingdom">Kingdom</option>
        <option value="phylum">Phylum</option>
        <option value="class">Class</option>
        <option value="order">Order</option>
        <option value="family">Family</option>
        <option value="genus">Genus</option>
        <option value="species">Species</option>
        <option value="subspecies">Subspecies</option>
      </select>
    </label>
  {/snippet}
</FieldGroup>
