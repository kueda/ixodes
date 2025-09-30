<script>
  let { value = $bindable(), label, onChange } = $props();
</script>

<div class="label">
  <span class="label-text">{label}</span>
  <div class="flex gap-4">
    <label class="flex items-center gap-1">
      <input type="radio" class="radio" bind:group={value} value={undefined} onchange={onChange} />
      <span>Any</span>
    </label>
    <label class="flex items-center gap-1">
      <input type="radio" class="radio" bind:group={value} value={true} onchange={onChange} />
      <span>Yes</span>
    </label>
    <label class="flex items-center gap-1">
      <input type="radio" class="radio" bind:group={value} value={false} onchange={onChange} />
      <span>No</span>
    </label>
  </div>
</div>
