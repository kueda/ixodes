type MapPosition = {
  center: { lng: number; lat: number };
  zoom: number;
};

/** A short version for the URL: latitude, longitude, and zoom, accurate to about a meter */
export function formatMapPosition({ center, zoom }: MapPosition): string {
  return [center.lat.toFixed(5), center.lng.toFixed(5), zoom.toFixed(2)].map(Number).join(',');
}

export function parseMapPosition(position: string): MapPosition | undefined {
  if (!/^-?[\d.]+,-?[\d.]+,-?[\d.]+$/.test(position)) return undefined;
  const [lat, lng, zoom] = position.split(',').map(Number);
  if (!(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180) || Number.isNaN(zoom)) return undefined;
  return { center: { lng, lat }, zoom };
}
