import { ApiTravelMode, LatLngPoint, RawRouteData } from '../types/commute';

const CACHE_KEY = 'campusgreen_route_cache_v1';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h TTL (well within 30-day ToS limit)
const MAX_CACHE_ENTRIES = 60;

interface StoredCacheEntry {
  key: string;
  data: RawRouteData;
  expiresAt: number;
}

function readCacheStore(): StoredCacheEntry[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(
      (entry: StoredCacheEntry) =>
        entry && typeof entry.key === 'string' && entry.data && entry.expiresAt > now
    );
  } catch {
    return [];
  }
}

function writeCacheStore(entries: StoredCacheEntry[]): void {
  try {
    const trimmed = entries.slice(-MAX_CACHE_ENTRIES);
    localStorage.setItem(CACHE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota overflow gracefully
  }
}

export function makeRouteCacheKey(
  origin: LatLngPoint,
  destination: LatLngPoint,
  travelMode: ApiTravelMode,
  intermediates: LatLngPoint[] = []
): string {
  const o = `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}`;
  const d = `${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}`;
  const mid = intermediates
    .map((p) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`)
    .join(';');
  return mid ? `${o}|${mid}|${d}|${travelMode}` : `${o}|${d}|${travelMode}`;
}

export function getCachedRoute(
  origin: LatLngPoint,
  destination: LatLngPoint,
  travelMode: ApiTravelMode,
  intermediates: LatLngPoint[] = []
): RawRouteData | null {
  const key = makeRouteCacheKey(origin, destination, travelMode, intermediates);
  const entries = readCacheStore();
  const match = entries.find((e) => e.key === key);
  if (!match) return null;
  return { ...match.data, source: 'cache' };
}

export function setCachedRoute(
  origin: LatLngPoint,
  destination: LatLngPoint,
  travelMode: ApiTravelMode,
  data: RawRouteData,
  intermediates: LatLngPoint[] = []
): void {
  const key = makeRouteCacheKey(origin, destination, travelMode, intermediates);
  const entries = readCacheStore().filter((e) => e.key !== key);
  entries.push({
    key,
    data: {
      ...data,
      // Downsample very large polylines to keep localStorage lightweight
      path: downsamplePath(data.path, 140),
    },
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
  writeCacheStore(entries);
}

export function clearRouteCache(): void {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // Ignore
  }
}

export function getRouteCacheCount(): number {
  return readCacheStore().length;
}

function downsamplePath(path: LatLngPoint[], maxPoints: number): LatLngPoint[] {
  if (!Array.isArray(path) || path.length <= maxPoints) return path || [];
  const step = (path.length - 1) / (maxPoints - 1);
  const sampled: LatLngPoint[] = [];
  for (let i = 0; i < maxPoints; i++) {
    sampled.push(path[Math.round(i * step)]);
  }
  return sampled;
}
