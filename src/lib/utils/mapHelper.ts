interface GridData {
  grid: string[];
  keys: string[];
  data: Record<string, { id: number }>;
}

export async function getUtfGridData(
  zoom: number,
  tileX: number,
  tileY: number,
  gridCache: Map<string, GridData>,
  queryString: string = '',
) {
  const cacheKey = `${zoom}/${tileX}/${tileY}`;

  const gridUrl =
    `https://tiles.inaturalist.org/v1/grid/${zoom}/${tileX}/${tileY}.grid.json?${queryString}&style=geotilegrid`;

  if (gridCache.has(cacheKey)) {
    return gridCache.get(cacheKey);
  }

  try {
    const response = await fetch(gridUrl);
    const gridData = await response.json();
    gridCache.set(cacheKey, gridData);
    return gridData;
  } catch (error) {
    console.error('Error fetching grid data:', error);
    return null;
  }
}

export function getUtfGridObservationAtPoint(
  lng: number,
  lat: number,
  zoom: number,
  gridData: GridData
) {
  if (!gridData?.data || !gridData?.grid || !gridData?.keys) {
    return null;
  }

  const tileSize = 256;

  // Use iNaturalist's projection method
  let siny = Math.sin((lat * Math.PI) / 180);
  siny = Math.min(Math.max(siny, -0.9999), 0.9999);

  const worldCoordX = 256 * (0.5 + lng / 360);
  const worldCoordY = 256 * (0.5 - Math.log((1 + siny) / (1 - siny)) / (4 * Math.PI));

  const scale = Math.pow(2, Math.floor(zoom));

  const tileX = Math.floor((worldCoordX * scale) / tileSize);
  const tileY = Math.floor((worldCoordY * scale) / tileSize);

  const pixelX = worldCoordX * scale;
  const pixelY = worldCoordY * scale;

  const tilePixelX = pixelX - tileX * tileSize;
  const tilePixelY = pixelY - tileY * tileSize;

  const gridSize = gridData.grid.length;
  const gridX = Math.floor(tilePixelX / tileSize * gridSize);
  const gridY = Math.floor(tilePixelY / tileSize * gridSize);

  if (gridY >= 0 && gridY < gridSize && gridX >= 0 &&
      gridX < gridData.grid[gridY].length) {
    const charCode = gridData.grid[gridY].charCodeAt(gridX);

    // Space character (32) means no data at this location
    if (charCode === 32) {
      return null;
    }

    // Arcane mapping from
    // https://github.com/inaturalist/iNaturalistAndroid/blob/main/iNaturalist/src/main/java/org/inaturalist/android/UTFGrid.java
    let keyIndex = charCode;
    if ( charCode >= 93 ) keyIndex -= 1;
    if ( charCode >= 35 ) keyIndex -= 1;
    keyIndex -= 32;
    if ( keyIndex < 0 || keyIndex >= gridData.keys.length ) {
      keyIndex = 0;
    }

    const key = gridData.keys[keyIndex];

    // Empty string key means no data at this location
    if (key === '' || !gridData.data[key]) {
      return null;
    }

    return gridData.data[key];
  } else {
    console.log('Out of bounds!');
  }

  return null;
}

export function getUtfGridCellCenter(
  lng: number,
  lat: number,
  zoom: number,
  gridData: GridData
): { lng: number; lat: number } | null {
  if (!gridData?.grid) {
    return null;
  }

  // Use iNaturalist's projection method
  let siny = Math.sin((lat * Math.PI) / 180);
  siny = Math.min(Math.max(siny, -0.9999), 0.9999);

  const worldCoordX = 256 * (0.5 + lng / 360);
  const worldCoordY = 256 * (0.5 - Math.log((1 + siny) / (1 - siny)) / (4 * Math.PI));

  const scale = Math.pow(2, Math.floor(zoom));
  const tileSize = 256;

  const tileX = Math.floor((worldCoordX * scale) / tileSize);
  const tileY = Math.floor((worldCoordY * scale) / tileSize);

  const pixelX = worldCoordX * scale;
  const pixelY = worldCoordY * scale;

  const tilePixelX = pixelX - tileX * tileSize;
  const tilePixelY = pixelY - tileY * tileSize;

  const gridSize = gridData.grid.length;
  const gridX = Math.floor(tilePixelX / tileSize * gridSize);
  const gridY = Math.floor(tilePixelY / tileSize * gridSize);

  const cellPixelSize = tileSize / gridSize;
  const centerPixelX = (gridX + 0.5) * cellPixelSize;
  const centerPixelY = (gridY + 0.5) * cellPixelSize;

  const centerWorldX = (tileX * tileSize + centerPixelX) / scale;
  const centerWorldY = (tileY * tileSize + centerPixelY) / scale;

  const centerLng = (centerWorldX / 256 - 0.5) * 360;
  const centerLatRad = Math.PI - (2 * Math.PI * centerWorldY / 256);
  const centerLat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(centerLatRad) - Math.exp(-centerLatRad)));

  return { lng: centerLng, lat: centerLat };
}

export function projectLatLngToPixel( latitude: number, longitude: number ) {
  let siny = Math.sin( ( latitude * Math.PI ) / 180 );

  // Truncating to 0.9999 effectively limits latitude to 89.189. This is
  // about a third of a tile past the edge of the world tile.
  siny = Math.min( Math.max( siny, -0.9999 ), 0.9999 );

  return [
    ( 256 * ( 0.5 + longitude / 360 ) ),
    ( 256 * ( 0.5 - Math.log( ( 1 + siny ) / ( 1 - siny ) ) / ( 4 * Math.PI ) ) )
  ];
};

export function latLngToTileCoord(lat: number, lng: number, zoom: number) {
  const scale = 2 ** Math.floor( zoom );
  const tileSize = 256;

  const worldCoordinate = projectLatLngToPixel( lat, lng );
  const mTilePositionX = Math.floor( ( worldCoordinate[0] * scale ) / tileSize );
  const mTilePositionY = Math.floor( ( worldCoordinate[1] * scale ) / tileSize );

  const pixelCoordinate = [
    worldCoordinate[0] * scale,
    worldCoordinate[1] * scale
  ];

  const mPixelPositionX = ( pixelCoordinate[0] - mTilePositionX * tileSize );
  const mPixelPositionY = ( pixelCoordinate[1] - mTilePositionY * tileSize );

  return {
    mPixelPositionX,
    mPixelPositionY,
    mTilePositionX,
    mTilePositionY
  };
}
