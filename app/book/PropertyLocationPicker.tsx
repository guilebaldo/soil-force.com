"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  getGoogleMapsApiKey,
  importPlacesLibrary,
  loadGoogleMapsApi,
  SAN_ANTONIO_BOUNDS,
  SAN_ANTONIO_CENTER,
} from "@/lib/google-maps-config";

export type PropertyLocationValue = {
  address: string;
  latitude: number | null;
  longitude: number | null;
  pinConfirmed: boolean;
};

export type LocationFieldValidation = {
  address?: string;
  locationPin?: string;
  pinConfirm?: string;
};

type Props = {
  value: PropertyLocationValue;
  onChange: (next: PropertyLocationValue) => void;
  disabled?: boolean;
  validation?: LocationFieldValidation;
  addressInputId?: string;
};

type SuggestionItem = {
  key: string;
  primary: string;
  secondary?: string;
  suggestion: google.maps.places.AutocompleteSuggestion;
};

function geolocationMessage(code: number): string {
  switch (code) {
    case 1:
      return "Location permission was denied. Search for your address or drag the pin on the map.";
    case 2:
      return "Your position could not be determined. Try again or search for your address.";
    case 3:
      return "Location request timed out. Try again or search for your address.";
    default:
      return "Could not get your location. Search for your address or drag the pin on the map.";
  }
}

export function mapsPinConfirmationRequired(): boolean {
  return Boolean(getGoogleMapsApiKey());
}

export const PROPERTY_ADDRESS_FIELD_ID = "field-address";
export const PROPERTY_PIN_CONFIRM_FIELD_ID = "field-pin-confirm";
export const PROPERTY_LOCATION_MAP_FIELD_ID = "field-location-map";

