<script lang="ts">
  import { onMount, mount, untrack } from 'svelte';
  import maplibregl from 'maplibre-gl';
  import 'maplibre-gl/dist/maplibre-gl.css';
  import inatjs from 'inaturalistjs';
  import ObservationCard from '$lib/components/ObservationCard.svelte';
  import MapBoundingBoxControl from '$lib/components/MapBoundingBoxControl.svelte';
  import { toApiParams } from '$lib/utils/observationParams';
  import {
    latLngToTileCoord,
    getUtfGridData,
    getUtfGridObservationAtPoint,
    getUtfGridCellCenter
  } from '$lib/utils/mapHelper';
  import type { Observation } from '$lib/types/inaturalist';
  import { formatMapPosition, parseMapPosition } from './mapPosition';

  let {
    params = {},
    position,
    onMove,
    onBoundingBoxChange
  }: {
    params: Record<string, unknown>;
    /** Where the user wants the map, if they've moved it since the filters changed */
    position?: string;
    /** Only called when the user moves the map */
    onMove?: (position: string) => void;
    onBoundingBoxChange?: (bounds: {
      nelat: number;
      nelng: number;
      swlat: number;
      swlng: number;
    } | null) => void;
  } = $props();

  let mapContainer: HTMLDivElement;
  let map = $state<maplibregl.Map | null>(null);
  let popup: maplibregl.Popup;
  let gridCache = new Map<string, any>();
  let mouseMoveTimeout: number | null = null;
  let currentBounds = $derived(
    params.nelat && params.nelng && params.swlat && params.swlng
      ? {
          nelat: Number(params.nelat),
          nelng: Number(params.nelng),
          swlat: Number(params.swlat),
          swlng: Number(params.swlng)
        }
      : null
  );
  let totalBounds = $state<{
    swlat: number;
    swlng: number;
    nelat: number;
    nelng: number;
  } | null>(null);
  let userHasInteracted = $state(false);
  // Where the map already is, if the user has moved it
  let lastPosition: string | undefined;
  let previousParamsStr = $state<string>('');
  let previousTotalBoundsStr = $state<string>('');

  onMount(() => {
    map = new maplibregl.Map({
      container: mapContainer,
      style: {
        version: 8,
        sources: {
          'osm': {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors'
          }
        },
        layers: [
          {
            id: 'osm',
            type: 'raster',
            source: 'osm'
          }
        ]
      },
      center: [0, 20],
      zoom: 1
    });

    map.on('load', () => {
      updateTileLayer();
      // Resize map after load to ensure it matches container size
      setTimeout(() => {
        map?.resize();
      }, 100);
    });

    map.on('click', handleMapClick);
    map.on('mousemove', handleMouseMove);

    // Track user interactions (pan/zoom)
    map.on('movestart', (e: maplibregl.MapMouseEvent) => {
      // Only mark as interacted if the movement was user-initiated
      if (e.originalEvent) {
        userHasInteracted = true;
      }
    });

    map.on('zoomstart', (e: maplibregl.MapMouseEvent) => {
      // Only mark as interacted if the zoom was user-initiated
      if (e.originalEvent) {
        userHasInteracted = true;
      }
    });

    // Movements from a single notch of a mouse wheel have no originalEvent
    map.on('wheel', () => { userHasInteracted = true; });

    map.on('moveend', (e: maplibregl.MapMouseEvent & { restoring?: boolean }) => {
      // There's no movestart if this interrupted the map while it was fitting the results
      if (e.originalEvent) userHasInteracted = true;
      if (!map || !userHasInteracted || e.restoring) return;
      const moved = formatMapPosition({ center: map.getCenter().wrap(), zoom: map.getZoom() });
      if (moved === lastPosition) return;
      lastPosition = moved;
      onMove?.(moved);
    });

    return () => {
      if (map) {
        map.remove();
      }
    };
  });

  function handleBoundsChange(
    bounds: { nelat: number; nelng: number; swlat: number; swlng: number }
  ) {
    if (onBoundingBoxChange) {
      onBoundingBoxChange(bounds);
    }
  }

  function handleBoundsClear() {
    if (onBoundingBoxChange) {
      onBoundingBoxChange(null);
    }
  }

  function buildQueryParams() {
    const queryParams = new URLSearchParams();
    Object.entries(toApiParams(params)).forEach(([key, value]) => {
      if (
        value !== undefined &&
        value !== null &&
        key !== 'per_page' &&
        key !== 'page' &&
        key !== 'id_below' &&
        key !== 'id_above' &&
        key !== 'order' &&
        key !== 'order_by'
      ) {
        queryParams.append(key, String(value));
      }
    });
    return queryParams.toString();
  }

  function updateTileLayer() {
    if (!map) return;

    const queryString = buildQueryParams();
    const tileUrl = `https://tiles.inaturalist.org/v1/grid/{z}/{x}/{y}.png?${queryString}`;

    // Clear grid cache when params change
    gridCache.clear();

    if (map.getSource('inat-observations')) {
      map.removeLayer('inat-observations');
      map.removeSource('inat-observations');
    }

    map.addSource('inat-observations', {
      type: 'raster',
      tiles: [tileUrl],
      tileSize: 256,
    });

    map.addLayer({
      id: 'inat-observations',
      type: 'raster',
      source: 'inat-observations',
      paint: {
        'raster-opacity': 0.8,
      },
    });
  }

  async function handleMapClick(e: maplibregl.MapMouseEvent) {
    if (!map) return;

    const zoom = Math.floor(map.getZoom());
    const lng = e.lngLat.lng;
    const lat = e.lngLat.lat;

    const tileX = Math.floor((lng + 180) / 360 * Math.pow(2, zoom));
    const tileY = Math.floor(
      (1 - Math.log(Math.tan(lat * Math.PI / 180) +
      1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * Math.pow(2, zoom)
    );

    const gridData = await getUtfGridData(zoom, tileX, tileY, gridCache, buildQueryParams());
    const obsData = getUtfGridObservationAtPoint(lng, lat, zoom, gridData);

    if (obsData && obsData.id) {
      const cellCenter = getUtfGridCellCenter(lng, lat, zoom, gridData);

      try {
        const response = await inatjs.observations.fetch([obsData.id]);
        const observation: Observation = response.results[0];

        if (observation) {
          if (popup) {
            popup.remove();
          }

          const popupContainer = document.createElement('div');

          popup = new maplibregl.Popup({ maxWidth: '400px' })
            .setLngLat(cellCenter || e.lngLat)
            .setDOMContent(popupContainer)
            .addTo(map);

          mount(ObservationCard, {
            target: popupContainer,
            props: {
              observation,
              layout: 'horizontal',
              headerClass: 'w-32 h-32'
            }
          });
        }
      } catch (error) {
        console.error('Error fetching observation:', error);
      }
    }
  }

  function handleMouseMove(e: maplibregl.MapMouseEvent) {
    if (mouseMoveTimeout) {
      clearTimeout(mouseMoveTimeout);
    }

    mouseMoveTimeout = window.setTimeout(async () => {
      if (!map) return;

      const zoom = Math.floor(map.getZoom());
      const lng = e.lngLat.lng;
      const lat = e.lngLat.lat;

      const {mTilePositionX: tileX, mTilePositionY: tileY} = latLngToTileCoord(lat, lng, zoom);
      const gridData = await getUtfGridData(zoom, tileX, tileY, gridCache, buildQueryParams());
      const obsData = getUtfGridObservationAtPoint(lng, lat, zoom, gridData);

      map.getCanvas().style.cursor = obsData ? 'pointer' : '';
    }, 10);
  }

  $effect(() => {
    // Watch params changes - stringify to ensure reactivity on property mutations
    const currentParamsStr = JSON.stringify(params);

    // Only reset user interaction and fetch bounds if params actually changed
    if (currentParamsStr !== previousParamsStr) {
      previousParamsStr = currentParamsStr;

      // Reset user interaction flag when params change, unless we know where the user wants the map
      userHasInteracted = untrack(() => position) !== undefined;
      if (!userHasInteracted) lastPosition = undefined;
      // These belong to the old params
      totalBounds = null;

      // Fetch total bounds for auto-zoom
      async function fetchTotalBounds() {
        try {
          const boundsParams = { ...toApiParams(params), per_page: 0, return_bounds: true };
          const response = await inatjs.observations.search(boundsParams);
          if (response.total_bounds) {
            totalBounds = response.total_bounds;
          } else {
            totalBounds = null;
          }
        } catch (error) {
          console.error('Error fetching total bounds:', error);
          totalBounds = null;
        }
      }
      fetchTotalBounds();

      // Brittle, but not sure how else to to update the tile layer at the right time
      setTimeout(() => {
        updateTileLayer();
      }, 100)
    }
  });

  $effect(() => {
    if (!map || !position || position === lastPosition) return;
    lastPosition = position;
    userHasInteracted = true;
    map.jumpTo(parseMapPosition(position)!, { restoring: true });
  });

  $effect(() => {
    // Auto-zoom to fit total bounds when they change (unless user has interacted)
    if (!map || !totalBounds || userHasInteracted) return;

    // Only zoom if totalBounds actually changed
    const currentTotalBoundsStr = JSON.stringify(totalBounds);
    if (currentTotalBoundsStr === previousTotalBoundsStr) return;
    previousTotalBoundsStr = currentTotalBoundsStr;

    const { swlat, swlng, nelat, nelng } = currentBounds || totalBounds;

    // Fit the map to the bounds with some padding
    map.fitBounds(
      [
        [swlng, swlat],
        [nelng, nelat]
      ],
      {
        padding: 50,
        maxZoom: 12
      }
    );
  });
</script>

<style>
  :global(.maplibregl-popup-close-button) {
    padding: 10px;
    position: absolute;
    top: -8px;
    right: -8px;
    width: 20px;
    height: 20px;
    border-radius: 100px;
    display: flex;
    align-items: center;
    align-content: center;
    justify-content: center;
    background-color: var(--color-surface-200-800);
    color: var(--color-surface-filled);
  }

  :global(.maplibregl-popup-content) {
    padding: 0;
    border: 0;
    background: transparent;
    border-radius: 10px;
  }

  :global(.maplibregl-popup-anchor-bottom  .maplibregl-popup-tip),
  :global(.maplibregl-popup-anchor-top  .maplibregl-popup-tip),
  :global(.maplibregl-popup-anchor-top-left  .maplibregl-popup-tip),
  :global(.maplibregl-popup-anchor-top-right  .maplibregl-popup-tip),
  :global(.maplibregl-popup-anchor-bottom-left  .maplibregl-popup-tip),
  :global(.maplibregl-popup-anchor-bottom-right  .maplibregl-popup-tip) {
    border-top-color: var(--color-surface-200-800);
    border-bottom-color: var(--color-surface-200-800);
  }
</style>

<div class="relative w-full h-full">
  <div bind:this={mapContainer} class="w-full h-full"></div>

  {#if map}
    <div class="absolute top-4 right-4">
      <MapBoundingBoxControl
        bind:map
        bind:currentBounds
        onBoundsChange={handleBoundsChange}
        onClear={handleBoundsClear}
      />
    </div>
  {/if}
</div>

