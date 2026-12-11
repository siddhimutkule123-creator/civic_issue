export interface GeocodedResult {
  latitude: number;
  longitude: number;
  address: string;
}

const DEFAULT_TIMEOUT_MS = 5000;

export async function reverseGeocode(
  latitude: number,
  longitude: number
): Promise<string> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      latitude
    )}&lon=${encodeURIComponent(longitude)}`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
    if (!response.ok) {
      throw new Error('Geocoding service returned an error.');
    }
    const data = (await response.json()) as { display_name?: string };
    return data.display_name || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
  } catch {
    return `Pin at ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function forwardGeocode(query: string): Promise<GeocodedResult | null> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return null;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(
      trimmed
    )}`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
    if (!response.ok) {
      return null;
    }
    const results = (await response.json()) as Array<{
      lat: string;
      lon: string;
      display_name: string;
    }>;
    const top = results[0];
    if (!top) return null;

    return {
      latitude: Number(top.lat),
      longitude: Number(top.lon),
      address: top.display_name,
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}
