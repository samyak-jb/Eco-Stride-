import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  Activity,
  ArrowUpDown,
  Compass,
  LayoutGrid,
  MessageSquare,
  Plus,
  RotateCcw,
  Route,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import {
  ApiTravelMode,
  BudgetPreference,
  ChatMessage,
  ComputedCommuteOption,
  DemoScenario,
  EmissionFactors,
  FareRates,
  LatLngPoint,
  PlaceSelection,
  RawRouteData,
} from './types/commute';
import {
  buildCommuteComparison,
  loadStoredEmissionFactors,
  loadStoredRates,
  saveStoredEmissionFactors,
  saveStoredRates,
} from './lib/emissions';
import {
  clearRouteCache,
  getCachedRoute,
  getRouteCacheCount,
  setCachedRoute,
} from './lib/routeCache';
import { emitQuotaExceeded, isQuotaOrAuthError } from './lib/quotaGuard';
import { DEMO_SCENARIOS, matchDemoScenario } from './data/demoRoutes';
import { PlaceAutocompleteInput } from './components/PlaceAutocompleteInput';
import { CommuteMap } from './components/CommuteMap';
import { RouteComparisonPanel } from './components/RouteComparisonPanel';
import { ChatPanel } from './components/ChatPanel';
import { RatesDrawer } from './components/RatesDrawer';
import { DemoModeModal } from './components/DemoModeModal';
import { EnvironmentTag } from './components/EnvironmentTag';
import { EmissionsWaveChart } from './components/EmissionsWaveChart';
import {
  getPlaceKey,
  isFavoritePlace,
  loadFavoritePlaces,
  toggleFavoritePlace,
} from './lib/favorites';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const ALL_API_MODES: ApiTravelMode[] = [
  'DRIVING',
  'TRANSIT',
  'TWO_WHEELER',
  'BICYCLING',
  'WALKING',
];

type RightPanelView = 'split' | 'routes' | 'chat';

interface StopEntry {
  id: string;
  text: string;
  place: PlaceSelection | null;
}

const STOP_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const MAX_INTERMEDIATE_STOPS = 4;

interface WorkspaceProps {
  apiKeyAvailable: boolean;
  quotaExceeded: boolean;
  routesLib: google.maps.RoutesLibrary | null;
  placesLib: google.maps.PlacesLibrary | null;
}

function MapsLibrariesBridge({
  onLibraries,
}: {
  onLibraries: (libs: {
    routesLib: google.maps.RoutesLibrary | null;
    placesLib: google.maps.PlacesLibrary | null;
  }) => void;
}) {
  const routesLib = useMapsLibrary('routes');
  const placesLib = useMapsLibrary('places');

  useEffect(() => {
    onLibraries({ routesLib, placesLib });
  }, [routesLib, placesLib, onLibraries]);

  return null;
}

