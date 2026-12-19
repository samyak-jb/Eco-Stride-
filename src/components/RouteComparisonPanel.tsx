import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bike,
  Bus,
  Car,
  Clock,
  Footprints,
  Gauge,
  Leaf,
  Zap,
} from 'lucide-react';
import {
  CommuteHighlights,
  CommuteOptionId,
  ComputedCommuteOption,
  DemoScenario,
} from '../types/commute';
import { formatCo2, formatCurrency, formatDuration } from '../lib/emissions';

interface RouteComparisonPanelProps {
  options: ComputedCommuteOption[];
  highlights: CommuteHighlights;
  selectedOptionId: string | null;
  onSelectOption: (id: string) => void;
  isLoading: boolean;
  errorMessage: string | null;
  isQuotaError: boolean;
  isDemoMode: boolean;
  cacheUsedCount: number;
  demoScenarios: DemoScenario[];
  onLoadDemoScenario: (scenarioId: string) => void;
  onOpenDemoMode: () => void;
  onOpenRates: () => void;
}

function ModeIcon({ id, className }: { id: CommuteOptionId; className?: string }) {
  switch (id) {
    case 'transit':
      return <Bus className={className} strokeWidth={1.8} />;
    case 'motorcycle':
    case 'scooter':
      return <Gauge className={className} strokeWidth={1.8} />;
    case 'bicycle':
      return <Bike className={className} strokeWidth={1.8} />;
    case 'walk':
      return <Footprints className={className} strokeWidth={1.8} />;
    case 'auto':
    case 'car':
    default:
      return <Car className={className} strokeWidth={1.8} />;
  }
}

