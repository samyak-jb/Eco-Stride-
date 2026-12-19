import React, { useEffect, useState } from 'react';
import { Thermometer, Wind } from 'lucide-react';
import { LatLngPoint } from '../types/commute';

interface EnvironmentTagProps {
  location: LatLngPoint;
}

interface EnvReading {
  tempC: number | null;
  aqi: number | null;
}

function getAqiLabel(aqi: number): string {
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Moderate';
  if (aqi <= 150) return 'Sensitive';
  if (aqi <= 200) return 'Unhealthy';
  return 'Poor';
}

export function EnvironmentTag({ location }: EnvironmentTagProps) {
  const [reading, setReading] = useState<EnvReading>({ tempC: null, aqi: null });
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const latKey = location.lat.toFixed(2);
  const lngKey = location.lng.toFixed(2);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function load() {
      setStatus('loading');
      try {
        const [weatherRes, aqiRes] = await Promise.all([
          fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${latKey}&longitude=${lngKey}&current=temperature_2m`,
            { signal: controller.signal }
          ),
          fetch(
            `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latKey}&longitude=${lngKey}&current=us_aqi`,
            { signal: controller.signal }
          ),
        ]);

        let tempC: number | null = null;
        let aqi: number | null = null;

        if (weatherRes.ok) {
          const wJson = await weatherRes.json();
          if (typeof wJson?.current?.temperature_2m === 'number') {
            tempC = wJson.current.temperature_2m;
          }
        }
        if (aqiRes.ok) {
          const aJson = await aqiRes.json();
          if (typeof aJson?.current?.us_aqi === 'number') {
            aqi = Math.round(aJson.current.us_aqi);
          }
        }

        if (cancelled) return;
        if (tempC === null && aqi === null) {
          setStatus('error');
          return;
        }
        setReading({ tempC, aqi });
        setStatus('ready');
      } catch {
        if (!cancelled) {
          setStatus('error');
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [latKey, lngKey]);

  return (
    <div
      className="glass-chip enter-chip sheen-once inline-flex items-center gap-2.5 text-[13px] font-medium whitespace-nowrap shrink-0"
      aria-live="polite"
    >
      {status === 'loading' && (
        <span className="text-white/75">Checking temp & AQI...</span>
      )}

      {status === 'error' && (
        <span className="text-white/70">Live temp & AQI unavailable</span>
      )}

      {status === 'ready' && (
        <>
          {reading.tempC !== null && (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Thermometer className="h-3.5 w-3.5 text-white/85" strokeWidth={2} />
              <span>{Math.round(reading.tempC)}°C</span>
            </span>
          )}
          {reading.tempC !== null && reading.aqi !== null && (
            <span className="text-white/40" aria-hidden="true">
              ·
            </span>
          )}
          {reading.aqi !== null && (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Wind className="h-3.5 w-3.5 text-white/85" strokeWidth={2} />
              <span>
                AQI {reading.aqi} {getAqiLabel(reading.aqi)}
              </span>
            </span>
          )}
        </>
      )}
    </div>
  );
}
