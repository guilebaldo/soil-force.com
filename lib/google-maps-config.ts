/** Default map center: San Antonio, TX (Soil Force service area). */
export const SAN_ANTONIO_CENTER = { lat: 29.4241, lng: -98.4936 } as const;

/** Bounds bias for Places autocomplete (~greater San Antonio). */
export const SAN_ANTONIO_BOUNDS = {
  south: 29.15,
  west: -98.85,
  north: 29.72,
  east: -98.22,
} as const;

export function getGoogleMapsApiKey(): string | undefined {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  return key || undefined;
}

let loadPromise: Promise<void> | null = null;

/** Bootstrap Maps JS (Places API New via importLibrary — no legacy places library). */
export function loadGoogleMapsApi(apiKey: string): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Maps can only load in the browser"));
  }

  const ready = () =>
    typeof google !== "undefined" &&
    typeof google.maps?.importLibrary === "function";

  if (ready()) {
    return Promise.resolve();
  }
  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = new Promise((resolve, reject) => {
    const id = "soil-force-google-maps";
    const existing = document.getElementById(id) as HTMLScriptElement | null;
    if (existing) {
      const onReady = () => {
        if (ready()) resolve();
        else reject(new Error("Google Maps failed to initialize"));
      };
      existing.addEventListener("load", onReady, { once: true });
      if (ready()) resolve();
      return;
    }

    const script = document.createElement("script");
    script.id = id;
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&loading=async`;
    script.onload = () => {
      const deadline = Date.now() + 10_000;
      const tick = () => {
        if (ready()) {
          resolve();
          return;
        }
        if (Date.now() > deadline) {
          loadPromise = null;
          reject(new Error("Google Maps failed to initialize"));
          return;
        }
        requestAnimationFrame(tick);
      };
      tick();
    };
    script.onerror = () => {
      loadPromise = null;
      reject(new Error("Failed to load Google Maps"));
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}

export async function importPlacesLibrary(): Promise<google.maps.PlacesLibrary> {
  await loadGoogleMapsApi(getGoogleMapsApiKey()!);
  return google.maps.importLibrary("places") as Promise<google.maps.PlacesLibrary>;
}