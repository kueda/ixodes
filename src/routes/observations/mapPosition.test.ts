import { describe, expect, it } from 'vitest';
import { formatMapPosition, parseMapPosition } from './mapPosition';

describe('map positions', () => {
  it('are short and can be parsed', () => {
    const position = formatMapPosition({
      center: { lng: -122.00049999, lat: 38.123456789 }, zoom: 9.5
    });
    expect(position).toBe('38.12346,-122.0005,9.5');
    expect(parseMapPosition(position)).toEqual({
      center: { lng: -122.0005, lat: 38.12346 }, zoom: 9.5
    });
  });

  it.each(['', 'junk', '1,2', '91,0,5', '0,181,5', '1.2.3,0,5', '0,0,5&photos=true'])(
    'are ignored when they are like "%s"',
    position => expect(parseMapPosition(position)).toBeUndefined()
  );
});
