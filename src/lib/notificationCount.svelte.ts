import { invalidateAll } from '$app/navigation';
import { fetchNotificationCount, InatError } from '$lib/inat';

// Shared by the header and the notifications page
export const notificationCount = $state<{ value?: number }>({});

export async function refreshNotificationCount(): Promise<void> {
  try {
    notificationCount.value = await fetchNotificationCount();
  } catch (e) {
    if (e instanceof InatError && e.status === 401) {
      notificationCount.value = undefined;
      // Check whether we're still signed in
      await invalidateAll();
      return;
    }
    // This isn't worth interrupting anyone for, and we'll try again soon
    console.error('Error counting notifications:', e);
  }
}
