export type ApiTravelMode =
  | 'DRIVING'
  | 'TRANSIT'
  | 'TWO_WHEELER'
  | 'BICYCLING'
  | 'WALKING';

export type CommuteOptionId =
  | 'transit'
  | 'motorcycle'
  | 'scooter'
  | 'auto'
  | 'car'
  | 'bicycle'
  | 'walk';

export type BudgetPreference = 'BUDGET' | 'FASTEST' | 'GREENEST' | 'BALANCED';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface PlaceSelection {
  name: string;
  address: string;
  placeId?: string;
  location: LatLngPoint;
}

export interface RawRouteData {
  travelMode: ApiTravelMode;
  distanceMeters: number;
  durationMillis: number;
  path: LatLngPoint[];
  transitStepsSummary?: string;
  fetchedAt: number;
  source: 'live' | 'cache' | 'demo';
  warning?: string;
}

export interface EmissionFactors {
  transitBus: number; // kg CO2 per passenger-km
  motorcycle125: number; // kg CO2 per km
  scooter150: number; // kg CO2 per km
  autoRickshaw: number; // kg CO2 per km
  smallPetrolCar: number; // kg CO2 per km
  bicycle: number; // kg CO2 per km
  walk: number; // kg CO2 per km
}

export interface FareRates {
  carPerKm: number; // Rs / km
  motorcyclePerKm: number; // Rs / km
  scooterPerKm: number; // Rs / km
  autoBaseFare: number; // Rs for first autoBaseKm
  autoBaseKm: number; // km included in base fare
  autoPerKm: number; // Rs / km beyond base
  transitMode: 'flat' | 'distance';
  transitFlatFare: number; // Rs flat
  transitBaseFare: number; // Rs base
  transitPerKm: number; // Rs / km
  transitMaxFare: number; // Rs cap
  bicycleRentalPerTrip: number; // Rs per trip (0 if own cycle)
}

export interface ComputedCommuteOption {
  id: CommuteOptionId;
  label: string;
  shortLabel: string;
  apiMode: ApiTravelMode;
  subtitle: string;
  distanceKm: number;
  durationMin: number;
  costRs: number;
  co2Kg: number;
  co2SavedVsCarKg: number;
  isBetaMode: boolean;
  color: string;
  path: LatLngPoint[];
  transitStepsSummary?: string;
  source: 'live' | 'cache' | 'demo';
  unavailableReason?: string;
}

export interface CommuteHighlights {
  fastestId: CommuteOptionId | null;
  cheapestId: CommuteOptionId | null;
  greenestId: CommuteOptionId | null;
  carBaselineCo2Kg: number;
  maxCo2SavedKg: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  meta?: string;
  isError?: boolean;
  routeSnapshot?: {
    origin: string;
    destination: string;
    fastest?: string;
    cheapest?: string;
    greenest?: string;
    maxSavedKg?: number;
  };
}

export interface DemoScenario {
  id: string;
  title: string;
  tagline: string;
  origin: PlaceSelection;
  destination: PlaceSelection;
  routes: Record<ApiTravelMode, Omit<RawRouteData, 'fetchedAt' | 'source'>>;
  note: string;
}
