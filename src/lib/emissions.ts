import {
  ApiTravelMode,
  CommuteHighlights,
  CommuteOptionId,
  ComputedCommuteOption,
  EmissionFactors,
  FareRates,
  RawRouteData,
} from '../types/commute';

export const DEFAULT_EMISSION_FACTORS: EmissionFactors = {
  transitBus: 0.015, // kg CO2 per passenger-km (City Bus)
  motorcycle125: 0.029, // kg CO2 per km (<125 cc)
  scooter150: 0.034, // kg CO2 per km (<110-150 cc)
  autoRickshaw: 0.114, // kg CO2 per km (Petrol 3-wheeler)
  smallPetrolCar: 0.130, // kg CO2 per km (Solo petrol car)
  bicycle: 0,
  walk: 0,
};

export const DEFAULT_FARE_RATES: FareRates = {
  carPerKm: 8.5, // e.g., ~Rs 108/L petrol at ~12.7 km/L
  motorcyclePerKm: 2.0, // ~54 km/L
  scooterPerKm: 2.4, // ~45 km/L
  autoBaseFare: 30, // base fare for first 1.6 km
  autoBaseKm: 1.6,
  autoPerKm: 15, // Rs per extra km
  transitMode: 'distance',
  transitFlatFare: 25,
  transitBaseFare: 10,
  transitPerKm: 2.0,
  transitMaxFare: 60,
  bicycleRentalPerTrip: 0,
};

export const OPTION_COLORS: Record<CommuteOptionId, string> = {
  transit: '#0284c7', // Civic blue
  motorcycle: '#d97706', // Amber
  scooter: '#b45309', // Warm bronze
  auto: '#ea580c', // Deep orange
  car: '#dc2626', // Crimson
  bicycle: '#059669', // Emerald
  walk: '#4f46e5', // Indigo
};

export const BETA_API_MODES: ApiTravelMode[] = ['WALKING', 'BICYCLING', 'TWO_WHEELER'];

export function isBetaMode(mode: ApiTravelMode): boolean {
  return BETA_API_MODES.includes(mode);
}

const RATES_STORAGE_KEY = 'campusgreen_fare_rates_v1';
const FACTORS_STORAGE_KEY = 'campusgreen_emission_factors_v1';

export function loadStoredRates(): FareRates {
  try {
    const raw = localStorage.getItem(RATES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_FARE_RATES };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_FARE_RATES, ...parsed };
  } catch {
    return { ...DEFAULT_FARE_RATES };
  }
}

