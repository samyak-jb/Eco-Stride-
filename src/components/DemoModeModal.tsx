import React, { useEffect } from 'react';
import {
  ArrowRight,
  Bus,
  ChevronUp,
  Compass,
  Leaf,
  Route,
} from 'lucide-react';
import { DemoScenario } from '../types/commute';

interface DemoModeModalProps {
  isOpen: boolean;
  onClose: () => void;
  scenarios: DemoScenario[];
  activeScenarioId: string | null;
  onSelectScenario: (scenario: DemoScenario) => void;
}

export function DemoModeModal({
  isOpen,
  onClose,
  scenarios,
  activeScenarioId,
  onSelectScenario,
}: DemoModeModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-[#04121b]/45 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Collapsible Dark Liquid-Glass Sample Trips Menu */}
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Sample Trips and Demo Mode"
        className="glass-card-popup enter-popup fixed left-3 right-3 min-[861px]:left-auto min-[861px]:right-6 top-20 z-50 w-auto min-[861px]:w-[min(600px,calc(100vw-116px))] max-h-[calc(100vh-116px)] flex flex-col overflow-hidden text-white"
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/15 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/14 text-white">
              <Compass className="h-5 w-5" strokeWidth={1.9} />
            </span>
            <div className="min-w-0">
              <h2 className="text-[18px] font-medium tracking-tight text-white truncate">
                Sample Trips · Demo Mode
              </h2>
              <p className="text-[12px] text-white/65 truncate">
                Instant Hyderabad student corridors — zero Maps API quota used.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="glass-chip inline-flex items-center gap-1.5 text-[12px] font-medium hover:bg-white/25 shrink-0"
            aria-label="Collapse sample trips menu"
          >
            <ChevronUp className="h-4 w-4" strokeWidth={2} />
            <span>Collapse</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scroll p-4 space-y-2.5">
          {scenarios.map((scenario) => {
            const isActive = scenario.id === activeScenarioId;
            const driveKm = scenario.routes.DRIVING.distanceMeters / 1000;
            const transitMin = scenario.routes.TRANSIT.durationMillis / 60000;
            const carCo2 = driveKm * 0.13;
            const transitCo2 = (scenario.routes.TRANSIT.distanceMeters / 1000) * 0.015;
            const savedKg = Math.max(0, carCo2 - transitCo2);

            return (
              <button
                key={scenario.id}
                type="button"
                onClick={() => {
                  onSelectScenario(scenario);
                  onClose();
                }}
                className={`w-full p-3.5 text-left ${
                  isActive ? 'glass-row glass-row-active' : 'glass-row'
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/12 text-white"
                      aria-hidden="true"
                    >
                      <Route className="h-5 w-5" strokeWidth={1.9} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
                        <span className="truncate">{scenario.title}</span>
                        {isActive && (
                          <span className="text-[11px] font-medium text-emerald-300 shrink-0">
                            · Active
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12px] text-white/70">
                        {scenario.tagline}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-white/85 tabular-nums">
                        <span>Drive {driveKm.toFixed(1)} km</span>
                        <span className="inline-flex items-center gap-1">
                          <Bus className="h-3.5 w-3.5 text-white/75" strokeWidth={2} />
                          Transit {Math.round(transitMin)} min
                        </span>
                        <span className="inline-flex items-center gap-1 text-emerald-200">
                          <Leaf className="h-3.5 w-3.5 text-emerald-300" strokeWidth={2} />
                          Saves {savedKg.toFixed(2)} kg CO₂
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/14 text-white">
                    <ArrowRight className="h-4 w-4" strokeWidth={2} />
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="border-t border-white/15 px-5 py-3 flex items-center justify-between text-[12px] text-white/65">
          <span>Preloaded sample estimates — not live Google Maps results.</span>
          <span className="tabular-nums text-white/90">3 Corridors</span>
        </div>
      </section>
    </>
  );
}
