import { DemoScenario } from '../types/commute';

/**
 * Preloaded sample commute comparisons for instant offline/Demo Mode exploration
 * when daily Maps API quota is reached or before searching live places.
 * Values are clearly marked in the UI as preloaded sample estimates (not live API data).
 */
export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'secunderabad-hitech',
    title: 'Secunderabad Station → Hitech City',
    tagline: 'Daily tech-corridor commute across central Hyderabad',
    note: 'Preloaded sample estimate for Demo Mode. Switch to live search for real-time Google Maps Routes.',
    origin: {
      name: 'Secunderabad Railway Station',
      address: 'Regimental Bazaar, Secunderabad (Sample)',
      location: { lat: 17.4344, lng: 78.5013 },
    },
    destination: {
      name: 'Hitech City',
      address: 'HITEC City, Madhapur, Hyderabad (Sample)',
      location: { lat: 17.4435, lng: 78.3772 },
    },
    routes: {
      TRANSIT: {
        travelMode: 'TRANSIT',
        distanceMeters: 16200,
        durationMillis: 48 * 60 * 1000,
        transitStepsSummary: 'Sample: Blue Line Metro / Express Bus corridor',
        path: [
          { lat: 17.4344, lng: 78.5013 },
          { lat: 17.4388, lng: 78.4810 },
          { lat: 17.4416, lng: 78.4648 },
          { lat: 17.4375, lng: 78.4483 },
          { lat: 17.4310, lng: 78.4265 },
          { lat: 17.4337, lng: 78.4044 },
          { lat: 17.4435, lng: 78.3772 },
        ],
      },
      TWO_WHEELER: {
        travelMode: 'TWO_WHEELER',
        distanceMeters: 14600,
        durationMillis: 36 * 60 * 1000,
        path: [
          { lat: 17.4344, lng: 78.5013 },
          { lat: 17.4412, lng: 78.4785 },
          { lat: 17.4430, lng: 78.4550 },
          { lat: 17.4380, lng: 78.4312 },
          { lat: 17.4420, lng: 78.4015 },
          { lat: 17.4435, lng: 78.3772 },
        ],
      },
      DRIVING: {
        travelMode: 'DRIVING',
        distanceMeters: 15800,
        durationMillis: 44 * 60 * 1000,
        path: [
          { lat: 17.4344, lng: 78.5013 },
          { lat: 17.4378, lng: 78.4765 },
          { lat: 17.4408, lng: 78.4525 },
          { lat: 17.4295, lng: 78.4275 },
          { lat: 17.4312, lng: 78.4020 },
          { lat: 17.4435, lng: 78.3772 },
        ],
      },
      BICYCLING: {
        travelMode: 'BICYCLING',
        distanceMeters: 14400,
        durationMillis: 56 * 60 * 1000,
        path: [
          { lat: 17.4344, lng: 78.5013 },
          { lat: 17.4445, lng: 78.4792 },
          { lat: 17.4452, lng: 78.4535 },
          { lat: 17.4410, lng: 78.4285 },
          { lat: 17.4450, lng: 78.4012 },
          { lat: 17.4435, lng: 78.3772 },
        ],
      },
      WALKING: {
        travelMode: 'WALKING',
        distanceMeters: 13900,
        durationMillis: 178 * 60 * 1000,
        path: [
          { lat: 17.4344, lng: 78.5013 },
          { lat: 17.4398, lng: 78.4760 },
          { lat: 17.4388, lng: 78.4510 },
          { lat: 17.4372, lng: 78.4240 },
          { lat: 17.4415, lng: 78.3990 },
          { lat: 17.4435, lng: 78.3772 },
        ],
      },
    },
  },
  {
    id: 'osmania-gachibowli',
    title: 'Osmania University → Gachibowli',
    tagline: 'Cross-city student trip to internship & IT hub',
    note: 'Preloaded sample estimate for Demo Mode. Switch to live search for real-time Google Maps Routes.',
    origin: {
      name: 'Osmania University',
      address: 'Amberpet, Hyderabad (Sample)',
      location: { lat: 17.4126, lng: 78.5287 },
    },
    destination: {
      name: 'Gachibowli',
      address: 'Financial District / Gachibowli (Sample)',
      location: { lat: 17.4401, lng: 78.3489 },
    },
    routes: {
      TRANSIT: {
        travelMode: 'TRANSIT',
        distanceMeters: 21400,
        durationMillis: 68 * 60 * 1000,
        transitStepsSummary: 'Sample: City bus to Metro + feeder bus',
        path: [
          { lat: 17.4126, lng: 78.5287 },
          { lat: 17.4055, lng: 78.4970 },
          { lat: 17.4068, lng: 78.4650 },
          { lat: 17.4150, lng: 78.4310 },
          { lat: 17.4250, lng: 78.3960 },
          { lat: 17.4401, lng: 78.3489 },
        ],
      },
      TWO_WHEELER: {
        travelMode: 'TWO_WHEELER',
        distanceMeters: 19800,
        durationMillis: 50 * 60 * 1000,
        path: [
          { lat: 17.4126, lng: 78.5287 },
          { lat: 17.4148, lng: 78.4950 },
          { lat: 17.4162, lng: 78.4600 },
          { lat: 17.4235, lng: 78.4240 },
          { lat: 17.4342, lng: 78.3870 },
          { lat: 17.4401, lng: 78.3489 },
        ],
      },
      DRIVING: {
        travelMode: 'DRIVING',
        distanceMeters: 22100,
        durationMillis: 56 * 60 * 1000,
        path: [
          { lat: 17.4126, lng: 78.5287 },
          { lat: 17.4040, lng: 78.4920 },
          { lat: 17.4015, lng: 78.4580 },
          { lat: 17.4110, lng: 78.4190 },
          { lat: 17.4265, lng: 78.3810 },
          { lat: 17.4401, lng: 78.3489 },
        ],
      },
      BICYCLING: {
        travelMode: 'BICYCLING',
        distanceMeters: 19500,
        durationMillis: 78 * 60 * 1000,
        path: [
          { lat: 17.4126, lng: 78.5287 },
          { lat: 17.4180, lng: 78.4945 },
          { lat: 17.4212, lng: 78.4620 },
          { lat: 17.4280, lng: 78.4270 },
          { lat: 17.4375, lng: 78.3880 },
          { lat: 17.4401, lng: 78.3489 },
        ],
      },
      WALKING: {
        travelMode: 'WALKING',
        distanceMeters: 19100,
        durationMillis: 238 * 60 * 1000,
        path: [
          { lat: 17.4126, lng: 78.5287 },
          { lat: 17.4120, lng: 78.4930 },
          { lat: 17.4150, lng: 78.4560 },
          { lat: 17.4210, lng: 78.4200 },
          { lat: 17.4305, lng: 78.3820 },
          { lat: 17.4401, lng: 78.3489 },
        ],
      },
    },
  },
  {
    id: 'iiit-charminar',
    title: 'IIIT Hyderabad → Charminar',
    tagline: 'Weekend campus outing to Old City landmarks',
    note: 'Preloaded sample estimate for Demo Mode. Switch to live search for real-time Google Maps Routes.',
    origin: {
      name: 'IIIT Hyderabad',
      address: 'Professor CR Rao Rd, Gachibowli (Sample)',
      location: { lat: 17.4448, lng: 78.3498 },
    },
    destination: {
      name: 'Charminar',
      address: 'Old City, Hyderabad (Sample)',
      location: { lat: 17.3616, lng: 78.4747 },
    },
    routes: {
      TRANSIT: {
        travelMode: 'TRANSIT',
        distanceMeters: 19800,
        durationMillis: 64 * 60 * 1000,
        transitStepsSummary: 'Sample: Express bus / Metro connection',
        path: [
          { lat: 17.4448, lng: 78.3498 },
          { lat: 17.4260, lng: 78.3740 },
          { lat: 17.4050, lng: 78.4040 },
          { lat: 17.3860, lng: 78.4360 },
          { lat: 17.3720, lng: 78.4580 },
          { lat: 17.3616, lng: 78.4747 },
        ],
      },
      TWO_WHEELER: {
        travelMode: 'TWO_WHEELER',
        distanceMeters: 17500,
        durationMillis: 45 * 60 * 1000,
        path: [
          { lat: 17.4448, lng: 78.3498 },
          { lat: 17.4220, lng: 78.3790 },
          { lat: 17.3990, lng: 78.4080 },
          { lat: 17.3805, lng: 78.4410 },
          { lat: 17.3616, lng: 78.4747 },
        ],
      },
      DRIVING: {
        travelMode: 'DRIVING',
        distanceMeters: 18600,
        durationMillis: 52 * 60 * 1000,
        path: [
          { lat: 17.4448, lng: 78.3498 },
          { lat: 17.4190, lng: 78.3680 },
          { lat: 17.3910, lng: 78.3990 },
          { lat: 17.3750, lng: 78.4320 },
          { lat: 17.3616, lng: 78.4747 },
        ],
      },
      BICYCLING: {
        travelMode: 'BICYCLING',
        distanceMeters: 17200,
        durationMillis: 69 * 60 * 1000,
        path: [
          { lat: 17.4448, lng: 78.3498 },
          { lat: 17.4240, lng: 78.3820 },
          { lat: 17.4025, lng: 78.4140 },
          { lat: 17.3820, lng: 78.4460 },
          { lat: 17.3616, lng: 78.4747 },
        ],
      },
      WALKING: {
        travelMode: 'WALKING',
        distanceMeters: 16900,
        durationMillis: 215 * 60 * 1000,
        path: [
          { lat: 17.4448, lng: 78.3498 },
          { lat: 17.4200, lng: 78.3810 },
          { lat: 17.3970, lng: 78.4120 },
          { lat: 17.3780, lng: 78.4420 },
          { lat: 17.3616, lng: 78.4747 },
        ],
      },
    },
  },
];

export function matchDemoScenario(
  originQuery: string,
  destinationQuery: string
): DemoScenario | null {
  const o = originQuery.toLowerCase();
  const d = destinationQuery.toLowerCase();
  const combo = `${o} ${d}`;
  if (combo.includes('secunderabad') || combo.includes('hitech') || combo.includes('hitec')) {
    return DEMO_SCENARIOS[0];
  }
  if (combo.includes('osmania') || combo.includes('gachibowli')) {
    return DEMO_SCENARIOS[1];
  }
  if (combo.includes('iiit') || combo.includes('charminar')) {
    return DEMO_SCENARIOS[2];
  }
  return null;
}
