import React, { useEffect, useMemo, useRef } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  ComputedCommuteOption,
  LatLngPoint,
  PlaceSelection,
} from '../types/commute';

interface CommuteMapProps {
  apiKeyAvailable: boolean;
  quotaExceeded: boolean;
  isDemoMode: boolean;
  origin: PlaceSelection | null;
  stops: PlaceSelection[];
  destination: PlaceSelection | null;
  options: ComputedCommuteOption[];
  selectedOptionId: string | null;
  onSelectOption: (id: string) => void;
  onOpenDemoMode: () => void;
  showTraffic: boolean;
  fitNonce: number;
}

const DEFAULT_CENTER: LatLngPoint = { lat: 17.4344, lng: 78.4483 };
const MARKER_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function getMarkerLetter(index: number): string {
  return MARKER_LETTERS[index] || String(index + 1);
}

function MapDetailsController({
  showTraffic,
}: {
  showTraffic: boolean;
}) {
  const map = useMap();
  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);

  useEffect(() => {
    if (!map) return;

    // Flat 2D roadmap + native Street View Pegman icon centered in clear open map area
    try {
      if (map.getMapTypeId() !== 'roadmap') {
        map.setMapTypeId('roadmap');
      }
      map.setTilt(0);
      map.setHeading(0);
      map.setOptions({
        streetViewControl: true,
        streetViewControlOptions: {
          position: google.maps.ControlPosition.TOP_CENTER,
        },
        zoomControl: false,
        mapTypeControl: false,
        fullscreenControl: false,
      });
    } catch {
      // Ignore if map options aren't ready yet
    }

    if (showTraffic) {
      if (!trafficLayerRef.current) {
        trafficLayerRef.current = new google.maps.TrafficLayer();
      }
      trafficLayerRef.current.setMap(map);
    } else if (trafficLayerRef.current) {
      trafficLayerRef.current.setMap(null);
    }

    return () => {
      if (trafficLayerRef.current) {
        trafficLayerRef.current.setMap(null);
      }
    };
  }, [map, showTraffic]);

  return null;
}

