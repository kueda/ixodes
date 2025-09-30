<script>
  let { value = $bindable(), label, onChange } = $props();
</script>

<tr>
  <td class="pr-2 py-2">{label}</td>
  <td class="px-2 py-2">
    <label class="flex items-center gap-1">
      <input type="radio" class="radio radio-sm" bind:group={value} value={undefined} onchange={onChange} />
      <span class="text-sm">Any</span>
    </label>
  </td>
  <td class="px-2 py-2">
    <label class="flex items-center gap-1">
      <input type="radio" class="radio radio-sm" bind:group={value} value={true} onchange={onChange} />
      <span class="text-sm">Yes</span>
    </label>
  </td>
  <td class="px-2 py-2">
    <label class="flex items-center gap-1">
      <input type="radio" class="radio radio-sm" bind:group={value} value={false} onchange={onChange} />
      <span class="text-sm">No</span>
    </label>
  </td>
</tr>
