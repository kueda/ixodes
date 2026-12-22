/**
 * Format a date as a short relative time string
 * @param dateInput - Date string or Date object
 * @returns Short relative time string (e.g., "1m", "3d", "May '23")
 */
export function formatRelativeDate(dateInput: string | Date | null | undefined): string {
  if (!dateInput) {
    return 'No date';
  }
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) {
    return 'No date';
  }
  const now = new Date();
  // Cameras with the wrong time or time zone can put observations in the future
  const diffMs = Math.max(0, now.getTime() - date.getTime());
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);
  const diffWeek = Math.floor(diffDay / 7);
  const diffMonth = Math.floor(diffDay / 30);
  const diffYear = Math.floor(diffDay / 365);

  if (diffSec < 60) {
    return `${diffSec}s`;
  } else if (diffMin < 60) {
    return `${diffMin}m`;
  } else if (diffHour < 24) {
    return `${diffHour}h`;
  } else if (diffDay < 7) {
    return `${diffDay}d`;
  } else if (diffWeek < 4) {
    return `${diffWeek}w`;
  } else if (diffMonth < 12) {
    return `${diffMonth}mo`;
  } else if (diffYear < 2) {
    return `${diffYear}y`;
  } else {
    // For dates older than 2 years, show "MMM 'YY" format
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[date.getMonth()];
    const year = date.getFullYear().toString().slice(-2);
    return `${month} '${year}`;
  }
}
