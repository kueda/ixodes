/**
 * Replaces filters that only we know about with ones the API does. Use this for every request
 * that takes observation filters.
 *
 * observed_within is a number of days. The API only takes specific dates, so keeping this
 * separate is what lets a saved search or a bookmark stay recent.
 */
export function toApiParams(params: Record<string, unknown>): Record<string, unknown> {
  const { observed_within: observedWithin, ...apiParams } = params;
  const days = Number(observedWithin);
  if (days > 0) apiParams.d1 = daysAgo(days);
  return apiParams;
}

function daysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  // Not toISOString, which might be a different day because it's in UTC
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
}
