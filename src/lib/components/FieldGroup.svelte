<script>
  import { slide } from "svelte/transition";

  let {
    expanded = $bindable(false),
    expandLabel = "Show more fields",
    collapseLabel = "Hide extra fields",
    children,
    expandedContent
  } = $props();

  function toggle() {
    expanded = !expanded;
  }
</script>

<div class="field-group grid gap-4 card">
  {@render children()}

  {#if expanded && expandedContent}
    <div transition:slide class="grid gap-4">
      {@render expandedContent()}
    </div>
  {/if}

  {#if expandedContent}
    <button type="button" class="btn btn-sm {expanded ? 'preset-filled-secondary-50-950' : ''}" onclick={toggle}>
      {expanded ? `- ${collapseLabel}` : `+ ${expandLabel}`}
    </button>
  {/if}
</div>
