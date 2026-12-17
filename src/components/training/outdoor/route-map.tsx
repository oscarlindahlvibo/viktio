import { useEffect, useRef, useState } from 'react';
import { LngLatBounds, Map, type GeoJSONSource } from 'maplibre-gl';
import type { FeatureCollection, Geometry } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Coordinate, Route } from '@/lib/outdoor/math';

function features(route: Route, position?: Coordinate): FeatureCollection<Geometry> {
  const lines = route.filter((segment) => segment.length >= 2);
  return {
    type: 'FeatureCollection',
    features: [
      ...(lines.length ? [{
        type: 'Feature' as const, geometry: { type: 'MultiLineString' as const, coordinates: lines }, properties: {},
      }] : []),
      ...(position ? [{
        type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: position }, properties: {},
      }] : []),
    ],
  };
}

function MapCanvas({ route, position, overview }: { route: Route; position: Coordinate; overview: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const instance = useRef<Map>();
  const initialPosition = useRef(position);
  const [loaded, setLoaded] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    let map: Map;
    try {
      map = new Map({
        container: container.current,
        style: 'https://tiles.openfreemap.org/styles/liberty',
        center: initialPosition.current, zoom: 15, maxZoom: 19,
        attributionControl: { compact: false },
      });
    } catch {
      setUnavailable(true);
      return;
    }
    instance.current = map;
    map.on('error', () => {
      if (!map.isStyleLoaded() && !map.getSource('outdoor')) setUnavailable(true);
    });
    map.on('load', () => {
      const color = getComputedStyle(container.current!).color;
      map.addSource('outdoor', { type: 'geojson', data: features([]) });
      map.addLayer({ id: 'route-outline', type: 'line', source: 'outdoor',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#fff', 'line-width': 8 } });
      map.addLayer({ id: 'route-line', type: 'line', source: 'outdoor',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': color, 'line-width': 5 } });
      map.addLayer({ id: 'position', type: 'circle', source: 'outdoor',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: { 'circle-color': color, 'circle-radius': 7, 'circle-stroke-width': 3, 'circle-stroke-color': '#fff' } });
      setUnavailable(false);
      setLoaded(true);
    });
    return () => {
      instance.current = undefined;
      map.remove();
    };
  }, []);

  useEffect(() => {
    const map = instance.current;
    if (!map || !loaded) return;
    (map.getSource('outdoor') as GeoJSONSource).setData(features(route, position));
    if (overview) {
      const bounds = new LngLatBounds(position, position);
      for (const segment of route) {
        for (const point of segment) {
          const delta = ((point[0] - position[0] + 540) % 360) - 180;
          bounds.extend([position[0] + delta, point[1]]);
        }
      }
      map.fitBounds(bounds, { padding: 38, maxZoom: 16, duration: 0 });
    } else if (!map.getBounds().contains(position)) {
      map.jumpTo({ center: position });
    }
  }, [loaded, route, position, overview]);

  return (
    <div className="relative h-64 overflow-hidden rounded-3xl bg-muted text-brand">
      <div ref={container} className="h-full w-full" />
      {unavailable && <p role="status" className="absolute inset-x-3 top-3 rounded-xl bg-card p-3 text-center text-sm text-card-foreground">Kartan kunde inte visas.</p>}
    </div>
  );
}

export default function RouteMap({ route, position, overview = false }: { route: Route; position?: Coordinate; overview?: boolean }) {
  const last = position ?? route[route.length - 1]?.at(-1);
  return (
    <figure aria-label={overview ? 'Passets rutt' : 'Rutten och din position'}>
      {last ? <MapCanvas route={route} position={last} overview={overview} />
        : <div className="grid h-64 place-items-center rounded-3xl bg-muted text-sm text-muted-foreground">{overview ? 'Ingen rutt registrerades' : 'Väntar på position'}</div>}
    </figure>
  );
}
