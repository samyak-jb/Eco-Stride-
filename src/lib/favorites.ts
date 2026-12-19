import { PlaceSelection } from '../types/commute';

const FAVORITES_KEY = 'campusgreen_favorite_places_v1';

export function getPlaceKey(place: PlaceSelection): string {
  if (place.placeId) return `pid:${place.placeId}`;
  return `geo:${place.location.lat.toFixed(4)},${place.location.lng.toFixed(4)}`;
}

export function loadFavoritePlaces(): PlaceSelection[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PlaceSelection =>
        Boolean(item) &&
        typeof item.name === 'string' &&
        typeof item.address === 'string' &&
        item.location &&
        typeof item.location.lat === 'number' &&
        typeof item.location.lng === 'number'
    );
  } catch {
    return [];
  }
}

export function saveFavoritePlaces(places: PlaceSelection[]): void {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(places.slice(0, 20)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function isFavoritePlace(
  favorites: PlaceSelection[],
  place: PlaceSelection | null
): boolean {
  if (!place) return false;
  const key = getPlaceKey(place);
  return favorites.some((fav) => getPlaceKey(fav) === key);
}

export function toggleFavoritePlace(
  favorites: PlaceSelection[],
  place: PlaceSelection
): PlaceSelection[] {
  const key = getPlaceKey(place);
  const exists = favorites.some((fav) => getPlaceKey(fav) === key);
  const next = exists
    ? favorites.filter((fav) => getPlaceKey(fav) !== key)
    : [place, ...favorites].slice(0, 20);
  saveFavoritePlaces(next);
  return next;
}
