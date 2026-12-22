<script>
  let {
    from = $bindable(),
    to = $bindable(),
    day = $bindable(),
    month = $bindable(),
    year = $bindable(),
    onSearch
  } = $props();
</script>

<div class="grid grid-cols-2 gap-2">
  <label class="label">
    <span class="label-text">From</span>
    <input type="date" class="input" bind:value={from} onchange={onSearch} />
  </label>

  <label class="label">
    <span class="label-text">To</span>
    <input type="date" class="input" bind:value={to} onchange={onSearch} />
  </label>
</div>

<div class="grid grid-cols-3 gap-2">
  <label class="label">
    <span class="label-text">Day</span>
    <input type="number" class="input" min="1" max="31" bind:value={day} onchange={onSearch} />
  </label>

  <label class="label">
    <span class="label-text">Month</span>
    <select class="select" bind:value={month} onchange={onSearch}>
      <option value={undefined}>Any</option>
      <option value="1">January</option>
      <option value="2">February</option>
      <option value="3">March</option>
      <option value="4">April</option>
      <option value="5">May</option>
      <option value="6">June</option>
      <option value="7">July</option>
      <option value="8">August</option>
      <option value="9">September</option>
      <option value="10">October</option>
      <option value="11">November</option>
      <option value="12">December</option>
    </select>
  </label>

  <label class="label">
    <span class="label-text">Year</span>
    <input type="number" class="input" bind:value={year} onchange={onSearch} />
  </label>
</div>
