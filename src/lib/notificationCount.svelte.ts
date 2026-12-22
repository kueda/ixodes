import { invalidateAll } from '$app/navigation';

// Shared by the header and the notifications page. Only set this in the browser, since the server
// shares modules between everyone who's signed in.
export const notificationCount = $state<{ value?: number }>({});

export async function refreshNotificationCount(): Promise<void> {
  try {
    const response = await fetch('/api/notifications/count');
    if (response.status === 401) {
      notificationCount.value = undefined;
      // The cookie expires along with the sign-in, so check whether we're still signed in
      await invalidateAll();
      return;
    }
    if (!response.ok) throw new Error(`iNaturalist responded with ${response.status}`);
    notificationCount.value = (await response.json()).count;
  } catch (e) {
    // This isn't worth interrupting anyone for, and we'll try again soon
    console.error('Error counting notifications:', e);
  }
}