function formatEta(nowMs: number, durationMin: number): string {
  const arrival = new Date(nowMs + Math.max(1, Math.round(durationMin)) * 60_000);
  return arrival.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function RouteComparisonPanel({
  options,
  highlights,
  selectedOptionId,
  onSelectOption,
  isLoading,
  errorMessage,
  isQuotaError,
  isDemoMode,
  cacheUsedCount,
  demoScenarios,
  onLoadDemoScenario,
  onOpenDemoMode,
  onOpenRates,
}: RouteComparisonPanelProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const fastest = options.find((o) => o.id === highlights.fastestId) || null;
  const cheapest = options.find((o) => o.id === highlights.cheapestId) || null;
  const greenest = options.find((o) => o.id === highlights.greenestId) || null;
  const hasBetaRoutes = options.some((o) => o.isBetaMode);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="glass-card-featured p-5 space-y-3" aria-live="polite">
          <div className="h-3.5 w-28 rounded-full bg-white/20 animate-pulse" />
          <div className="h-9 w-40 rounded-lg bg-white/25 animate-pulse" />
          <div className="h-3.5 w-48 rounded-full bg-white/15 animate-pulse" />
        </div>
        <div className="glass-card p-4 space-y-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="glass-row h-14 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="glass-warn rounded-[24px] p-5 enter-rail-1">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-200" strokeWidth={1.9} />
          <div className="space-y-2.5 min-w-0">
            <p className="text-sm font-semibold text-white">
              {isQuotaError
                ? 'Daily Google Maps limit reached'
                : 'Unable to compute live routes'}
            </p>
            <p className="text-[12.5px] leading-relaxed text-white/85">
              {errorMessage} Switch to Demo Mode to explore three preloaded campus
              commute comparisons with editable fares and CO₂ factors.
            </p>
            <button
              type="button"
              onClick={onOpenDemoMode}
              className="glass-chip text-[12.5px] font-medium hover:bg-white/25"
            >
              Open Demo Mode
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (options.length === 0) {
    return (
      <div className="space-y-4">
        <div className="glass-card-featured sheen-once enter-rail-1 p-5 space-y-2">
          <div className="flex items-center justify-between text-[12px] text-white/75">
            <span>Commute summary</span>
            <Leaf className="h-4 w-4 text-emerald-300" strokeWidth={1.8} />
          </div>
          <p className="font-display text-[28px] leading-tight text-white">
            Compare routes
          </p>
          <p className="text-[12.5px] leading-relaxed text-white/75">
            Search an origin and destination, ask the assistant, or select a sample
            corridor below to compare time, fare, live ETA, and CO₂ savings.
          </p>
        </div>

        <div className="glass-card enter-rail-2 p-4 space-y-2">
          <div className="px-1 pb-1 text-[12px] font-medium text-white/75">
            Sample corridors
          </div>
          {demoScenarios.map((scenario) => (
            <button
              key={scenario.id}
              type="button"
              onClick={() => onLoadDemoScenario(scenario.id)}
              className="glass-row flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left"
            >
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-white truncate">
                  {scenario.title}
                </div>
                <div className="text-[11.5px] text-white/65 truncate">
                  {scenario.tagline}
                </div>
              </div>
              <span className="shrink-0 text-[11.5px] font-medium text-white/90">
                Load
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Featured Top Summary Card */}
      <div className="glass-card-featured sheen-once enter-rail-1 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 text-[12px] text-white/75">
          <span>
            {isDemoMode
              ? 'Demo sample'
              : cacheUsedCount > 0
              ? `Cached ${cacheUsedCount}/5 modes`
              : 'Live Routes'}
          </span>
          <button
            type="button"
            onClick={onOpenRates}
            className="text-white/90 hover:text-white underline underline-offset-4 transition-colors"
          >
            Rates
          </button>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-[12px] text-white/70">Max CO₂ saved vs. car</div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="font-display text-[38px] leading-none tracking-tight text-white tabular-nums">
                {formatCo2(highlights.maxCo2SavedKg)}
              </span>
              <Leaf className="h-5 w-5 text-emerald-300 shrink-0" strokeWidth={1.9} />
            </div>
          </div>
          {greenest && (
            <div className="text-right text-[12px] text-white/80 tabular-nums">
              <div className="text-white font-medium">{greenest.shortLabel}</div>
              <div>ETA {formatEta(nowMs, greenest.durationMin)}</div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 border-t border-white/15 pt-3.5 text-[11.5px]">
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-white/65">
              <Zap className="h-3 w-3 shrink-0" strokeWidth={1.9} />
              <span>Fastest</span>
            </div>
            <div className="mt-0.5 font-medium text-white truncate">
              {fastest ? fastest.shortLabel : '—'}
            </div>
            <div className="text-white/75 tabular-nums truncate">
              {fastest ? `${formatDuration(fastest.durationMin)} · ${formatCurrency(fastest.costRs)}` : '—'}
            </div>
          </div>

          <div className="min-w-0 border-l border-white/15 pl-2.5">
            <div className="text-white/65">Cheapest</div>
            <div className="mt-0.5 font-medium text-white truncate">
              {cheapest ? cheapest.shortLabel : '—'}
            </div>
            <div className="text-white/75 tabular-nums truncate">
              {cheapest ? `${formatCurrency(cheapest.costRs)} · ${formatDuration(cheapest.durationMin)}` : '—'}
            </div>
          </div>

          <div className="min-w-0 border-l border-white/15 pl-2.5">
            <div className="flex items-center gap-1 text-white/65">
              <Leaf className="h-3 w-3 text-emerald-300 shrink-0" strokeWidth={1.9} />
              <span>Lowest CO₂</span>
            </div>
            <div className="mt-0.5 font-medium text-white truncate">
              {greenest ? greenest.shortLabel : '—'}
            </div>
            <div className="text-white/75 tabular-nums truncate">
              {greenest ? formatCo2(greenest.co2Kg) : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Compact Mode Comparison Rows Card */}
      <div className="glass-card sheen-once enter-rail-2 p-4 space-y-2.5">
        <div className="flex items-center justify-between px-1 text-[12px] text-white/75">
          <span className="font-medium text-white/90">Mode comparison</span>
          <span className="tabular-nums">{options.length} options</span>
        </div>

        <div className="space-y-1.5" role="list" aria-label="Travel mode comparisons">
          {options.map((opt) => {
            const isSelected = opt.id === selectedOptionId;
            const tags: string[] = [];
            if (opt.id === highlights.fastestId) tags.push('Fastest');
            if (opt.id === highlights.cheapestId) tags.push('Cheapest');
            if (opt.id === highlights.greenestId) tags.push('Lowest CO₂');

            return (
              <button
                key={opt.id}
                type="button"
                role="listitem"
                onClick={() => onSelectOption(opt.id)}
                className={`w-full px-3 py-2.5 text-left ${
                  isSelected ? 'glass-row glass-row-active' : 'glass-row'
                }`}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white border border-white/25"
                      style={{ backgroundColor: `${opt.color}cc` }}
                      aria-hidden="true"
                    >
                      <ModeIcon id={opt.id} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[13px] font-medium text-white leading-tight">
                        <span className="truncate">{opt.label}</span>
                        {opt.isBetaMode && (
                          <span className="text-[10.5px] text-amber-200 shrink-0">
                            · Beta
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/70 truncate">
                        <Clock className="h-3 w-3 shrink-0" strokeWidth={1.8} />
                        <span className="tabular-nums text-white/85">
                          ETA {formatEta(nowMs, opt.durationMin)}
                        </span>
                        {tags.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-200 truncate">
                              {tags.join(' / ')}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right tabular-nums">
                    <div className="text-[12.5px] font-semibold text-white">
                      {formatDuration(opt.durationMin)} · {formatCurrency(opt.costRs)}
                    </div>
                    <div className="mt-0.5 flex items-center justify-end gap-1 text-[11px] text-white/75">
                      <span>{opt.distanceKm.toFixed(1)} km</span>
                      <span>·</span>
                      <Leaf className="h-3 w-3 text-emerald-300 shrink-0" strokeWidth={1.8} />
                      <span>{formatCo2(opt.co2Kg)}</span>
                    </div>
                  </div>
                </div>

                {opt.id !== 'car' && opt.co2SavedVsCarKg > 0.001 && (
                  <div className="mt-1.5 pl-[42px] text-[11px] text-emerald-200 tabular-nums">
                    Saves {formatCo2(opt.co2SavedVsCarKg)} CO₂ vs. solo petrol car
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Beta-route warning note preserved */}
        {hasBetaRoutes && (
          <div className="glass-warn rounded-[14px] px-3 py-2 flex items-start gap-2 text-[11px] leading-snug">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-200" strokeWidth={1.9} />
            <span>
              Walking, bicycling, and two-wheeler routes are in beta and may be missing
              clear sidewalks, pedestrian paths, or cycling lanes.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
