import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Star, X } from 'lucide-react';
import { PlaceSelection } from '../types/commute';
import { emitQuotaExceeded, isQuotaOrAuthError } from '../lib/quotaGuard';

interface PlaceAutocompleteInputProps {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  selectedPlace: PlaceSelection | null;
  placesLib?: google.maps.PlacesLibrary | null;
  onChangeText: (text: string) => void;
  onSelectPlace: (place: PlaceSelection) => void;
  onClear: () => void;
  onApiError?: (message: string, isQuota: boolean) => void;
  markerLabel: string;
  markerColorClass: string;
  disabled?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onRemoveStop?: () => void;
}

interface PredictionItem {
  id: string;
  mainText: string;
  secondaryText: string;
  rawPrediction: google.maps.places.PlacePrediction;
}

export function PlaceAutocompleteInput({
  id,
  label,
  placeholder,
  value,
  selectedPlace,
  placesLib = null,
  onChangeText,
  onSelectPlace,
  onClear,
  onApiError,
  markerLabel,
  markerColorClass,
  disabled = false,
  isFavorite = false,
  onToggleFavorite,
  onRemoveStop,
}: PlaceAutocompleteInputProps) {
  const [predictions, setPredictions] = useState<PredictionItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const requestIdRef = useRef(0);
  const lastSettledInputRef = useRef<string>('');
  const onApiErrorRef = useRef(onApiError);
  const userTypingRef = useRef(false);

  useEffect(() => {
    onApiErrorRef.current = onApiError;
  });

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const trimmed = value.trim();

    if (!userTypingRef.current || trimmed.length < 3) {
      setPredictions([]);
      setIsOpen(false);
      setIsLoading(false);
      return;
    }

    if (selectedPlace && selectedPlace.name === trimmed) {
      setPredictions([]);
      setIsOpen(false);
      return;
    }

    if (!placesLib) {
      return;
    }

    if (lastSettledInputRef.current === trimmed) {
      return;
    }

    const timer = window.setTimeout(async () => {
      const reqId = ++requestIdRef.current;
      setIsLoading(true);
      setLocalError(null);

      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }

        const { suggestions } =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: trimmed,
            sessionToken: sessionTokenRef.current,
            language: 'en',
            region: 'in',
            locationBias: { lat: 17.4239, lng: 78.4738 },
          });

        if (reqId !== requestIdRef.current) return;
        lastSettledInputRef.current = trimmed;

        const items: PredictionItem[] = (suggestions || [])
          .filter((s) => s.placePrediction)
          .slice(0, 5)
          .map((s) => {
            const p = s.placePrediction!;
            return {
              id: p.placeId || p.text.toString(),
              mainText: p.mainText?.text || p.text.toString(),
              secondaryText: p.secondaryText?.text || '',
              rawPrediction: p,
            };
          });

        setPredictions(items);
        setIsOpen(items.length > 0);
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        lastSettledInputRef.current = trimmed;
        setPredictions([]);
        setIsOpen(false);
        const quota = isQuotaOrAuthError(err);
        if (quota) emitQuotaExceeded();
        const msg = quota
          ? 'Places quota reached — try Demo Mode.'
          : 'Could not load place suggestions.';
        setLocalError(msg);
        onApiErrorRef.current?.(msg, quota);
      } finally {
        if (reqId === requestIdRef.current) {
          setIsLoading(false);
        }
      }
    }, 320);

    return () => {
      window.clearTimeout(timer);
    };
  }, [value, placesLib, selectedPlace]);

  async function handleSelect(item: PredictionItem) {
    userTypingRef.current = false;
    setIsOpen(false);
    setPredictions([]);
    setLocalError(null);
    setIsLoading(true);

    try {
      const place = item.rawPrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location'],
      });

      const loc = place.location;
      if (!loc) {
        setLocalError('Selected place has no coordinates.');
        return;
      }

      const selection: PlaceSelection = {
        name: place.displayName || item.mainText,
        address: place.formattedAddress || item.secondaryText || item.mainText,
        placeId: place.id || item.id,
        location: { lat: loc.lat(), lng: loc.lng() },
      };

      sessionTokenRef.current = null;
      lastSettledInputRef.current = selection.name;
      onSelectPlace(selection);
    } catch (err) {
      const quota = isQuotaOrAuthError(err);
      if (quota) emitQuotaExceeded();
      const msg = quota
        ? 'Places quota reached — try Demo Mode.'
        : 'Unable to fetch place details.';
      setLocalError(msg);
      onApiErrorRef.current?.(msg, quota);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div ref={containerRef} className="relative min-w-0">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="flex items-center gap-2 rounded-[14px] border border-white/20 bg-white/10 px-2.5 py-2 focus-within:border-white/55 focus-within:bg-white/16 transition-colors">
        <span
          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white ring-1 ring-white/50 ${markerColorClass}`}
          aria-hidden="true"
        >
          {markerLabel}
        </span>
        <input
          id={id}
          type="text"
          value={value}
          disabled={disabled}
          onChange={(e) => {
            userTypingRef.current = true;
            lastSettledInputRef.current = '';
            setLocalError(null);
            onChangeText(e.target.value);
          }}
          onFocus={() => {
            if (predictions.length > 0) setIsOpen(true);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full min-w-0 bg-transparent text-[13.5px] font-medium text-white placeholder:text-white/55 focus:outline-none disabled:opacity-60"
        />
        {onToggleFavorite && value.trim() && (
          <button
            type="button"
            onClick={onToggleFavorite}
            className={`shrink-0 rounded-full p-1 transition-colors ${
              isFavorite
                ? 'text-amber-300 bg-transparent hover:bg-white/12'
                : 'text-white/55 bg-transparent hover:text-amber-200 hover:bg-white/12'
            }`}
            aria-label={isFavorite ? `Remove ${label} from favorites` : `Save ${label} to favorites`}
            title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Star
              className="h-3.5 w-3.5"
              strokeWidth={1.9}
              fill={isFavorite ? 'currentColor' : 'none'}
            />
          </button>
        )}
        {(value || onRemoveStop) && (
          <button
            type="button"
            onClick={() => {
              if (value) {
                userTypingRef.current = false;
                lastSettledInputRef.current = '';
                setPredictions([]);
                setIsOpen(false);
                setLocalError(null);
                onClear();
              } else if (onRemoveStop) {
                onRemoveStop();
              }
            }}
            className="shrink-0 rounded-full p-1 text-white/60 hover:bg-white/15 hover:text-white transition-colors"
            aria-label={value ? `Clear ${label}` : `Remove ${label}`}
            title={value ? `Clear ${label}` : `Remove ${label}`}
          >
            <X className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        )}
      </div>

      {localError && (
        <p className="mt-1 px-1 text-[11.5px] text-amber-200">{localError}</p>
      )}

      {isOpen && (predictions.length > 0 || isLoading) && (
        <div
          role="listbox"
          aria-label={`${label} suggestions`}
          className="glass-card-popup enter-popup absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden"
        >
          {predictions.map((item) => (
            <button
              key={item.id}
              type="button"
              role="option"
              onClick={() => handleSelect(item)}
              className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left text-sm hover:bg-white/12 transition-colors border-b border-white/12 last:border-b-0"
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-white/75" strokeWidth={1.8} />
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium text-white">{item.mainText}</div>
                {item.secondaryText && (
                  <div className="truncate text-[11.5px] text-white/65">{item.secondaryText}</div>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
