import { describe, expect, it } from 'vitest';
import { filterQuery, parseHashParams } from './hashState.svelte';

describe('filterQuery', () => {
  it('leaves out paging and empty values', () => {
    expect(filterQuery({
      per_page: 200, page: 2, id_below: 5, id_above: 1, taxon_id: undefined, term_id: '', lat: null
    })).toBe('');
  });

  it('is the same whatever order and types the filters have', () => {
    expect(filterQuery({ photos: false, lat: 0, d1: '2025-01-01' }))
      .toBe(filterQuery({ d1: '2025-01-01', lat: '0', photos: 'false' }));
  });

  it('can be parsed', () => {
    const params = { photos: true, sounds: false, taxon_id: '1,2', user_id: 'a&b=c' };
    expect(parseHashParams(filterQuery(params))).toEqual(params);
  });
});