function RoutePolylinesOverlay({
  options,
  selectedOptionId,
  origin,
  stops,
  destination,
  onSelectOption,
  fitNonce,
}: {
  options: ComputedCommuteOption[];
  selectedOptionId: string | null;
  origin: PlaceSelection | null;
  stops: PlaceSelection[];
  destination: PlaceSelection | null;
  onSelectOption: (id: string) => void;
  fitNonce: number;
}) {
  const map = useMap();
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const onSelectRef = useRef(onSelectOption);
  const lastFitKeyRef = useRef<string>('');

  useEffect(() => {
    onSelectRef.current = onSelectOption;
  });

  const routeLinesKey = useMemo(() => {
    return options
      .map((o) => `${o.id}:${o.path.length}:${o.color}`)
      .join('|');
  }, [options]);

  useEffect(() => {
    if (!map) return;

    polylinesRef.current.forEach((p) => {
      google.maps.event.clearInstanceListeners(p);
      p.setMap(null);
    });
    polylinesRef.current = [];

    const byApiMode: Record<string, ComputedCommuteOption> = {};
    for (const opt of options) {
      if (!opt.path || opt.path.length < 2) continue;
      if (!byApiMode[opt.apiMode] || opt.id === selectedOptionId) {
        byApiMode[opt.apiMode] = opt;
      }
    }

    const deduped = Object.values(byApiMode);
    const ordered = [...deduped].sort((a, b) => {
      const aSelected = a.id === selectedOptionId ? 1 : 0;
      const bSelected = b.id === selectedOptionId ? 1 : 0;
      return aSelected - bSelected;
    });

    for (const opt of ordered) {
      const isSelected = opt.id === selectedOptionId;
      const isWalking = opt.apiMode === 'WALKING';

      const line = new google.maps.Polyline({
        path: opt.path,
        geodesic: true,
        strokeColor: opt.color,
        strokeOpacity: isWalking ? 0 : isSelected ? 0.98 : 0.45,
        strokeWeight: isSelected ? 6.5 : 3.5,
        zIndex: isSelected ? 20 : 5,
        clickable: true,
        map,
        ...(isWalking
          ? {
              icons: [
                {
                  icon: {
                    path: 'M 0,-1 0,1',
                    strokeOpacity: isSelected ? 0.98 : 0.52,
                    strokeColor: opt.color,
                    scale: isSelected ? 3.8 : 2.6,
                  },
                  offset: '0',
                  repeat: '12px',
                },
              ],
            }
          : {}),
      });

      line.addListener('click', () => {
        onSelectRef.current(opt.id);
      });

      polylinesRef.current.push(line);
    }

    return () => {
      polylinesRef.current.forEach((p) => {
        google.maps.event.clearInstanceListeners(p);
        p.setMap(null);
      });
      polylinesRef.current = [];
    };
  }, [map, options, routeLinesKey, selectedOptionId]);

  useEffect(() => {
    if (!map) return;

    const waypoints = [origin, ...stops, destination].filter(
      (p): p is PlaceSelection => Boolean(p)
    );
    if (waypoints.length === 0 && options.length === 0) return;

    const fitKey = [
      `n:${fitNonce}`,
      waypoints.map((w) => `${w.location.lat.toFixed(4)},${w.location.lng.toFixed(4)}`).join(';'),
      options.length > 0 ? `routes:${options.length}:${routeLinesKey}` : 'noRoutes',
    ].join('|');

    if (lastFitKeyRef.current === fitKey) return;
    lastFitKeyRef.current = fitKey;

    const bounds = new google.maps.LatLngBounds();
    let count = 0;
    let firstPt: LatLngPoint | null = null;
    let allSame = true;

    const addPoint = (pt: LatLngPoint) => {
      bounds.extend(pt);
      count++;
      if (!firstPt) {
        firstPt = pt;
      } else if (
        Math.abs(pt.lat - firstPt.lat) > 0.0002 ||
        Math.abs(pt.lng - firstPt.lng) > 0.0002
      ) {
        allSame = false;
      }
    };

    waypoints.forEach((w) => addPoint(w.location));
    options.forEach((o) => o.path.forEach(addPoint));

    if (count === 0) return;

    const fit = () => {
      try {
        map.setTilt(0);
        if (allSame && firstPt) {
          map.panTo(firstPt);
          map.setZoom(15);
          return;
        }
        const isDesktop = typeof window !== 'undefined' && window.innerWidth > 860;
        const bottomPad = options.length > 0 ? 225 : 80;
        const topPad = isDesktop ? (stops.length > 0 ? 150 : 120) : 44;
        const leftPad = isDesktop ? (stops.length > 0 ? 490 : 450) : 32;
        const rightPad = isDesktop ? 400 : 32;

        // If viewport is narrower than left+right padding, fall back to balanced padding
        const safeWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const padding =
          isDesktop && safeWidth - leftPad - rightPad > 180
            ? { top: topPad, right: rightPad, bottom: bottomPad, left: leftPad }
            : isDesktop
            ? { top: 150, right: 390, bottom: bottomPad, left: 105 }
            : { top: 44, right: 32, bottom: 44, left: 32 };

        map.fitBounds(bounds, padding);
      } catch {
        // Ignore transient map fit errors
      }
    };

    fit();
    const timer = window.setTimeout(fit, 160);
    return () => window.clearTimeout(timer);
  }, [map, origin, stops, destination, options, routeLinesKey, fitNonce]);

  return null;
}

