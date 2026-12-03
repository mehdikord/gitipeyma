import type { Settings } from '../modules/settings/definitions';
import type { Locale } from '../i18n/config';

export type MapLinks = {
  // The place itself on Google Maps
  placeUrl: string;
  // Turn-by-turn directions to it
  directionsUrl: string;
  // The embeddable map with a pin on it; null without coordinates
  embedUrl: string | null;
};

const isPoint = (lat: number, lng: number) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/** Google Maps links for an exact point: the pin, directions to it and the embeddable map. None need an API key. */
export function pointMap(lat: number, lng: number, locale: Locale): MapLinks | null {
  if (!isPoint(lat, lng)) return null;
  const at = `${lat},${lng}`;
  return {
    placeUrl: `https://www.google.com/maps/search/?api=1&query=${at}`,
    directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${at}`,
    embedUrl: `https://maps.google.com/maps?q=${at}&z=17&hl=${locale}&output=embed`,
  };
}

/**
 * The head office on Google Maps, from the "map" settings: the place page (the link pasted in the admin
 * panel), turn-by-turn directions to it, and the embeddable map.
 */
export function officeMap(settings: Pick<Settings, 'map_url' | 'map_latitude' | 'map_longitude'>, locale: Locale): MapLinks {
  const point = pointMap(Number.parseFloat(settings.map_latitude), Number.parseFloat(settings.map_longitude), locale);
  const placeUrl = settings.map_url.trim() || point?.placeUrl || '';
  return {
    placeUrl,
    directionsUrl: point?.directionsUrl ?? placeUrl,
    embedUrl: point?.embedUrl ?? null,
  };
}

/** An office's own pin, chosen on the map in the admin panel. Office.at is [longitude, latitude]. */
export const officePointMap = (office: { at: readonly [number, number] }, locale: Locale) => pointMap(office.at[1], office.at[0], locale);
