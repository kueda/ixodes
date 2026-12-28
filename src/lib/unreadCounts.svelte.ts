import { invalidateAll } from '$app/navigation';
import { fetchUnreadCounts, InatError } from '$lib/inat';

// Shared by the header and the notifications page
export const unreadCounts = $state<{ notifications?: number; messages?: number }>({});

export function clearUnreadCounts(): void {
  unreadCounts.notifications = undefined;
  unreadCounts.messages = undefined;
}

export async function refreshUnreadCounts(): Promise<void> {
  try {
    Object.assign(unreadCounts, await fetchUnreadCounts());
  } catch (e) {
    if (e instanceof InatError && e.status === 401) {
      clearUnreadCounts();
      // Check whether we're still signed in
      await invalidateAll();
      return;
    }
    // This isn't worth interrupting anyone for, and we'll try again soon
    console.error('Error counting notifications:', e);
  }
}
