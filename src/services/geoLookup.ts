/**
 * Utilitário leve e tolerante a falhas/offline para geocodificação e altitude real.
 * Usa Open-Meteo (geocoding + elevation) como fonte primária e Nominatim como fallback.
 */

export interface GeoLookupResult {
  latitude: number;
  longitude: number;
  altitudeM?: number;
  displayName?: string;
  source: 'open-meteo' | 'nominatim';
}

export async function fetchElevationM(lat: number, lon: number): Promise<number | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/elevation?latitude=${encodeURIComponent(lat.toFixed(5))}&longitude=${encodeURIComponent(lon.toFixed(5))}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const val = Array.isArray(data?.elevation) ? data.elevation[0] : data?.elevation;
    return typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : null;
  } catch {
    return null;
  }
}

export async function geocodeLocation(query: string): Promise<GeoLookupResult | null> {
  const clean = query.trim();
  if (!clean) return null;

  // 1) Open-Meteo Geocoding (retorna latitude, longitude e elevation em uma chamada)
  try {
    const primary = clean.split(',')[0].trim();
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(primary)}&count=5&language=pt&format=json`
    );
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.results) && data.results.length > 0) {
        const lowerFull = clean.toLowerCase();
        // Prioriza Brasil e correspondência de estado/município se informado
        const brResults = data.results.filter((r: { country_code?: string }) => r.country_code === 'BR');
        const pool = brResults.length > 0 ? brResults : data.results;
        const best =
          pool.find((r: { admin1?: string; name?: string }) => {
            const admin = (r.admin1 ?? '').toLowerCase();
            return admin && lowerFull.includes(admin);
          }) ?? pool[0];

        const lat = Number(Number(best.latitude).toFixed(5));
        const lon = Number(Number(best.longitude).toFixed(5));
        const alt =
          typeof best.elevation === 'number' && Number.isFinite(best.elevation)
            ? Math.round(best.elevation)
            : (await fetchElevationM(lat, lon)) ?? undefined;
        return {
          latitude: lat,
          longitude: lon,
          altitudeM: alt,
          displayName: [best.name, best.admin1, best.country].filter(Boolean).join(', '),
          source: 'open-meteo',
        };
      }
    }
  } catch {
    // Fallback para Nominatim
  }

  // 2) Fallback: OpenStreetMap Nominatim + Open-Meteo Elevation
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${encodeURIComponent(clean)}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;
    const lat = Number(parseFloat(data[0].lat).toFixed(5));
    const lon = Number(parseFloat(data[0].lon).toFixed(5));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    const alt = (await fetchElevationM(lat, lon)) ?? undefined;
    return {
      latitude: lat,
      longitude: lon,
      altitudeM: alt,
      displayName: data[0].display_name,
      source: 'nominatim',
    };
  } catch {
    return null;
  }
}
