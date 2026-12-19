import React, { useEffect } from 'react';
import {
  Bike,
  Bus,
  Car,
  ChevronUp,
  Fuel,
  Gauge,
  Leaf,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { EmissionFactors, FareRates } from '../types/commute';
import { DEFAULT_EMISSION_FACTORS, DEFAULT_FARE_RATES } from '../lib/emissions';

interface RatesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  rates: FareRates;
  onChangeRates: (next: FareRates) => void;
  emissionFactors: EmissionFactors;
  onChangeFactors: (next: EmissionFactors) => void;
  cacheCount: number;
  onClearCache: () => void;
}

function NumberField({
  label,
  unit,
  value,
  step = '0.1',
  min = '0',
  onChange,
  leaf = false,
}: {
  label: string;
  unit: string;
  value: number;
  step?: string;
  min?: string;
  onChange: (val: number) => void;
  leaf?: boolean;
}) {
  return (
    <label className="flex items-center justify-between gap-3 py-2 text-[13px]">
      <span className="flex items-center gap-2 font-medium text-white/90 min-w-0">
        {leaf && (
          <Leaf
            className="h-3.5 w-3.5 shrink-0 text-emerald-300"
            strokeWidth={2}
          />
        )}
        <span className="truncate">{label}</span>
        <span className="text-[11px] text-white/55 shrink-0">({unit})</span>
      </span>
      <input
        type="number"
        step={step}
        min={min}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => {
          const parsed = parseFloat(e.target.value);
          onChange(Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
        }}
        className="w-24 shrink-0 rounded-xl border border-white/25 bg-white/12 px-2.5 py-1.5 text-right tabular-nums text-[13px] font-medium text-white focus:border-white/60 focus:bg-white/18 focus:outline-none"
      />
    </label>
  );
}