export function saveStoredRates(rates: FareRates): void {
  try {
    localStorage.setItem(RATES_STORAGE_KEY, JSON.stringify(rates));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStoredEmissionFactors(): EmissionFactors {
  try {
    const raw = localStorage.getItem(FACTORS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_EMISSION_FACTORS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_EMISSION_FACTORS, ...parsed };
  } catch {
    return { ...DEFAULT_EMISSION_FACTORS };
  }
}

export function saveStoredEmissionFactors(factors: EmissionFactors): void {
  try {
    localStorage.setItem(FACTORS_STORAGE_KEY, JSON.stringify(factors));
  } catch {
    // Ignore storage quota errors
  }
}

export function calcTransitFare(distanceKm: number, rates: FareRates): number {
  if (rates.transitMode === 'flat') {
    return Math.max(0, rates.transitFlatFare);
  }
  const raw = rates.transitBaseFare + distanceKm * rates.transitPerKm;
  return Math.max(0, Math.min(rates.transitMaxFare, raw));
}

export function calcAutoFare(distanceKm: number, rates: FareRates): number {
  if (distanceKm <= rates.autoBaseKm) {
    return Math.max(0, rates.autoBaseFare);
  }
  return Math.max(
    0,
    rates.autoBaseFare + (distanceKm - rates.autoBaseKm) * rates.autoPerKm
  );
}

export function buildCommuteComparison(
  routesByMode: Partial<Record<ApiTravelMode, RawRouteData>>,
  rates: FareRates,
  factors: EmissionFactors
): {
  options: ComputedCommuteOption[];
  highlights: CommuteHighlights;
} {
  const driveRoute = routesByMode.DRIVING;
  const transitRoute = routesByMode.TRANSIT;
  const twoWheelerRoute = routesByMode.TWO_WHEELER;
  const bicycleRoute = routesByMode.BICYCLING;
  const walkRoute = routesByMode.WALKING;

  const carBaselineDistKm = driveRoute ? driveRoute.distanceMeters / 1000 : 0;
  const carBaselineCo2Kg = carBaselineDistKm * factors.smallPetrolCar;

  const options: ComputedCommuteOption[] = [];

  if (transitRoute) {
    const distKm = transitRoute.distanceMeters / 1000;
    const co2Kg = distKm * factors.transitBus;
    options.push({
      id: 'transit',
      label: 'City Bus / Transit',
      shortLabel: 'Transit',
      apiMode: 'TRANSIT',
      subtitle: transitRoute.transitStepsSummary || 'Public bus or metro corridor',
      distanceKm: distKm,
      durationMin: transitRoute.durationMillis / 60000,
      costRs: calcTransitFare(distKm, rates),
      co2Kg,
      co2SavedVsCarKg: Math.max(0, carBaselineCo2Kg - co2Kg),
      isBetaMode: false,
      color: OPTION_COLORS.transit,
      path: transitRoute.path,
      transitStepsSummary: transitRoute.transitStepsSummary,
      source: transitRoute.source,
    });
  }

  if (twoWheelerRoute) {
    const distKm = twoWheelerRoute.distanceMeters / 1000;
    const motoCo2 = distKm * factors.motorcycle125;
    options.push({
      id: 'motorcycle',
      label: 'Motorcycle (<125 cc)',
      shortLabel: 'Motorcycle',
      apiMode: 'TWO_WHEELER',
      subtitle: 'Two-wheeler motorized route',
      distanceKm: distKm,
      durationMin: twoWheelerRoute.durationMillis / 60000,
      costRs: distKm * rates.motorcyclePerKm,
      co2Kg: motoCo2,
      co2SavedVsCarKg: Math.max(0, carBaselineCo2Kg - motoCo2),
      isBetaMode: true,
      color: OPTION_COLORS.motorcycle,
      path: twoWheelerRoute.path,
      source: twoWheelerRoute.source,
    });

    const scooterCo2 = distKm * factors.scooter150;
    options.push({
      id: 'scooter',
      label: 'Scooter (<110-150 cc)',
      shortLabel: 'Scooter',
      apiMode: 'TWO_WHEELER',
      subtitle: 'Gearless scooter fuel estimate',
      distanceKm: distKm,
      durationMin: twoWheelerRoute.durationMillis / 60000,
      costRs: distKm * rates.scooterPerKm,
      co2Kg: scooterCo2,
      co2SavedVsCarKg: Math.max(0, carBaselineCo2Kg - scooterCo2),
      isBetaMode: true,
      color: OPTION_COLORS.scooter,
      path: twoWheelerRoute.path,
      source: twoWheelerRoute.source,
    });
  }

  if (bicycleRoute) {
    const distKm = bicycleRoute.distanceMeters / 1000;
    const co2Kg = distKm * factors.bicycle;
    options.push({
      id: 'bicycle',
      label: 'Bicycle',
      shortLabel: 'Bicycle',
      apiMode: 'BICYCLING',
      subtitle: rates.bicycleRentalPerTrip > 0 ? 'Rental cycle estimate' : 'Personal bike, zero tailpipe CO2',
      distanceKm: distKm,
      durationMin: bicycleRoute.durationMillis / 60000,
      costRs: rates.bicycleRentalPerTrip,
      co2Kg,
      co2SavedVsCarKg: Math.max(0, carBaselineCo2Kg - co2Kg),
      isBetaMode: true,
      color: OPTION_COLORS.bicycle,
      path: bicycleRoute.path,
      source: bicycleRoute.source,
    });
  }

  if (walkRoute) {
    const distKm = walkRoute.distanceMeters / 1000;
    const co2Kg = distKm * factors.walk;
    options.push({
      id: 'walk',
      label: 'Walking',
      shortLabel: 'Walk',
      apiMode: 'WALKING',
      subtitle: 'Pedestrian route, zero tailpipe CO2',
      distanceKm: distKm,
      durationMin: walkRoute.durationMillis / 60000,
      costRs: 0,
      co2Kg,
      co2SavedVsCarKg: Math.max(0, carBaselineCo2Kg - co2Kg),
      isBetaMode: true,
      color: OPTION_COLORS.walk,
      path: walkRoute.path,
      source: walkRoute.source,
    });
  }

  if (driveRoute) {
    const distKm = driveRoute.distanceMeters / 1000;
    const autoCo2 = distKm * factors.autoRickshaw;
    options.push({
      id: 'auto',
      label: 'Petrol Auto-rickshaw',
      shortLabel: 'Auto',
      apiMode: 'DRIVING',
      subtitle: '3-wheeler metered fare on road route',
      distanceKm: distKm,
      durationMin: driveRoute.durationMillis / 60000,
      costRs: calcAutoFare(distKm, rates),
      co2Kg: autoCo2,
      co2SavedVsCarKg: Math.max(0, carBaselineCo2Kg - autoCo2),
      isBetaMode: false,
      color: OPTION_COLORS.auto,
      path: driveRoute.path,
      source: driveRoute.source,
    });

    const carCo2 = distKm * factors.smallPetrolCar;
    options.push({
      id: 'car',
      label: 'Small Petrol Car (solo)',
      shortLabel: 'Car (solo)',
      apiMode: 'DRIVING',
      subtitle: 'Baseline for CO2 savings comparison',
      distanceKm: distKm,
      durationMin: driveRoute.durationMillis / 60000,
      costRs: distKm * rates.carPerKm,
      co2Kg: carCo2,
      co2SavedVsCarKg: 0,
      isBetaMode: false,
      color: OPTION_COLORS.car,
      path: driveRoute.path,
      source: driveRoute.source,
    });
  }

  let fastestId: CommuteOptionId | null = null;
  let cheapestId: CommuteOptionId | null = null;
  let greenestId: CommuteOptionId | null = null;

  if (options.length > 0) {
    // Fastest among all computed options
    fastestId = options.reduce((best, cur) =>
      cur.durationMin < best.durationMin ? cur : best
    ).id;

    // Cheapest: tie-break by shorter duration
    cheapestId = options.reduce((best, cur) => {
      if (Math.abs(cur.costRs - best.costRs) < 0.01) {
        return cur.durationMin < best.durationMin ? cur : best;
      }
      return cur.costRs < best.costRs ? cur : best;
    }).id;

    // Lowest CO2: tie-break by shorter duration
    greenestId = options.reduce((best, cur) => {
      if (Math.abs(cur.co2Kg - best.co2Kg) < 0.001) {
        return cur.durationMin < best.durationMin ? cur : best;
      }
      return cur.co2Kg < best.co2Kg ? cur : best;
    }).id;
  }

  const maxCo2SavedKg = options.reduce(
    (max, cur) => (cur.co2SavedVsCarKg > max ? cur.co2SavedVsCarKg : max),
    0
  );

  return {
    options,
    highlights: {
      fastestId,
      cheapestId,
      greenestId,
      carBaselineCo2Kg,
      maxCo2SavedKg,
    },
  };
}

export function formatDuration(minutes: number): string {
  const total = Math.max(1, Math.round(minutes));
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

export function formatCurrency(rs: number): string {
  if (rs <= 0.01) return '₹0';
  return `₹${Math.round(rs)}`;
}

export function formatCo2(kg: number): string {
  if (kg <= 0.0005) return '0.00 kg';
  if (kg < 0.1) return `${kg.toFixed(3)} kg`;
  return `${kg.toFixed(2)} kg`;
}