function extractTransitSummary(route: google.maps.routes.Route): string | undefined {
  try {
    const leg = route.legs?.[0];
    const steps = (leg as { steps?: Array<{ travelMode?: string; transitDetails?: { transitLine?: { nameShort?: string; name?: string } } }> } | undefined)?.steps;
    if (!Array.isArray(steps)) return undefined;
    const transitNames = steps
      .map((s) => s.transitDetails?.transitLine?.nameShort || s.transitDetails?.transitLine?.name)
      .filter((name): name is string => Boolean(name));
    if (transitNames.length > 0) {
      return `Via ${Array.from(new Set(transitNames)).slice(0, 3).join(' → ')}`;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function normalizePath(path: google.maps.routes.Route['path']): Array<{ lat: number; lng: number }> {
  if (!Array.isArray(path)) return [];
  return path
    .map((pt) => {
      const candidate = pt as unknown as {
        lat?: number | (() => number);
        lng?: number | (() => number);
      };
      const lat =
        typeof candidate.lat === 'function' ? candidate.lat() : candidate.lat;
      const lng =
        typeof candidate.lng === 'function' ? candidate.lng() : candidate.lng;
      if (typeof lat === 'number' && typeof lng === 'number') {
        return { lat, lng };
      }
      return null;
    })
    .filter((pt): pt is { lat: number; lng: number } => pt !== null);
}

function CommuteWorkspace({
  apiKeyAvailable,
  quotaExceeded,
  routesLib,
  placesLib,
}: WorkspaceProps) {

  const [originText, setOriginText] = useState('');
  const [destText, setDestText] = useState('');
  const [originPlace, setOriginPlace] = useState<PlaceSelection | null>(null);
  const [destPlace, setDestPlace] = useState<PlaceSelection | null>(null);
  const [stops, setStops] = useState<StopEntry[]>([]);
  const [favorites, setFavorites] = useState<PlaceSelection[]>(() =>
    loadFavoritePlaces()
  );
  const [isFavoritesOpen, setIsFavoritesOpen] = useState(false);
  const [fitNonce, setFitNonce] = useState(0);

  const [rawRoutes, setRawRoutes] = useState<Partial<Record<ApiTravelMode, RawRouteData>>>({});
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [isLoadingRoutes, setIsLoadingRoutes] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeIsQuotaError, setRouteIsQuotaError] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [cacheUsedCount, setCacheUsedCount] = useState(0);
  const [totalCacheCount, setTotalCacheCount] = useState(() => getRouteCacheCount());

  const [rates, setRates] = useState<FareRates>(() => loadStoredRates());
  const [emissionFactors, setEmissionFactors] = useState<EmissionFactors>(() =>
    loadStoredEmissionFactors()
  );
  const [isRatesOpen, setIsRatesOpen] = useState(false);
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);
  const [rightView, setRightView] = useState<RightPanelView>('split');
  const [showTraffic, setShowTraffic] = useState(true);
  const [isChatExpanded, setIsChatExpanded] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hi! Tell me where you are heading (for example, "Compare ways to get from Secunderabad Station to Hitech City on a student budget"), or click Demo Mode to explore 3 preloaded sample commutes right away.',
      timestamp: Date.now(),
    },
  ]);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const lastFetchedTripKeyRef = useRef<string>('');

  const { options, highlights } = useMemo(
    () => buildCommuteComparison(rawRoutes, rates, emissionFactors),
    [rawRoutes, rates, emissionFactors]
  );

  // Keep selectedOptionId valid when options update
  useEffect(() => {
    if (options.length === 0) {
      setSelectedOptionId(null);
      return;
    }
    if (!selectedOptionId || !options.some((o) => o.id === selectedOptionId)) {
      setSelectedOptionId(highlights.greenestId || options[0].id);
    }
  }, [options, highlights.greenestId, selectedOptionId]);

  const handleChangeRates = useCallback((next: FareRates) => {
    setRates(next);
    saveStoredRates(next);
  }, []);

  const handleChangeFactors = useCallback((next: EmissionFactors) => {
    setEmissionFactors(next);
    saveStoredEmissionFactors(next);
  }, []);

  const handleClearCache = useCallback(() => {
    clearRouteCache();
    setTotalCacheCount(0);
    setCacheUsedCount(0);
  }, []);

  const requestGeminiExplanation = useCallback(
    async (
      originLabel: string,
      destLabel: string,
      computedOpts: ComputedCommuteOption[],
      budgetPref: BudgetPreference | null,
      demoFlag: boolean
    ) => {
      try {
        const res = await fetch('/api/explain', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin: originLabel,
            destination: destLabel,
            routeOptions: computedOpts.map((o) => ({
              id: o.id,
              label: o.label,
              apiMode: o.apiMode,
              distanceKm: o.distanceKm,
              durationMin: o.durationMin,
              costRs: o.costRs,
              co2Kg: o.co2Kg,
              co2SavedVsCarKg: o.co2SavedVsCarKg,
              isBetaMode: o.isBetaMode,
              transitStepsSummary: o.transitStepsSummary,
            })),
            budgetPreference: budgetPref || 'BALANCED',
            isDemoMode: demoFlag,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not generate explanation.');
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `explain-${Date.now()}`,
            role: 'assistant',
            content: data.reply,
            timestamp: Date.now(),
            meta: `${originLabel} → ${destLabel}${demoFlag ? ' · Demo sample' : ''}`,
          },
        ]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach Gemini right now.';
        setMessages((prev) => [
          ...prev,
          {
            id: `explain-err-${Date.now()}`,
            role: 'assistant',
            content: msg,
            timestamp: Date.now(),
            isError: true,
          },
        ]);
      }
    },
    []
  );

  const loadDemoScenario = useCallback(
    async (scenario: DemoScenario, explainWithGemini = false, budgetPref: BudgetPreference | null = null) => {
      setIsDemoMode(true);
      setActiveScenarioId(scenario.id);
      setOriginPlace(scenario.origin);
      setDestPlace(scenario.destination);
      setOriginText(scenario.origin.name);
      setDestText(scenario.destination.name);
      setStops([]);
      setFitNonce((n) => n + 1);
      setRouteError(null);
      setRouteIsQuotaError(false);
      setIsLoadingRoutes(false);
      setCacheUsedCount(0);

      const now = Date.now();
      const loaded: Partial<Record<ApiTravelMode, RawRouteData>> = {};
      for (const mode of ALL_API_MODES) {
        loaded[mode] = {
          ...scenario.routes[mode],
          fetchedAt: now,
          source: 'demo',
        };
      }
      setRawRoutes(loaded);

      const built = buildCommuteComparison(loaded, rates, emissionFactors);
      setSelectedOptionId(
        budgetPref === 'FASTEST'
          ? built.highlights.fastestId
          : budgetPref === 'BUDGET'
          ? built.highlights.cheapestId
          : built.highlights.greenestId || 'transit'
      );

      if (explainWithGemini && built.options.length > 0) {
        await requestGeminiExplanation(
          scenario.origin.name,
          scenario.destination.name,
          built.options,
          budgetPref,
          true
        );
      }
    },
    [rates, emissionFactors, requestGeminiExplanation]
  );

  const computeAllModes = useCallback(
    async (
      orig: PlaceSelection,
      dest: PlaceSelection,
      optionsCfg?: {
        explainWithGemini?: boolean;
        budgetPreference?: BudgetPreference | null;
        forceRefresh?: boolean;
        intermediatePlaces?: PlaceSelection[];
      }
    ) => {
      const intermediatePlaces = optionsCfg?.intermediatePlaces || [];
      const intermediateCoords: LatLngPoint[] = intermediatePlaces.map((p) => p.location);
      const midKey = intermediateCoords
        .map((c) => `${c.lat.toFixed(4)},${c.lng.toFixed(4)}`)
        .join(';');
      const tripKey = `${orig.location.lat.toFixed(4)},${orig.location.lng.toFixed(4)}->${midKey}->${dest.location.lat.toFixed(4)},${dest.location.lng.toFixed(4)}`;

      // Immediately zoom/adjust map to the submitted endpoints
      setFitNonce((n) => n + 1);

      if (!optionsCfg?.forceRefresh && lastFetchedTripKeyRef.current === tripKey && Object.keys(rawRoutes).length > 0 && !isDemoMode) {
        return;
      }

      setIsLoadingRoutes(true);
      setRouteError(null);
      setRouteIsQuotaError(false);
      setIsDemoMode(false);
      setActiveScenarioId(null);

      const resultMap: Partial<Record<ApiTravelMode, RawRouteData>> = {};
      let hitsFromCache = 0;
      let sawQuotaFailure = false;
      let lastErrorMsg = '';

      // 1. Check localStorage cache first for every mode (aware of intermediate stops)
      const modesToFetch: ApiTravelMode[] = [];
      for (const mode of ALL_API_MODES) {
        const cached = getCachedRoute(
          orig.location,
          dest.location,
          mode,
          intermediateCoords
        );
        if (cached) {
          resultMap[mode] = cached;
          hitsFromCache++;
        } else {
          modesToFetch.push(mode);
        }
      }

      // 2. Fetch uncached modes via modern Maps JS Routes library
      if (modesToFetch.length > 0) {
        if (!apiKeyAvailable || quotaExceeded || !routesLib) {
          if (hitsFromCache === 0) {
            setIsLoadingRoutes(false);
            setRouteIsQuotaError(quotaExceeded);
            setRouteError(
              quotaExceeded
                ? 'Google Maps quota was reached for today.'
                : 'Google Maps Routes library is still loading or unavailable.'
            );
            return;
          }
        } else {
          await Promise.allSettled(
            modesToFetch.map(async (mode) => {
              try {
                let data: RawRouteData | null = null;

                if (mode === 'TRANSIT' && intermediateCoords.length > 0) {
                  // Chain leg-by-leg for TRANSIT since single-request multi-stop transit is not supported
                  const chain = [orig.location, ...intermediateCoords, dest.location];
                  let totalDist = 0;
                  let totalDur = 0;
                  const combinedPath: LatLngPoint[] = [];
                  const summaries: string[] = [];

                  for (let i = 0; i < chain.length - 1; i++) {
                    const { routes: legRoutes } = await routesLib.Route.computeRoutes({
                      origin: chain[i],
                      destination: chain[i + 1],
                      travelMode: 'TRANSIT',
                      fields: ['path', 'distanceMeters', 'durationMillis', 'legs'],
                    });
                    const legPrimary = legRoutes?.[0];
                    if (!legPrimary) {
                      totalDist = 0;
                      break;
                    }
                    totalDist += legPrimary.distanceMeters ?? 0;
                    totalDur += legPrimary.durationMillis ?? 0;
                    const legPath = normalizePath(legPrimary.path);
                    combinedPath.push(...(i > 0 && legPath.length > 0 ? legPath.slice(1) : legPath));
                    const legSummary = extractTransitSummary(legPrimary);
                    if (legSummary) summaries.push(legSummary);
                  }

                  if (totalDist > 0) {
                    data = {
                      travelMode: 'TRANSIT',
                      distanceMeters: totalDist,
                      durationMillis: totalDur,
                      path: combinedPath,
                      transitStepsSummary:
                        summaries.length > 0
                          ? summaries.slice(0, 2).join(' · ')
                          : undefined,
                      fetchedAt: Date.now(),
                      source: 'live',
                    };
                  }
                } else {
                  const request: google.maps.routes.ComputeRoutesRequest = {
                    origin: orig.location,
                    destination: dest.location,
                    travelMode: mode,
                    fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
                    ...(intermediateCoords.length > 0
                      ? {
                          intermediates: intermediateCoords.map((loc) => ({
                            location: loc,
                          })),
                        }
                      : {}),
                  };
                  const { routes } = await routesLib.Route.computeRoutes(request);
                  const primary = routes?.[0];
                  if (!primary) return;

                  data = {
                    travelMode: mode,
                    distanceMeters: primary.distanceMeters ?? 0,
                    durationMillis: primary.durationMillis ?? 0,
                    path: normalizePath(primary.path),
                    transitStepsSummary:
                      mode === 'TRANSIT' ? extractTransitSummary(primary) : undefined,
                    fetchedAt: Date.now(),
                    source: 'live',
                  };
                }

                if (!data) return;
                resultMap[mode] = data;
                setCachedRoute(
                  orig.location,
                  dest.location,
                  mode,
                  data,
                  intermediateCoords
                );
              } catch (err) {
                if (isQuotaOrAuthError(err)) {
                  sawQuotaFailure = true;
                  emitQuotaExceeded();
                }
                lastErrorMsg =
                  err instanceof Error ? err.message : 'Unable to compute route.';
              }
            })
          );
        }
      }

      setTotalCacheCount(getRouteCacheCount());
      setCacheUsedCount(hitsFromCache);
      setIsLoadingRoutes(false);

      const loadedCount = Object.keys(resultMap).length;
      if (loadedCount === 0) {
        setRawRoutes({});
        setRouteIsQuotaError(sawQuotaFailure);
        setRouteError(
          sawQuotaFailure
            ? 'Google Maps API returned RESOURCE_EXHAUSTED (daily quota reached).'
            : lastErrorMsg || 'No routes were found between those locations.'
        );
        return;
      }

      lastFetchedTripKeyRef.current = tripKey;
      setRawRoutes(resultMap);
      setFitNonce((n) => n + 1);

      const built = buildCommuteComparison(resultMap, rates, emissionFactors);
      const preferredId =
        optionsCfg?.budgetPreference === 'FASTEST'
          ? built.highlights.fastestId
          : optionsCfg?.budgetPreference === 'BUDGET'
          ? built.highlights.cheapestId
          : built.highlights.greenestId || built.options[0]?.id || null;
      setSelectedOptionId(preferredId);

      if (optionsCfg?.explainWithGemini && built.options.length > 0) {
        const destLabel =
          intermediatePlaces.length > 0
            ? `${dest.name} (via ${intermediatePlaces.map((p) => p.name).join(', ')})`
            : dest.name;
        await requestGeminiExplanation(
          orig.name,
          destLabel,
          built.options,
          optionsCfg.budgetPreference || null,
          false
        );
      }
    },
    [
      apiKeyAvailable,
      quotaExceeded,
      routesLib,
      rawRoutes,
      isDemoMode,
      rates,
      emissionFactors,
      requestGeminiExplanation,
    ]
  );

  const resolvePlaceByText = useCallback(
    async (query: string): Promise<PlaceSelection | null> => {
      if (!placesLib || !apiKeyAvailable || quotaExceeded) return null;
      try {
        const token = new placesLib.AutocompleteSessionToken();
        const { suggestions } =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: query,
            sessionToken: token,
            language: 'en',
            region: 'in',
            locationBias: { lat: 17.4239, lng: 78.4738 },
          });

        const first = suggestions?.find((s) => s.placePrediction)?.placePrediction;
        if (!first) return null;

        const place = first.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        if (!place.location) return null;

        return {
          name: place.displayName || first.mainText?.text || query,
          address: place.formattedAddress || first.text.toString(),
          placeId: place.id,
          location: { lat: place.location.lat(), lng: place.location.lng() },
        };
      } catch (err) {
        if (isQuotaOrAuthError(err)) {
          emitQuotaExceeded();
        }
        throw err;
      }
    },
    [placesLib, apiKeyAvailable, quotaExceeded]
  );

  const handleCompareSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();

    const oTrim = originText.trim();
    const dTrim = destText.trim();
    const activeStops = stops.filter((s) => s.text.trim().length > 0 || s.place);
    if (!oTrim || !dTrim) return;

    const allStopsResolved = activeStops.every((s) => Boolean(s.place));
    if (originPlace && destPlace && allStopsResolved) {
      setFitNonce((n) => n + 1);
      await computeAllModes(originPlace, destPlace, {
        explainWithGemini: true,
        budgetPreference: 'BALANCED',
        forceRefresh: true,
        intermediatePlaces: activeStops
          .map((s) => s.place)
          .filter((p): p is PlaceSelection => Boolean(p)),
      });
      return;
    }

    if (!apiKeyAvailable || quotaExceeded) {
      const demoMatch = matchDemoScenario(oTrim, dTrim);
      if (demoMatch) {
        await loadDemoScenario(demoMatch, true, 'BALANCED');
      } else {
        setRouteIsQuotaError(quotaExceeded);
        setRouteError(
          'Live place search is unavailable right now. Please try one of our Demo Mode routes.'
        );
      }
      return;
    }

    setIsLoadingRoutes(true);
    setRouteError(null);
    try {
      const [resolvedOrigin, resolvedDest, ...resolvedStops] = await Promise.all([
        originPlace ? Promise.resolve(originPlace) : resolvePlaceByText(oTrim),
        destPlace ? Promise.resolve(destPlace) : resolvePlaceByText(dTrim),
        ...activeStops.map((stop) =>
          stop.place ? Promise.resolve(stop.place) : resolvePlaceByText(stop.text.trim())
        ),
      ]);

      const validStops = resolvedStops.filter(
        (p): p is PlaceSelection => Boolean(p)
      );

      if (!resolvedOrigin || !resolvedDest || validStops.length !== activeStops.length) {
        setIsLoadingRoutes(false);
        setRouteError(
          'Could not locate one of those places. Try selecting from the autocomplete dropdown or open Demo Mode.'
        );
        return;
      }

      setOriginPlace(resolvedOrigin);
      setDestPlace(resolvedDest);
      setOriginText(resolvedOrigin.name);
      setDestText(resolvedDest.name);
      if (activeStops.length > 0) {
        const resolvedById = new Map<string, PlaceSelection>();
        activeStops.forEach((s, idx) => resolvedById.set(s.id, validStops[idx]));
        setStops((prev) =>
          prev.map((s) => {
            const match = resolvedById.get(s.id);
            return match ? { ...s, place: match, text: match.name } : s;
          })
        );
      }
      setFitNonce((n) => n + 1);
      await computeAllModes(resolvedOrigin, resolvedDest, {
        explainWithGemini: true,
        budgetPreference: 'BALANCED',
        forceRefresh: true,
        intermediatePlaces: validStops,
      });
    } catch (err) {
      setIsLoadingRoutes(false);
      const quota = isQuotaOrAuthError(err);
      if (quota) emitQuotaExceeded();
      setRouteIsQuotaError(quota);
      setRouteError(
        quota
          ? 'Google Maps quota reached while searching places.'
          : 'Could not look up places right now.'
      );
    }
  };

  const handleSwapEndpoints = () => {
    setOriginText(destText);
    setDestText(originText);
    setOriginPlace(destPlace);
    setDestPlace(originPlace);
    setStops((prev) => [...prev].reverse());
    setFitNonce((n) => n + 1);
  };

  const handleAddStop = () => {
    setStops((prev) =>
      prev.length >= MAX_INTERMEDIATE_STOPS
        ? prev
        : [...prev, { id: `stop-${Date.now()}-${prev.length}`, text: '', place: null }]
    );
  };

  const handleToggleFavoriteSlot = async (
    place: PlaceSelection | null,
    textQuery: string,
    onResolved?: (resolved: PlaceSelection) => void
  ) => {
    if (place) {
      setFavorites((prev) => toggleFavoritePlace(prev, place));
      return;
    }
    const trimmed = textQuery.trim();
    if (!trimmed) return;
    try {
      const resolved = await resolvePlaceByText(trimmed);
      if (resolved) {
        onResolved?.(resolved);
        setFavorites((prev) => toggleFavoritePlace(prev, resolved));
      }
    } catch {
      // Ignore quietly if place resolution unavailable
    }
  };

  const handleApplyFavorite = (fav: PlaceSelection) => {
    if (!originPlace && !originText.trim()) {
      setOriginPlace(fav);
      setOriginText(fav.name);
      setFitNonce((n) => n + 1);
      return;
    }
    const emptyStopIndex = stops.findIndex((s) => !s.place && !s.text.trim());
    if (emptyStopIndex !== -1) {
      setStops((prev) =>
        prev.map((s, i) =>
          i === emptyStopIndex ? { ...s, place: fav, text: fav.name } : s
        )
      );
      setFitNonce((n) => n + 1);
      return;
    }
    setDestPlace(fav);
    setDestText(fav.name);
    setFitNonce((n) => n + 1);
  };

  const handleResetTrip = () => {
    setOriginText('');
    setDestText('');
    setOriginPlace(null);
    setDestPlace(null);
    setStops([]);
    setRawRoutes({});
    setRouteError(null);
    setRouteIsQuotaError(false);
    setIsDemoMode(false);
    setActiveScenarioId(null);
    setSelectedOptionId(null);
    setCacheUsedCount(0);
    lastFetchedTripKeyRef.current = '';
  };

  const handleSendChat = useCallback(
    async (text: string) => {
      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: text,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsSendingChat(true);

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history: messages.slice(-6).map((m) => ({
              role: m.role,
              content: m.content,
            })),
            activeOrigin: originPlace?.name || null,
            activeDestination: destPlace?.name || null,
            routeOptions: options.map((o) => ({
              id: o.id,
              label: o.label,
              apiMode: o.apiMode,
              distanceKm: o.distanceKm,
              durationMin: o.durationMin,
              costRs: o.costRs,
              co2Kg: o.co2Kg,
              co2SavedVsCarKg: o.co2SavedVsCarKg,
              isBetaMode: o.isBetaMode,
              transitStepsSummary: o.transitStepsSummary,
            })),
            isDemoMode,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not reach the assistant.');
        }

        if (data.reply) {
          setMessages((prev) => [
            ...prev,
            {
              id: `assistant-${Date.now()}`,
              role: 'assistant',
              content: data.reply,
              timestamp: Date.now(),
            },
          ]);
        }

        if (data.action === 'OPEN_RATES') {
          setIsRatesOpen(true);
          return;
        }

        if (data.action === 'LOAD_DEMO') {
          const scenario =
            DEMO_SCENARIOS.find((s) => s.id === data.demoScenarioId) ||
            DEMO_SCENARIOS[0];
          await loadDemoScenario(scenario, true, data.budgetPreference || null);
          return;
        }

        if (
          data.action === 'COMPARE_ROUTES' &&
          data.originQuery &&
          data.destinationQuery
        ) {
          const budgetPref: BudgetPreference | null = data.budgetPreference || null;

          // If offline/quota exhausted, match demo scenario gracefully
          if (!apiKeyAvailable || quotaExceeded) {
            const demoMatch = matchDemoScenario(
              data.originQuery,
              data.destinationQuery
            );
            if (demoMatch) {
              await loadDemoScenario(demoMatch, true, budgetPref);
            } else {
              setRouteIsQuotaError(quotaExceeded);
              setRouteError(
                'Google Maps API quota is reached. Click Demo Mode to inspect preloaded Hyderabad corridors.'
              );
            }
            return;
          }

          setOriginText(data.originQuery);
          setDestText(data.destinationQuery);
          setIsLoadingRoutes(true);
          setRouteError(null);

          try {
            const [resolvedOrigin, resolvedDest] = await Promise.all([
              resolvePlaceByText(data.originQuery),
              resolvePlaceByText(data.destinationQuery),
            ]);

            if (resolvedOrigin && resolvedDest) {
              setOriginPlace(resolvedOrigin);
              setDestPlace(resolvedDest);
              setOriginText(resolvedOrigin.name);
              setDestText(resolvedDest.name);
              await computeAllModes(resolvedOrigin, resolvedDest, {
                explainWithGemini: true,
                budgetPreference: budgetPref,
                forceRefresh: true,
              });
            } else {
              const demoFallback = matchDemoScenario(
                data.originQuery,
                data.destinationQuery
              );
              if (demoFallback) {
                await loadDemoScenario(demoFallback, true, budgetPref);
              } else {
                setIsLoadingRoutes(false);
                setRouteError(
                  `Could not find exact coordinates for "${data.originQuery}" or "${data.destinationQuery}". Try selecting them from the search inputs.`
                );
              }
            }
          } catch (err) {
            setIsLoadingRoutes(false);
            const quota = isQuotaOrAuthError(err);
            if (quota) emitQuotaExceeded();
            const demoFallback = matchDemoScenario(
              data.originQuery,
              data.destinationQuery
            );
            if (demoFallback) {
              await loadDemoScenario(demoFallback, true, budgetPref);
            } else {
              setRouteIsQuotaError(quota);
              setRouteError(
                quota
                  ? 'Google Maps quota reached. Open Demo Mode to explore preloaded trips.'
                  : 'Unable to resolve those locations right now.'
              );
            }
          }
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to reach Gemini right now.';
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: msg,
            timestamp: Date.now(),
            isError: true,
          },
        ]);
      } finally {
        setIsSendingChat(false);
      }
    },
    [
      messages,
      originPlace,
      destPlace,
      options,
      isDemoMode,
      apiKeyAvailable,
      quotaExceeded,
      loadDemoScenario,
      resolvePlaceByText,
      computeAllModes,
    ]
  );

  const toggleRatesMenu = () => {
    setIsDemoModalOpen(false);
    setIsRatesOpen((prev) => !prev);
  };

  const toggleSampleTripsMenu = () => {
    setIsRatesOpen(false);
    setIsDemoModalOpen((prev) => !prev);
  };

  const resolvedStopPlaces = useMemo(
    () => stops.map((s) => s.place).filter((p): p is PlaceSelection => Boolean(p)),
    [stops]
  );

  const activeLocation = originPlace?.location || { lat: 17.4344, lng: 78.4483 };
  const heroTitle =
    originPlace && destPlace
      ? resolvedStopPlaces.length > 0
        ? `${originPlace.name} → ${resolvedStopPlaces.length} stop${resolvedStopPlaces.length > 1 ? 's' : ''} → ${destPlace.name}`
        : `${originPlace.name} → ${destPlace.name}`
      : 'Greener campus routes';
  const heroSubtitle =
    originPlace && destPlace
      ? isDemoMode
        ? 'Preloaded sample corridor · adjust rates or pick any mode.'
        : 'Live multi-mode comparison across cost, time, and carbon.'
      : 'Compare cost, ETA, and CO₂ across five travel modes.';

  const renderSearchBarCard = (idPrefix: string) => {
    const destMarkerLetter = STOP_LETTERS[1 + stops.length] || String(2 + stops.length);
    return (
      <form
        onSubmit={handleCompareSubmit}
        className="glass-card overflow-visible! p-2.5 w-full min-[861px]:max-w-[404px] pointer-events-auto space-y-2"
      >
        <div className="flex items-start gap-2">
          <div className="flex-1 min-w-0 space-y-1.5">
            <PlaceAutocompleteInput
              id={`${idPrefix}-origin-input`}
              label="Origin"
              placeholder="Origin (e.g., Secunderabad Station)"
              value={originText}
              selectedPlace={originPlace}
              placesLib={placesLib}
              markerLabel="A"
              markerColorClass="bg-[#04121b] border border-white/40"
              disabled={isLoadingRoutes}
              isFavorite={isFavoritePlace(favorites, originPlace)}
              onToggleFavorite={() =>
                void handleToggleFavoriteSlot(originPlace, originText, (resolved) => {
                  setOriginPlace(resolved);
                  setOriginText(resolved.name);
                })
              }
              onChangeText={(text) => {
                setOriginText(text);
                setOriginPlace(null);
              }}
              onSelectPlace={(place) => {
                setOriginPlace(place);
                setOriginText(place.name);
                setFitNonce((n) => n + 1);
              }}
              onClear={() => {
                setOriginText('');
                setOriginPlace(null);
              }}
              onApiError={(msg, isQuota) => {
                if (isQuota) {
                  setRouteIsQuotaError(true);
                  setRouteError(msg);
                }
              }}
            />

            {stops.map((stop, idx) => {
              const letter = STOP_LETTERS[1 + idx] || String(2 + idx);
              return (
                <PlaceAutocompleteInput
                  key={stop.id}
                  id={`${idPrefix}-stop-${stop.id}`}
                  label={`Stop ${letter}`}
                  placeholder={`Add stop ${letter}...`}
                  value={stop.text}
                  selectedPlace={stop.place}
                  placesLib={placesLib}
                  markerLabel={letter}
                  markerColorClass="bg-sky-500 border border-white/40"
                  disabled={isLoadingRoutes}
                  isFavorite={isFavoritePlace(favorites, stop.place)}
                  onToggleFavorite={() =>
                    void handleToggleFavoriteSlot(stop.place, stop.text, (resolved) => {
                      setStops((prev) =>
                        prev.map((s) =>
                          s.id === stop.id ? { ...s, place: resolved, text: resolved.name } : s
                        )
                      );
                    })
                  }
                  onRemoveStop={() => {
                    setStops((prev) => prev.filter((s) => s.id !== stop.id));
                    setFitNonce((n) => n + 1);
                  }}
                  onChangeText={(text) => {
                    setStops((prev) =>
                      prev.map((s) =>
                        s.id === stop.id ? { ...s, text, place: null } : s
                      )
                    );
                  }}
                  onSelectPlace={(place) => {
                    setStops((prev) =>
                      prev.map((s) =>
                        s.id === stop.id ? { ...s, place, text: place.name } : s
                      )
                    );
                    setFitNonce((n) => n + 1);
                  }}
                  onClear={() => {
                    setStops((prev) =>
                      prev.map((s) =>
                        s.id === stop.id ? { ...s, text: '', place: null } : s
                      )
                    );
                  }}
                  onApiError={(msg, isQuota) => {
                    if (isQuota) {
                      setRouteIsQuotaError(true);
                      setRouteError(msg);
                    }
                  }}
                />
              );
            })}

            <PlaceAutocompleteInput
              id={`${idPrefix}-destination-input`}
              label="Destination"
              placeholder="Destination (e.g., Hitech City)"
              value={destText}
              selectedPlace={destPlace}
              placesLib={placesLib}
              markerLabel={destMarkerLetter}
              markerColorClass="bg-emerald-500 border border-white/40"
              disabled={isLoadingRoutes}
              isFavorite={isFavoritePlace(favorites, destPlace)}
              onToggleFavorite={() =>
                void handleToggleFavoriteSlot(destPlace, destText, (resolved) => {
                  setDestPlace(resolved);
                  setDestText(resolved.name);
                })
              }
              onChangeText={(text) => {
                setDestText(text);
                setDestPlace(null);
              }}
              onSelectPlace={(place) => {
                setDestPlace(place);
                setDestText(place.name);
                setFitNonce((n) => n + 1);
              }}
              onClear={() => {
                setDestText('');
                setDestPlace(null);
              }}
              onApiError={(msg, isQuota) => {
                if (isQuota) {
                  setRouteIsQuotaError(true);
                  setRouteError(msg);
                }
              }}
            />
          </div>

          <div className="flex flex-col gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleSwapEndpoints}
              className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-white/20 bg-white/12 text-white hover:bg-white/22 transition-colors"
              aria-label="Swap origin and destination"
              title="Swap origin and destination"
            >
              <ArrowUpDown className="h-4 w-4" strokeWidth={2} />
            </button>
            <button
              type="submit"
              disabled={isLoadingRoutes || !originText.trim() || !destText.trim()}
              className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-white/30 bg-white/24 text-white hover:bg-white/34 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              aria-label="Compare routes"
              title="Compare routes"
            >
              <Search className="h-4 w-4" strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Compact multi-stop & favorites toolbar */}
        <div className="flex items-center justify-between gap-2 pt-0.5 px-0.5">
          {stops.length < MAX_INTERMEDIATE_STOPS ? (
            <button
              type="button"
              onClick={handleAddStop}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-medium text-white/80 hover:text-white hover:bg-white/12 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
              <span>Add stop</span>
            </button>
          ) : (
            <span className="px-2 text-[11px] text-white/55">Max stops added</span>
          )}

          <button
            type="button"
            onClick={() => setIsFavoritesOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-medium transition-colors ${
              isFavoritesOpen || favorites.length > 0
                ? 'text-amber-200 hover:bg-white/12'
                : 'text-white/65 hover:text-white hover:bg-white/12'
            }`}
            aria-expanded={isFavoritesOpen}
          >
            <Star
              className="h-3.5 w-3.5"
              strokeWidth={1.9}
              fill={favorites.length > 0 ? 'currentColor' : 'none'}
            />
            <span className="tabular-nums">
              Favorites{favorites.length > 0 ? ` (${favorites.length})` : ''}
            </span>
          </button>
        </div>

        {/* Saved Favorites quick-pick strip */}
        {isFavoritesOpen && (
          <div className="border-t border-white/14 pt-2 space-y-1.5">
            {favorites.length === 0 ? (
              <p className="px-1.5 text-[11px] text-white/60">
                Tap the star icon inside any location box to save favorites here.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {favorites.map((fav) => (
                  <div
                    key={getPlaceKey(fav)}
                    className="inline-flex items-center gap-1 rounded-full border border-white/18 bg-white/10 pl-2.5 pr-1 py-1 text-[11px] text-white"
                  >
                    <button
                      type="button"
                      onClick={() => handleApplyFavorite(fav)}
                      className="inline-flex items-center gap-1 hover:text-amber-200 transition-colors max-w-[150px]"
                      title={`Use ${fav.name}`}
                    >
                      <Star
                        className="h-3 w-3 text-amber-300 shrink-0"
                        strokeWidth={1.9}
                        fill="currentColor"
                      />
                      <span className="truncate">{fav.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFavorites((prev) => toggleFavoritePlace(prev, fav))}
                      className="rounded-full p-0.5 text-white/55 hover:bg-white/15 hover:text-white transition-colors"
                      aria-label={`Remove ${fav.name} from favorites`}
                    >
                      <X className="h-3 w-3" strokeWidth={2} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </form>
    );
  };

  const sidebarItems = [
    {
      id: 'split',
      label: 'Overview',
      icon: LayoutGrid,
      active: rightView === 'split' && !isRatesOpen && !isDemoModalOpen,
      onClick: () => {
        setIsRatesOpen(false);
        setIsDemoModalOpen(false);
        setRightView('split');
      },
    },
    {
      id: 'routes',
      label: 'Routes',
      icon: Route,
      active: rightView === 'routes' && !isRatesOpen && !isDemoModalOpen,
      onClick: () => {
        setIsRatesOpen(false);
        setIsDemoModalOpen(false);
        setRightView('routes');
      },
    },
    {
      id: 'chat',
      label: 'Chat',
      icon: MessageSquare,
      active: rightView === 'chat' && !isRatesOpen && !isDemoModalOpen,
      onClick: () => {
        setIsRatesOpen(false);
        setIsDemoModalOpen(false);
        setRightView('chat');
      },
    },
    {
      id: 'rates',
      label: 'Rates',
      icon: SlidersHorizontal,
      active: isRatesOpen,
      onClick: toggleRatesMenu,
    },
    {
      id: 'demo',
      label: 'Sample Trips',
      icon: Compass,
      active: isDemoModalOpen,
      onClick: toggleSampleTripsMenu,
    },
    {
      id: 'traffic',
      label: showTraffic ? 'Hide traffic layer' : 'Show traffic layer',
      icon: Activity,
      active: showTraffic,
      onClick: () => setShowTraffic((prev) => !prev),
    },
  ];

  return (
    <div className="relative flex flex-col min-[861px]:block min-h-screen min-[861px]:h-screen w-full overflow-x-hidden min-[861px]:overflow-hidden bg-[#04121b] text-white pb-24 min-[861px]:pb-0">
      {/* Case A: Mandatory Demo Key Quota Banner */}
      {quotaExceeded && (
        <div className="glass-warn border-x-0 border-t-0 px-4 py-2 text-[12px] md:text-[13px] font-medium text-center fixed top-0 left-0 right-0 z-50">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-white hover:text-white/80"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.{' '}
            <button
              type="button"
              onClick={toggleSampleTripsMenu}
              className="ml-2 underline font-semibold text-emerald-200 hover:text-white"
            >
              Open Demo Mode
            </button>
          </span>
        </div>
      )}

      {/* Single Live Interactive Google Map Stage (full-bleed on desktop, crisp hero block on mobile) */}
      <div
        className={`max-[860px]:order-3 max-[860px]:mx-3 max-[860px]:mt-3 max-[860px]:h-[290px] max-[860px]:rounded-2xl max-[860px]:overflow-hidden max-[860px]:border max-[860px]:border-white/15 relative z-0 min-[861px]:fixed min-[861px]:inset-0 min-[861px]:h-screen min-[861px]:w-screen ${
          quotaExceeded ? 'max-[860px]:mt-3' : ''
        }`}
        aria-label="Interactive commute map"
      >
        <CommuteMap
          apiKeyAvailable={apiKeyAvailable}
          quotaExceeded={quotaExceeded}
          isDemoMode={isDemoMode}
          origin={originPlace}
          stops={resolvedStopPlaces}
          destination={destPlace}
          options={options}
          selectedOptionId={selectedOptionId}
          onSelectOption={(id) => setSelectedOptionId(id)}
          onOpenDemoMode={toggleSampleTripsMenu}
          showTraffic={showTraffic}
          fitNonce={fitNonce}
        />
      </div>

      {/* Left Glass Icon Sidebar (Desktop floating vertical pill / Mobile bottom dock) */}
      <nav
        aria-label="Workspace navigation"
        className="glass-sidebar enter-sidebar fixed z-40 bottom-3 left-3 right-3 h-[62px] flex flex-row items-center justify-around px-2 min-[861px]:bottom-auto min-[861px]:right-auto min-[861px]:left-4 min-[861px]:top-1/2 min-[861px]:-translate-y-1/2 min-[861px]:h-auto min-[861px]:w-[70px] min-[861px]:flex-col min-[861px]:justify-center min-[861px]:gap-1.5 min-[861px]:py-3 min-[861px]:px-0"
      >
        {sidebarItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              title={item.label}
              aria-label={item.label}
              aria-pressed={item.active}
              className={`sidebar-icon-btn relative flex h-11 w-11 items-center justify-center rounded-2xl ${
                item.active ? 'sidebar-icon-btn-active' : ''
              }`}
            >
              {item.active && (
                <span
                  className="sidebar-active-pip hidden min-[861px]:block absolute -left-[12px] top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
              )}
              <Icon className="h-5 w-5" strokeWidth={1.8} />
            </button>
          );
        })}
      </nav>

      {/* Floating Top Header (pointer-events-none wrapper so map stays interactive underneath) */}
      <header
        className={`enter-header max-[860px]:order-1 relative z-30 flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 min-[861px]:fixed min-[861px]:left-[100px] min-[861px]:right-4 min-[861px]:px-0 pointer-events-none ${
          quotaExceeded ? 'pt-12 min-[861px]:top-12 min-[861px]:pt-0' : 'pt-4 min-[861px]:top-4 min-[861px]:pt-0'
        }`}
      >
        <div className="flex items-center min-w-0 pointer-events-auto">
          <img
            src="/assets/aistudio/Gemini_Generated_Image_79d74d5e.png"
            alt="EcoStride"
            className="h-9 sm:h-11 w-auto object-contain select-none bg-transparent drop-shadow-[0_2px_10px_rgba(4,18,27,0.65)]"
            draggable={false}
          />
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 pointer-events-auto">
          <button
            type="button"
            onClick={toggleSampleTripsMenu}
            title="Demo Mode · Sample Trips"
            aria-label="Open Demo Mode sample trips"
            aria-expanded={isDemoModalOpen}
            className={`glass-tool-btn enter-tool max-[640px]:!h-10 max-[640px]:!w-10 inline-flex items-center justify-center ${
              isDemoModalOpen ? 'glass-tool-btn-active' : ''
            }`}
          >
            <Compass className="h-4.5 w-4.5 sm:h-5 sm:w-5" strokeWidth={1.85} />
          </button>

          <button
            type="button"
            onClick={toggleRatesMenu}
            title="Rates & CO₂ Factors"
            aria-label="Open Rates and CO2 Factors"
            aria-expanded={isRatesOpen}
            className={`glass-tool-btn enter-tool max-[640px]:!h-10 max-[640px]:!w-10 inline-flex items-center justify-center ${
              isRatesOpen ? 'glass-tool-btn-active' : ''
            }`}
          >
            <SlidersHorizontal className="h-4.5 w-4.5 sm:h-5 sm:w-5" strokeWidth={1.85} />
          </button>

          <button
            type="button"
            onClick={handleResetTrip}
            title="Reset Trip"
            aria-label="Reset current trip"
            className="glass-tool-btn enter-tool max-[640px]:!h-10 max-[640px]:!w-10 inline-flex items-center justify-center"
          >
            <RotateCcw className="h-4.5 w-4.5 sm:h-5 sm:w-5" strokeWidth={1.85} />
          </button>
        </div>
      </header>

      {/* Upper-left Compact Hero Area + Search Bar */}
      <section
        aria-label="Route search and environment"
        className={`max-[860px]:order-2 relative z-30 px-3 pt-4 space-y-3 min-[861px]:fixed min-[861px]:left-[100px] min-[861px]:px-0 min-[861px]:pt-0 min-[861px]:max-w-[440px] pointer-events-none ${
          quotaExceeded ? 'min-[861px]:top-[118px]' : 'min-[861px]:top-[78px]'
        }`}
      >
        <div className="space-y-2 pointer-events-auto">
          <EnvironmentTag location={activeLocation} />
          <div className="enter-headline max-w-[420px]">
            <h1 className="text-[28px] sm:text-[32px] leading-[1.08] font-medium tracking-[-0.02em] text-white">
              {heroTitle}
            </h1>
            <p className="mt-1 text-[13px] leading-snug text-white/75">
              {heroSubtitle}
            </p>
          </div>
        </div>

        <div className="relative z-40">
          {renderSearchBarCard('commute')}
        </div>
      </section>

      {/* Bottom Strip: CO₂ Comparison Wave Chart (only when routes exist) */}
      {options.length > 0 && (
        <section
          aria-label="CO2 comparison chart"
          className="max-[860px]:order-4 relative z-20 px-3 mt-4 min-[861px]:mt-0 min-[861px]:px-0 min-[861px]:fixed min-[861px]:left-[100px] min-[861px]:right-[392px] min-[861px]:bottom-4"
        >
          <EmissionsWaveChart
            options={options}
            selectedOptionId={selectedOptionId}
            onSelectOption={(id) => setSelectedOptionId(id)}
          />
        </section>
      )}

      {/* Right Floating Rail: Taller Live Routes Panel + Compact Rectangular Commute Assistant Bar */}
      <aside
        aria-label="Route comparison and assistant"
        className={`max-[860px]:order-5 relative z-20 px-3 mt-4 flex flex-col min-[861px]:mt-0 min-[861px]:px-0 min-[861px]:fixed min-[861px]:right-4 min-[861px]:bottom-4 min-[861px]:w-[360px] ${
          isChatExpanded || rightView === 'chat' ? 'gap-4' : 'gap-3'
        } ${
          quotaExceeded ? 'min-[861px]:top-[118px]' : 'min-[861px]:top-[82px]'
        }`}
      >
        {/* Route Comparison Panel */}
        <div
          className={`${
            rightView === 'chat'
              ? 'min-[861px]:hidden'
              : rightView === 'routes' || !isChatExpanded
              ? 'min-[861px]:flex-1 min-[861px]:min-h-0 min-[861px]:overflow-y-auto custom-scroll min-[861px]:pr-0.5'
              : 'min-[861px]:max-h-[48%] min-[861px]:overflow-y-auto custom-scroll min-[861px]:pr-0.5'
          }`}
        >
          <RouteComparisonPanel
            options={options}
            highlights={highlights}
            selectedOptionId={selectedOptionId}
            onSelectOption={(id) => setSelectedOptionId(id)}
            isLoading={isLoadingRoutes}
            errorMessage={routeError}
            isQuotaError={routeIsQuotaError}
            isDemoMode={isDemoMode}
            cacheUsedCount={cacheUsedCount}
            demoScenarios={DEMO_SCENARIOS}
            onLoadDemoScenario={(scenarioId) => {
              const found = DEMO_SCENARIOS.find((s) => s.id === scenarioId);
              if (found) void loadDemoScenario(found, true, 'BALANCED');
            }}
            onOpenDemoMode={toggleSampleTripsMenu}
            onOpenRates={toggleRatesMenu}
          />
        </div>

        {/* Gemini Chatbot (compact rectangular bar when collapsed) */}
        <div
          className={`flex flex-col ${
            rightView === 'routes'
              ? 'min-[861px]:hidden'
              : rightView === 'chat' || isChatExpanded
              ? 'min-h-[300px] min-[861px]:min-h-[260px] min-[861px]:flex-1'
              : 'shrink-0'
          }`}
        >
          <ChatPanel
            messages={messages}
            isSending={isSendingChat}
            onSendMessage={handleSendChat}
            hasRoutes={options.length > 0}
            isExpanded={isChatExpanded}
            onToggleExpand={setIsChatExpanded}
            forceExpanded={rightView === 'chat'}
          />
        </div>
      </aside>

      {/* Editable Rates & Emission Factors Drawer */}
      <RatesDrawer
        isOpen={isRatesOpen}
        onClose={() => setIsRatesOpen(false)}
        rates={rates}
        onChangeRates={handleChangeRates}
        emissionFactors={emissionFactors}
        onChangeFactors={handleChangeFactors}
        cacheCount={totalCacheCount}
        onClearCache={handleClearCache}
      />

      {/* Demo Mode Sample Trips Modal */}
      <DemoModeModal
        isOpen={isDemoModalOpen}
        onClose={() => setIsDemoModalOpen(false)}
        scenarios={DEMO_SCENARIOS}
        activeScenarioId={activeScenarioId}
        onSelectScenario={(scenario) => {
          void loadDemoScenario(scenario, true, 'BALANCED');
        }}
      />
    </div>
  );
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [mapsLibs, setMapsLibs] = useState<{
    routesLib: google.maps.RoutesLibrary | null;
    placesLib: google.maps.PlacesLibrary | null;
  }>({ routesLib: null, placesLib: null });

  const handleLibraries = useCallback(
    (libs: {
      routesLib: google.maps.RoutesLibrary | null;
      placesLib: google.maps.PlacesLibrary | null;
    }) => {
      setMapsLibs((prev) =>
        prev.routesLib === libs.routesLib && prev.placesLib === libs.placesLib
          ? prev
          : libs
      );
    },
    []
  );

  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  if (!MAPS_API_KEY) {
    return (
      <CommuteWorkspace
        apiKeyAvailable={false}
        quotaExceeded={quotaExceeded}
        routesLib={null}
        placesLib={null}
      />
    );
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['places', 'routes', 'marker']}
      language="en"
      region="IN"
    >
      <MapsLibrariesBridge onLibraries={handleLibraries} />
      <CommuteWorkspace
        apiKeyAvailable={true}
        quotaExceeded={quotaExceeded}
        routesLib={mapsLibs.routesLib}
        placesLib={mapsLibs.placesLib}
      />
    </APIProvider>
  );
}