function SchematicFallbackMap({
  origin,
  stops,
  destination,
  options,
  selectedOptionId,
  onSelectOption,
  reasonMessage,
  onOpenDemoMode,
  isDemoMode,
}: {
  origin: PlaceSelection | null;
  stops: PlaceSelection[];
  destination: PlaceSelection | null;
  options: ComputedCommuteOption[];
  selectedOptionId: string | null;
  onSelectOption: (id: string) => void;
  reasonMessage: string;
  onOpenDemoMode: () => void;
  isDemoMode: boolean;
}) {
  const projected = useMemo(() => {
    const orderedStops = [
      origin ? { place: origin, role: 'origin' as const } : null,
      ...stops.map((s) => ({ place: s, role: 'stop' as const })),
      destination ? { place: destination, role: 'dest' as const } : null,
    ].filter((x): x is { place: PlaceSelection; role: 'origin' | 'stop' | 'dest' } => Boolean(x));

    const allPoints: LatLngPoint[] = [];
    orderedStops.forEach((w) => allPoints.push(w.place.location));
    options.forEach((o) => o.path.forEach((pt) => allPoints.push(pt)));

    if (allPoints.length === 0) return null;

    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;
    for (const p of allPoints) {
      if (p.lat < minLat) minLat = p.lat;
      if (p.lat > maxLat) maxLat = p.lat;
      if (p.lng < minLng) minLng = p.lng;
      if (p.lng > maxLng) maxLng = p.lng;
    }

    const latSpan = Math.max(0.02, maxLat - minLat);
    const lngSpan = Math.max(0.02, maxLng - minLng);
    const width = 1280;
    const height = 800;
    const padX = 240;
    const padY = 180;

    const project = (pt: LatLngPoint) => ({
      x: padX + ((pt.lng - minLng) / lngSpan) * (width - padX * 2),
      y: height - padY - ((pt.lat - minLat) / latSpan) * (height - padY * 2),
    });

    const byApiMode: Record<string, ComputedCommuteOption> = {};
    for (const opt of options) {
      if (!opt.path || opt.path.length < 2) continue;
      if (!byApiMode[opt.apiMode] || opt.id === selectedOptionId) {
        byApiMode[opt.apiMode] = opt;
      }
    }

    const lines = Object.values(byApiMode).sort(
      (a, b) => (a.id === selectedOptionId ? 1 : 0) - (b.id === selectedOptionId ? 1 : 0)
    );

    return {
      markers: orderedStops.map((item, idx) => ({
        ...item,
        label: getMarkerLetter(idx),
        pt: project(item.place.location),
      })),
      lines: lines.map((opt) => ({
        opt,
        points: opt.path.map(project).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
      })),
    };
  }, [origin, stops, destination, options, selectedOptionId]);

  return (
    <div className="relative h-full w-full bg-[#04121b] overflow-hidden">
      <svg
        className="h-full w-full"
        viewBox="0 0 1280 800"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Schematic dark route corridor map"
      >
        <defs>
          <radialGradient id="tealGlow" cx="38%" cy="48%" r="62%">
            <stop offset="0%" stopColor="#0f3d4e" stopOpacity="0.65" />
            <stop offset="55%" stopColor="#082433" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#04121b" stopOpacity="1" />
          </radialGradient>
          <pattern id="darkGrid" width="56" height="56" patternUnits="userSpaceOnUse">
            <path d="M 56 0 L 0 0 0 56" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1280" height="800" fill="url(#tealGlow)" />
        <rect width="1280" height="800" fill="url(#darkGrid)" />

        {projected &&
          projected.lines.map(({ opt, points }) => {
            const isSelected = opt.id === selectedOptionId;
            return (
              <polyline
                key={opt.id}
                points={points}
                fill="none"
                stroke={opt.color}
                strokeWidth={isSelected ? 7 : 3.5}
                strokeOpacity={isSelected ? 0.96 : 0.4}
                strokeDasharray={opt.apiMode === 'WALKING' ? '8 8' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="cursor-pointer transition-opacity"
                onClick={() => onSelectOption(opt.id)}
              />
            );
          })}

        {projected?.markers.map((m, idx) => (
          <g key={`${m.role}-${idx}`} transform={`translate(${m.pt.x}, ${m.pt.y})`}>
            <circle
              r="15"
              fill={
                m.role === 'dest'
                  ? '#10b981'
                  : m.role === 'stop'
                  ? '#0ea5e9'
                  : '#04121b'
              }
              stroke="#ffffff"
              strokeWidth="3"
            />
            <text
              textAnchor="middle"
              dy="5"
              fill="#ffffff"
              fontSize="13"
              fontWeight="600"
              fontFamily="Inter, sans-serif"
            >
              {m.label}
            </text>
          </g>
        ))}
      </svg>

      {!isDemoMode && (
        <div className="glass-card absolute bottom-4 left-4 max-w-sm px-4 py-3 flex items-center justify-between gap-3">
          <span className="text-xs text-white/85">{reasonMessage}</span>
          <button
            type="button"
            onClick={onOpenDemoMode}
            className="glass-chip text-xs font-medium shrink-0 hover:bg-white/25"
          >
            Demo Mode
          </button>
        </div>
      )}
    </div>
  );
}

export function CommuteMap({
  apiKeyAvailable,
  quotaExceeded,
  isDemoMode,
  origin,
  stops,
  destination,
  options,
  selectedOptionId,
  onSelectOption,
  onOpenDemoMode,
  showTraffic,
  fitNonce,
}: CommuteMapProps) {
  const showFallback = !apiKeyAvailable || quotaExceeded;

  const markerList = useMemo(() => {
    const items: Array<{ place: PlaceSelection; role: 'origin' | 'stop' | 'dest'; label: string }> = [];
    if (origin) items.push({ place: origin, role: 'origin', label: 'A' });
    stops.forEach((s, idx) => {
      items.push({ place: s, role: 'stop', label: getMarkerLetter(idx + 1) });
    });
    if (destination) {
      items.push({
        place: destination,
        role: 'dest',
        label: getMarkerLetter((origin ? 1 : 0) + stops.length),
      });
    }
    return items;
  }, [origin, stops, destination]);

  return (
    <div className="relative h-full w-full bg-[#04121b] overflow-hidden">
      <div className={`h-full w-full ${showFallback ? '' : 'map-dark-filter'}`}>
        {showFallback ? (
          <SchematicFallbackMap
            origin={origin}
            stops={stops}
            destination={destination}
            options={options}
            selectedOptionId={selectedOptionId}
            onSelectOption={onSelectOption}
            reasonMessage={
              quotaExceeded
                ? 'Maps quota reached. Switch to Demo Mode.'
                : 'Map key unavailable.'
            }
            onOpenDemoMode={onOpenDemoMode}
            isDemoMode={isDemoMode}
          />
        ) : (
          <GoogleMap
            className="h-full w-full"
            defaultCenter={DEFAULT_CENTER}
            defaultZoom={13}
            defaultTilt={0}
            defaultHeading={0}
            mapTypeId="roadmap"
            colorScheme="DARK"
            mapId="DEMO_MAP_ID"
            gestureHandling="greedy"
            disableDefaultUI={true}
            zoomControl={false}
            mapTypeControl={false}
            streetViewControl={true}
            fullscreenControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          >
            <MapDetailsController showTraffic={showTraffic} />

            <RoutePolylinesOverlay
              options={options}
              selectedOptionId={selectedOptionId}
              origin={origin}
              stops={stops}
              destination={destination}
              onSelectOption={onSelectOption}
              fitNonce={fitNonce}
            />

            {markerList.map((m, idx) => (
              <AdvancedMarker
                key={`${m.role}-${idx}-${m.place.location.lat.toFixed(4)}`}
                position={m.place.location}
                title={`${
                  m.role === 'origin'
                    ? 'Origin'
                    : m.role === 'dest'
                    ? 'Destination'
                    : `Stop ${m.label}`
                }: ${m.place.name}`}
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white ring-2 ring-white ${
                    m.role === 'dest'
                      ? 'bg-emerald-500'
                      : m.role === 'stop'
                      ? 'bg-sky-500'
                      : 'bg-[#04121b]'
                  }`}
                >
                  {m.label}
                </div>
              </AdvancedMarker>
            ))}
          </GoogleMap>
        )}
      </div>

      {/* Exact pointer-events: none stage vignette over full-bleed map */}
      <div className="map-stage-vignette absolute inset-0 z-[2]" aria-hidden="true" />
    </div>
  );
}
