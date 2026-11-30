import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { MapPin, Search, Loader2 } from 'lucide-react';

export interface SelectedLocation {
  formattedAddress: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
}

interface ServiceAreaMapProps {
  lat: number | null;
  lng: number | null;
  radiusKm?: number;
  placeholder?: string;
  initialQuery?: string;
  showRadius?: boolean;
  onSelectLocation: (loc: SelectedLocation) => void;
}

const DEFAULT_INDIA_CENTER = { lat: 18.5204, lng: 73.8567 }; // Pune, Maharashtra

function dispatchQuotaIfNeeded(err: unknown) {
  const msg = String((err as any)?.message || err || '');
  if (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('Quota') ||
    msg.includes('429')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

function RadiusCircle({
  center,
  radiusKm,
}: {
  center: { lat: number; lng: number };
  radiusKm: number;
}) {
  const map = useMap();
  const circleRef = useRef<google.maps.Circle | null>(null);

  useEffect(() => {
    if (!map || !window.google?.maps?.Circle) return;
    if (!circleRef.current) {
      circleRef.current = new window.google.maps.Circle({
        map,
        center,
        radius: radiusKm * 1000,
        strokeColor: '#145DA0',
        strokeOpacity: 0.75,
        strokeWeight: 2,
        fillColor: '#1BA39C',
        fillOpacity: 0.16,
        clickable: false,
      });
    } else {
      circleRef.current.setCenter(center);
      circleRef.current.setRadius(radiusKm * 1000);
      circleRef.current.setMap(map);
    }
    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
    };
  }, [map, center.lat, center.lng, radiusKm]);

  return null;
}

function MapCameraSync({ center, zoom }: { center: { lat: number; lng: number }; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo(center);
    map.setZoom(zoom);
  }, [map, center.lat, center.lng, zoom]);
  return null;
}

function PlaceSearchInput({
  placeholder,
  initialQuery,
  onSelectLocation,
}: {
  placeholder: string;
  initialQuery?: string;
  onSelectLocation: (loc: SelectedLocation) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const [query, setQuery] = useState(initialQuery || '');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!placesLib) return;
    const trimmed = query.trim();
    if (trimmed.length < 3 || !open) {
      setSuggestions([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }
        setLoading(true);
        const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          includedRegionCodes: ['in'],
          sessionToken: sessionTokenRef.current,
        });
        setSuggestions(res.suggestions || []);
      } catch (err) {
        dispatchQuotaIfNeeded(err);
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [placesLib, query, open]);

  const handleChoose = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!suggestion.placePrediction) return;
      try {
        setLoading(true);
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'addressComponents'],
        });

        const components = place.addressComponents || [];
        const getComp = (types: string[]) =>
          components.find((c) => types.some((t) => c.types?.includes(t)))?.longText || '';

        const locality =
          getComp(['sublocality_level_1', 'sublocality', 'neighborhood']) ||
          place.displayName ||
          '';
        const city = getComp(['locality', 'administrative_area_level_2']) || '';
        const state = getComp(['administrative_area_level_1']) || '';
        const pincode = getComp(['postal_code']) || '';
        const loc = place.location;
        const nextLat = loc ? loc.lat() : DEFAULT_INDIA_CENTER.lat;
        const nextLng = loc ? loc.lng() : DEFAULT_INDIA_CENTER.lng;
        const formatted = place.formattedAddress || suggestion.placePrediction.text.text;

        setQuery(formatted);
        setOpen(false);
        setSuggestions([]);
        sessionTokenRef.current = null;

        onSelectLocation({
          formattedAddress: formatted,
          locality,
          city,
          state,
          pincode,
          lat: Number(nextLat.toFixed(6)),
          lng: Number(nextLng.toFixed(6)),
        });
      } catch (err) {
        dispatchQuotaIfNeeded(err);
      } finally {
        setLoading(false);
      }
    },
    [onSelectLocation]
  );

  return (
    <div className="relative">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#145DA0] focus:outline-none focus:ring-2 focus:ring-[#145DA0]/15"
        />
        {loading && <Loader2 className="absolute right-3 h-4 w-4 animate-spin text-[#145DA0]" />}
      </div>

      {open && suggestions.length > 0 && (
        <ul className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {suggestions.map((item, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={() => void handleChoose(item)}
                className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#145DA0]" />
                <span>{item.placePrediction?.text.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ServiceAreaMap({
  lat,
  lng,
  radiusKm = 10,
  placeholder = 'Search Indian locality, area, or PIN code (e.g., Kothrud, Pune)',
  initialQuery,
  showRadius = true,
  onSelectLocation,
}: ServiceAreaMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const center = {
    lat: lat ?? DEFAULT_INDIA_CENTER.lat,
    lng: lng ?? DEFAULT_INDIA_CENTER.lng,
  };
  const zoom = radiusKm >= 25 ? 10 : radiusKm >= 15 ? 11 : 12;

  if (!apiKey) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
        Google Maps API key is not configured yet. You can still enter your locality, city, state, and PIN code in the fields below.
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey} region="IN" language="en">
      <div className="space-y-3">
        <PlaceSearchInput
          placeholder={placeholder}
          initialQuery={initialQuery}
          onSelectLocation={onSelectLocation}
        />

        <div className="h-[300px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={center}
            defaultZoom={zoom}
            gestureHandling="cooperative"
            streetViewControl={false}
            mapTypeControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio', 'gmp_git_agentskills_v1']}
            onClick={(ev) => {
              const clicked = ev.detail?.latLng;
              if (!clicked) return;
              onSelectLocation({
                formattedAddress: initialQuery || '',
                locality: '',
                city: '',
                state: '',
                pincode: '',
                lat: Number(clicked.lat.toFixed(6)),
                lng: Number(clicked.lng.toFixed(6)),
              });
            }}
          >
            <MapCameraSync center={center} zoom={zoom} />
            <AdvancedMarker position={center}>
              <Pin background="#145DA0" borderColor="#0F487D" glyphColor="#FFFFFF" />
            </AdvancedMarker>
            {showRadius && <RadiusCircle center={center} radiusKm={radiusKm} />}
          </GoogleMap>
        </div>

        <p className="text-xs text-slate-500">
          Search a locality above or click on the map to adjust your preferred home-care centre pin.
          {showRadius ? ` Shaded zone illustrates your ${radiusKm} km travel radius.` : ''}
        </p>
      </div>
    </APIProvider>
  );
}