export function PropertyLocationPicker({
  value,
  onChange,
  disabled,
  validation,
  addressInputId: addressInputIdProp,
}: Props) {
  const apiKey = getGoogleMapsApiKey();
  const generatedId = useId();
  const addressInputId = addressInputIdProp ?? generatedId;
  const listboxId = `${addressInputId}-suggestions`;
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const addressInputRef = useRef<HTMLInputElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const valueRef = useRef(value);
  valueRef.current = value;
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<google.maps.Marker | null>(null);
  const geocoderRef = useRef<google.maps.Geocoder | null>(null);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(
    null
  );
  const skipAutocompleteSync = useRef(false);
  const searchSeq = useRef(0);

  const [mapsReady, setMapsReady] = useState(false);
  const [mapsError, setMapsError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [mapType, setMapType] = useState<"hybrid" | "roadmap">("roadmap");
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  const hasPin =
    value.latitude != null &&
    value.longitude != null &&
    Number.isFinite(value.latitude) &&
    Number.isFinite(value.longitude);

  const reverseGeocode = useCallback((lat: number, lng: number) => {
    if (!geocoderRef.current) return;
    setGeocoding(true);
    geocoderRef.current.geocode({ location: { lat, lng } }, (results, status) => {
      setGeocoding(false);
      const prev = valueRef.current;
      if (status !== "OK" || !results?.[0]?.formatted_address) {
        onChangeRef.current({
          ...prev,
          latitude: lat,
          longitude: lng,
          pinConfirmed: false,
        });
        return;
      }
      skipAutocompleteSync.current = true;
      if (addressInputRef.current) {
        addressInputRef.current.value = results[0].formatted_address;
      }
      onChangeRef.current({
        address: results[0].formatted_address,
        latitude: lat,
        longitude: lng,
        pinConfirmed: false,
      });
      requestAnimationFrame(() => {
        skipAutocompleteSync.current = false;
      });
    });
  }, []);

  const placePin = useCallback(
    (lat: number, lng: number, opts?: { skipReverseGeocode?: boolean }) => {
      const map = mapRef.current;
      const marker = markerRef.current;
      if (map) {
        map.panTo({ lat, lng });
        if ((map.getZoom() ?? 0) < 17) map.setZoom(17);
      }
      marker?.setPosition({ lat, lng });
      marker?.setVisible(true);
      setMapType("hybrid");
      map?.setMapTypeId("hybrid");

      const prev = valueRef.current;
      if (opts?.skipReverseGeocode) {
        onChangeRef.current({
          ...prev,
          latitude: lat,
          longitude: lng,
          pinConfirmed: false,
        });
        return;
      }
      reverseGeocode(lat, lng);
    },
    [reverseGeocode]
  );

  const resetSessionToken = useCallback(async () => {
    const { AutocompleteSessionToken } = await importPlacesLibrary();
    sessionTokenRef.current = new AutocompleteSessionToken();
  }, []);

  useEffect(() => {
    if (!apiKey) return;
    let cancelled = false;
    loadGoogleMapsApi(apiKey)
      .then(() => importPlacesLibrary())
      .then(() => {
        if (!cancelled) setMapsReady(true);
      })
      .catch((e) => {
        if (!cancelled) {
          setMapsError(e instanceof Error ? e.message : "Could not load maps");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [apiKey]);

  useEffect(() => {
    if (!mapsReady) return;
    void resetSessionToken();
  }, [mapsReady, resetSessionToken]);

  useEffect(() => {
    if (!mapsReady || !mapContainerRef.current || mapRef.current) return;

    const map = new google.maps.Map(mapContainerRef.current, {
      center: SAN_ANTONIO_CENTER,
      zoom: 11,
      mapTypeId: "roadmap",
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
    });
    mapRef.current = map;
    geocoderRef.current = new google.maps.Geocoder();

    const marker = new google.maps.Marker({
      map,
      position: SAN_ANTONIO_CENTER,
      draggable: true,
      visible: false,
      title: "Your property",
    });
    markerRef.current = marker;

    marker.addListener("dragend", () => {
      const pos = marker.getPosition();
      if (!pos) return;
      placePin(pos.lat(), pos.lng());
    });

    map.addListener("click", (e: google.maps.MapMouseEvent) => {
      if (!e.latLng) return;
      placePin(e.latLng.lat(), e.latLng.lng());
    });
  }, [mapsReady, placePin]);

  const fetchSuggestions = useCallback(
    async (input: string) => {
      const trimmed = input.trim();
      if (trimmed.length < 3) {
        setSuggestions([]);
        setSuggestionsOpen(false);
        return;
      }

      const seq = ++searchSeq.current;
      setSearching(true);
      try {
        const { AutocompleteSuggestion, AutocompleteSessionToken } =
          await importPlacesLibrary();
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }

        const { suggestions: raw } =
          await AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: trimmed,
            sessionToken: sessionTokenRef.current,
            includedRegionCodes: ["us"],
            includedPrimaryTypes: ["street_address", "premise", "subpremise"],
            locationBias: {
              north: SAN_ANTONIO_BOUNDS.north,
              south: SAN_ANTONIO_BOUNDS.south,
              east: SAN_ANTONIO_BOUNDS.east,
              west: SAN_ANTONIO_BOUNDS.west,
            },
          });

        if (seq !== searchSeq.current) return;

        const items: SuggestionItem[] = [];
        raw.forEach((suggestion, index) => {
          const prediction = suggestion.placePrediction;
          if (!prediction) return;
          const primary = prediction.mainText?.text ?? prediction.text.text ?? "Address";
          const item: SuggestionItem = {
            key: `${index}-${primary}`,
            primary,
            suggestion,
          };
          const secondary = prediction.secondaryText?.text;
          if (secondary) item.secondary = secondary;
          items.push(item);
        });

        setSuggestions(items);
        setSuggestionsOpen(items.length > 0);
      } catch {
        if (seq === searchSeq.current) {
          setSuggestions([]);
          setSuggestionsOpen(false);
        }
      } finally {
        if (seq === searchSeq.current) setSearching(false);
      }
    },
    []
  );

  const selectSuggestion = useCallback(
    async (item: SuggestionItem) => {
      setSuggestionsOpen(false);
      setSuggestions([]);
      try {
        const prediction = item.suggestion.placePrediction;
        if (!prediction) return;
        const place = prediction.toPlace();
        await place.fetchFields({
          fields: ["formattedAddress", "location", "displayName"],
        });

        const formatted =
          place.formattedAddress ?? place.displayName ?? item.primary;
        const loc = place.location;
        if (!loc) {
          onChangeRef.current({
            ...valueRef.current,
            address: formatted,
            pinConfirmed: false,
          });
          return;
        }

        const lat = loc.lat();
        const lng = loc.lng();
        skipAutocompleteSync.current = true;
        if (addressInputRef.current) {
          addressInputRef.current.value = formatted;
        }
        onChangeRef.current({
          address: formatted,
          latitude: lat,
          longitude: lng,
          pinConfirmed: false,
        });
        placePin(lat, lng, { skipReverseGeocode: true });
        await resetSessionToken();
        requestAnimationFrame(() => {
          skipAutocompleteSync.current = false;
        });
      } catch {
        setMapsError("Could not load address details. Try again or pick on the map.");
      }
    },
    [placePin, resetSessionToken]
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setMapTypeId(mapType === "hybrid" ? "hybrid" : "roadmap");
  }, [mapType, mapsReady]);

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setMapsError("Your browser does not support geolocation.");
      return;
    }
    setMapsError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        placePin(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        setLocating(false);
        setMapsError(geolocationMessage(err.code));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60_000 }
    );
  }

  if (!apiKey) {
    return (
      <div className="col-12" data-book-field="address">
        <label className="form-label fw-semibold" htmlFor={addressInputId}>
          Property address *
        </label>
        <input
          id={addressInputId}
          name="address"
          className={`form-control${validation?.address ? " book-field-invalid" : ""}`}
          required
          placeholder="Street, city, ZIP — San Antonio area"
          autoComplete="street-address"
          value={value.address}
          onChange={(e) =>
            onChange({
              ...value,
              address: e.target.value,
            })
          }
          disabled={disabled}
        />
        {validation?.address && (
          <p className="book-field-hint" role="alert">
            {validation.address}
          </p>
        )}
        <p className="form-text small text-muted mb-0">
          Enter your full street address. Map pinning is unavailable until{" "}
          <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> is configured.
        </p>
      </div>
    );
  }

  return (
    <div className="col-12 min-w-0" data-book-field="address">
      <label className="form-label fw-semibold" htmlFor={addressInputId}>
        Property address *
      </label>
      <div className="address-search-wrap min-w-0 mb-2">
        <div className="d-flex flex-column flex-sm-row gap-2 min-w-0">
          <div className="position-relative flex-grow-1 min-w-0">
            <input
              ref={addressInputRef}
              id={addressInputId}
              name="address"
              className={`form-control min-w-0${validation?.address ? " book-field-invalid" : ""}`}
              required
              defaultValue={value.address}
              placeholder="Search street address — San Antonio area"
              autoComplete="off"
              role="combobox"
              aria-expanded={suggestionsOpen}
              aria-controls={listboxId}
              aria-autocomplete="list"
              disabled={disabled || !mapsReady}
              onChange={(e) => {
                if (skipAutocompleteSync.current) return;
                const v = e.target.value;
                onChange({
                  ...value,
                  address: v,
                  pinConfirmed: false,
                });
                void fetchSuggestions(v);
              }}
              onFocus={() => {
                if (suggestions.length > 0) setSuggestionsOpen(true);
              }}
              onBlur={() => {
                setTimeout(() => setSuggestionsOpen(false), 150);
              }}
            />
            {suggestionsOpen && suggestions.length > 0 && (
              <ul
                id={listboxId}
                className="places-suggestions-list"
                role="listbox"
              >
                {suggestions.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      className="places-suggestion-btn"
                      role="option"
                      aria-selected={false}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => void selectSuggestion(item)}
                    >
                      <span className="places-suggestion-primary">{item.primary}</span>
                      {item.secondary && (
                        <span className="places-suggestion-secondary">{item.secondary}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button
            type="button"
            className="btn btn-outline-success text-nowrap"
            onClick={useCurrentLocation}
            disabled={disabled || locating || !mapsReady}
          >
            {locating ? "Locating…" : "Use my current location"}
          </button>
        </div>
        {validation?.address && (
          <p className="book-field-hint" role="alert">
            {validation.address}
          </p>
        )}
        {searching && (
          <p className="form-text small text-muted mb-0 mt-1">Searching addresses…</p>
        )}
      </div>

      {mapsError && (
        <div className="alert alert-warning py-2 small mb-2" role="alert">
          {mapsError}
        </div>
      )}

      {!mapsReady && !mapsError && (
        <p className="text-muted small mb-2">Loading map…</p>
      )}

      <div
        id={PROPERTY_LOCATION_MAP_FIELD_ID}
        data-book-field="locationPin"
        className="location-map-wrap mb-2"
        tabIndex={-1}
      >
        <div ref={mapContainerRef} className="location-map" aria-label="Property location map" />
        {mapsReady && (
          <div className="location-map-toolbar">
            <button
              type="button"
              className={`btn btn-sm ${mapType === "hybrid" ? "btn-success" : "btn-light"}`}
              onClick={() => setMapType("hybrid")}
            >
              Satellite
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mapType === "roadmap" ? "btn-success" : "btn-light"}`}
              onClick={() => setMapType("roadmap")}
            >
              Map
            </button>
          </div>
        )}
      </div>

      {validation?.locationPin && (
        <p className="book-field-hint" role="alert">
          {validation.locationPin}
        </p>
      )}

      <p className="form-text small mb-2">
        Search your address, use GPS, click the map, or drag the pin to mark your property. Satellite
        view helps verify your yard before you pay the deposit.
        {geocoding ? " Updating address…" : null}
      </p>

      {hasPin && (
        <div className="location-pin-summary p-3 mb-0" data-book-field="pinConfirm">
          <div className="small text-muted mb-2">
            Pinned: {value.latitude!.toFixed(6)}, {value.longitude!.toFixed(6)}
          </div>
          <PinConfirmCheckbox
            checked={value.pinConfirmed}
            onChange={(pinConfirmed) => onChange({ ...value, pinConfirmed })}
            disabled={disabled}
            invalid={Boolean(validation?.pinConfirm)}
            hint={validation?.pinConfirm}
          />
        </div>
      )}
      {!hasPin && validation?.pinConfirm && (
        <p className="book-field-hint" data-book-field="pinConfirm" role="alert">
          {validation.pinConfirm}
        </p>
      )}
    </div>
  );
}

function PinConfirmCheckbox({
  checked,
  onChange,
  disabled,
  invalid,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  invalid?: boolean;
  hint?: string;
}) {
  return (
    <div className="form-check">
      <input
        type="checkbox"
        className={`form-check-input${invalid ? " book-field-invalid" : ""}`}
        id={PROPERTY_PIN_CONFIRM_FIELD_ID}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        required
      />
      <label className="form-check-label fw-semibold" htmlFor={PROPERTY_PIN_CONFIRM_FIELD_ID}>
        I confirm the pin marks my property location
      </label>
      {hint && (
        <p className="book-field-hint mb-0 mt-1" role="alert">
          {hint}
        </p>
      )}
    </div>
  );
}