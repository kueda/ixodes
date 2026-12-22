import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toApiParams } from './observationParams';

describe('toApiParams', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Late enough that it's already tomorrow in UTC in the Americas
    vi.setSystemTime(new Date(2026, 0, 5, 23, 30));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('turns a number of days into a local date', () => {
    expect(toApiParams({ place_id: '14', observed_within: '14' }))
      .toEqual({ place_id: '14', d1: '2025-12-22' });
  });

  it('leaves other filters alone', () => {
    const params = { place_id: '14', d1: '2020-01-01', photos: false };
    expect(toApiParams(params)).toEqual(params);
  });

  it('ignores anything that is not a number of days', () => {
    for (const observed_within of [undefined, '', 'soon', '-3', '0']) {
      expect(toApiParams({ observed_within })).toEqual({});
    }
  });
});