export function RatesDrawer({
  isOpen,
  onClose,
  rates,
  onChangeRates,
  emissionFactors,
  onChangeFactors,
  cacheCount,
  onClearCache,
}: RatesDrawerProps) {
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

      {/* Collapsible Dark Liquid-Glass Menu */}
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Rates and CO2 Factors"
        className="glass-card-popup enter-popup fixed left-3 right-3 min-[861px]:left-auto min-[861px]:right-6 top-20 z-50 w-auto min-[861px]:w-[min(760px,calc(100vw-116px))] max-h-[calc(100vh-116px)] flex flex-col overflow-hidden text-white"
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/15 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/14 text-white">
              <SlidersHorizontal className="h-5 w-5" strokeWidth={1.9} />
            </span>
            <div className="min-w-0">
              <h2 className="text-[18px] font-medium tracking-tight text-white truncate">
                Editable Rates & CO₂ Factors
              </h2>
              <p className="text-[12px] text-white/65 truncate">
                Adjust local fuel prices, bus/auto fares, and emission factors — updates instantly.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="glass-chip inline-flex items-center gap-1.5 text-[12px] font-medium hover:bg-white/25 shrink-0"
            aria-label="Collapse rates menu"
          >
            <ChevronUp className="h-4 w-4" strokeWidth={2} />
            <span>Collapse</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scroll p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Fuel & Vehicle Rates */}
          <div className="rounded-2xl border border-white/14 bg-white/8 p-4">
            <h3 className="flex items-center gap-2 text-[13px] font-semibold text-white pb-2.5 border-b border-white/12">
              <Fuel className="h-4 w-4 text-white/85" strokeWidth={2} />
              <span>Fuel & Rental Rates</span>
            </h3>
            <div className="mt-1 divide-y divide-white/10">
              <NumberField
                label="Small Petrol Car"
                unit="₹/km"
                value={rates.carPerKm}
                step="0.5"
                onChange={(v) => onChangeRates({ ...rates, carPerKm: v })}
              />
              <NumberField
                label="Motorcycle (<125 cc)"
                unit="₹/km"
                value={rates.motorcyclePerKm}
                step="0.2"
                onChange={(v) => onChangeRates({ ...rates, motorcyclePerKm: v })}
              />
              <NumberField
                label="Scooter (<110-150 cc)"
                unit="₹/km"
                value={rates.scooterPerKm}
                step="0.2"
                onChange={(v) => onChangeRates({ ...rates, scooterPerKm: v })}
              />
              <NumberField
                label="Bicycle Rental"
                unit="₹/trip"
                value={rates.bicycleRentalPerTrip}
                step="5"
                onChange={(v) => onChangeRates({ ...rates, bicycleRentalPerTrip: v })}
              />
            </div>
          </div>

          {/* CO2 Emission Factors */}
          <div className="rounded-2xl border border-white/14 bg-white/8 p-4">
            <h3 className="flex items-center gap-2 text-[13px] font-semibold text-white pb-2.5 border-b border-white/12">
              <Leaf className="h-4 w-4 text-emerald-300" strokeWidth={2} />
              <span>CO₂ Emission Factors</span>
            </h3>
            <div className="mt-1 divide-y divide-white/10">
              <NumberField
                label="City Bus"
                unit="kg/p-km"
                value={emissionFactors.transitBus}
                step="0.001"
                leaf
                onChange={(v) => onChangeFactors({ ...emissionFactors, transitBus: v })}
              />
              <NumberField
                label="Motorcycle (<125 cc)"
                unit="kg/km"
                value={emissionFactors.motorcycle125}
                step="0.001"
                leaf
                onChange={(v) => onChangeFactors({ ...emissionFactors, motorcycle125: v })}
              />
              <NumberField
                label="Scooter (<110-150 cc)"
                unit="kg/km"
                value={emissionFactors.scooter150}
                step="0.001"
                leaf
                onChange={(v) => onChangeFactors({ ...emissionFactors, scooter150: v })}
              />
              <NumberField
                label="Auto-rickshaw"
                unit="kg/km"
                value={emissionFactors.autoRickshaw}
                step="0.001"
                leaf
                onChange={(v) => onChangeFactors({ ...emissionFactors, autoRickshaw: v })}
              />
              <NumberField
                label="Small Petrol Car"
                unit="kg/km"
                value={emissionFactors.smallPetrolCar}
                step="0.001"
                leaf
                onChange={(v) => onChangeFactors({ ...emissionFactors, smallPetrolCar: v })}
              />
              <NumberField
                label="Bicycle"
                unit="kg/km"
                value={emissionFactors.bicycle}
                step="0.001"
                leaf
                onChange={(v) => onChangeFactors({ ...emissionFactors, bicycle: v })}
              />
              <NumberField
                label="Walking"
                unit="kg/km"
                value={emissionFactors.walk}
                step="0.001"
                leaf
                onChange={(v) => onChangeFactors({ ...emissionFactors, walk: v })}
              />
            </div>
          </div>

          {/* Auto-rickshaw Fare */}
          <div className="rounded-2xl border border-white/14 bg-white/8 p-4">
            <h3 className="flex items-center gap-2 text-[13px] font-semibold text-white pb-2.5 border-b border-white/12">
              <Car className="h-4 w-4 text-white/85" strokeWidth={2} />
              <span>Auto-rickshaw Meter Fare</span>
            </h3>
            <div className="mt-1 divide-y divide-white/10">
              <NumberField
                label="Base fare"
                unit="₹"
                value={rates.autoBaseFare}
                step="1"
                onChange={(v) => onChangeRates({ ...rates, autoBaseFare: v })}
              />
              <NumberField
                label="Included distance"
                unit="km"
                value={rates.autoBaseKm}
                step="0.2"
                onChange={(v) => onChangeRates({ ...rates, autoBaseKm: v })}
              />
              <NumberField
                label="Per extra km"
                unit="₹/km"
                value={rates.autoPerKm}
                step="1"
                onChange={(v) => onChangeRates({ ...rates, autoPerKm: v })}
              />
            </div>
          </div>

          {/* Transit Fare */}
          <div className="rounded-2xl border border-white/14 bg-white/8 p-4">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/12">
              <h3 className="flex items-center gap-2 text-[13px] font-semibold text-white">
                <Bus className="h-4 w-4 text-white/85" strokeWidth={2} />
                <span>Bus / Metro Fare</span>
              </h3>
              <div className="flex items-center rounded-xl border border-white/15 bg-white/8 p-0.5 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => onChangeRates({ ...rates, transitMode: 'distance' })}
                  className={`rounded-lg px-2.5 py-1 transition-colors ${
                    rates.transitMode === 'distance'
                      ? 'bg-white/24 text-white'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  Per km
                </button>
                <button
                  type="button"
                  onClick={() => onChangeRates({ ...rates, transitMode: 'flat' })}
                  className={`rounded-lg px-2.5 py-1 transition-colors ${
                    rates.transitMode === 'flat'
                      ? 'bg-white/24 text-white'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  Flat
                </button>
              </div>
            </div>
            <div className="mt-1 divide-y divide-white/10">
              {rates.transitMode === 'flat' ? (
                <NumberField
                  label="Flat ticket fare"
                  unit="₹"
                  value={rates.transitFlatFare}
                  step="1"
                  onChange={(v) => onChangeRates({ ...rates, transitFlatFare: v })}
                />
              ) : (
                <>
                  <NumberField
                    label="Minimum fare"
                    unit="₹"
                    value={rates.transitBaseFare}
                    step="1"
                    onChange={(v) => onChangeRates({ ...rates, transitBaseFare: v })}
                  />
                  <NumberField
                    label="Distance rate"
                    unit="₹/km"
                    value={rates.transitPerKm}
                    step="0.5"
                    onChange={(v) => onChangeRates({ ...rates, transitPerKm: v })}
                  />
                  <NumberField
                    label="Max fare cap"
                    unit="₹"
                    value={rates.transitMaxFare}
                    step="5"
                    onChange={(v) => onChangeRates({ ...rates, transitMaxFare: v })}
                  />
                </>
              )}
            </div>
          </div>

          {/* Local cache bar */}
          <div className="md:col-span-2 rounded-2xl border border-white/14 bg-white/8 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-[13px]">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/12 text-white">
                <Gauge className="h-4 w-4" strokeWidth={2} />
              </span>
              <div>
                <div className="font-semibold text-white">Local Route Cache</div>
                <div className="text-[12px] text-white/65">
                  <span className="tabular-nums text-white">{cacheCount}</span> cached route{cacheCount === 1 ? '' : 's'} · <span className="tabular-nums">24h</span> expiry to protect daily API quota
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClearCache}
                disabled={cacheCount === 0}
                className="glass-row inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-white disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Clear Cache</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeRates({ ...DEFAULT_FARE_RATES });
                  onChangeFactors({ ...DEFAULT_EMISSION_FACTORS });
                }}
                className="glass-row inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Reset Defaults</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
