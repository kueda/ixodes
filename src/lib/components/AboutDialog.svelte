<script lang="ts">
  import Info from '@lucide/svelte/icons/info';
  import X from '@lucide/svelte/icons/x';
  import { Dialog, Portal } from '@skeletonlabs/skeleton-svelte';
</script>

<Dialog>
  <Dialog.Trigger
    class="btn btn-sm px-1 hover:preset-tonal sm:px-2"
    aria-label="About"
    title="About"
  >
    <Info class="sm:hidden" />
    <span class="hidden sm:inline">About</span>
  </Dialog.Trigger>
  <Portal>
    <Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-950/50" />
    <Dialog.Positioner class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <Dialog.Content
        class="max-h-full w-full max-w-md space-y-4 overflow-y-auto card bg-surface-50-950 p-5
          shadow-xl"
      >
        <header class="flex items-center justify-between gap-4">
          <Dialog.Title class="text-xl font-semibold">About <i>Ixodes</i></Dialog.Title>
          <Dialog.CloseTrigger
            class="btn-icon btn-icon-sm hover:preset-tonal"
            aria-label="Close"
            title="Close"
          >
            <X />
          </Dialog.CloseTrigger>
        </header>
        <Dialog.Description>
          A very small wrapper around
          <a class="anchor" href="https://www.inaturalist.org">iNaturalist</a>
          that does a few things <a class="anchor" href="https://kueda.net">my</a> way. iNat's fine, but sometimes I want it to work differently.
        </Dialog.Description>
        <p>
          There's no server behind it, so your browser talks directly to iNaturalist. Stuff like your sign in state
          and saved searches are stored in this browser and aren't available elsewhere, unless you sync your saved
          searches with an <a class="anchor" href="https://atmosphereaccount.com">Atmosphere</a> account, like the one you use for Bluesky.
        </p>
        <ul class="list-disc list-inside">
          <li>
            Source: <a class="anchor" href="https://github.com/kueda/ixodes">https://github.com/kueda/ixodes</a>
          </li>
          <li>
            Issues / ideas: <a class="anchor" href="https://github.com/kueda/ixodes/issues">https://github.com/kueda/ixodes/issues</a>
          </li>
        </ul>
      </Dialog.Content>
    </Dialog.Positioner>
  </Portal>
</Dialog>
