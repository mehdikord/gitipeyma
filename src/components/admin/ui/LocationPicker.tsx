'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { LeafletMouseEvent, Map as LeafletMap, Marker } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Loader2, LocateFixed, MapPin, Search, X } from 'lucide-react';
import { FOCUS, INPUT, inputBorder } from './styles';

/**
 * Picks a place on an OpenStreetMap map: click the map or drag the pin, or search for an address,
 * or paste a Google Maps link or "lat, lng". Reads and writes the coordinates as text, the way the
 * office form keeps them. Leaflet needs the browser, so it is loaded once the picker is on screen.
 */

type Props = {
  label: string;
  latitude: string;
  longitude: string;
  onChange: (latitude: string, longitude: string) => void;
  error?: string;
  hint?: React.ReactNode;
  required?: boolean;
  tour?: string;
};

type Place = { name: string; lat: number; lng: number };

// Where the map opens when no place is chosen yet: Turkey and Iran in one view
const OVERVIEW = { center: [38.4, 42.5] as [number, number], zoom: 5 };
const PLACE_ZOOM = 16;

const round = (value: number) => String(Math.round(value * 1e6) / 1e6);
const fa = (value: string) => value.replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
const valid = (lat: number, lng: number) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/** Coordinates written into the search box: "41.01, 28.95", or a Google Maps link that holds them. */
export function coordinatesIn(text: string): { lat: number; lng: number } | null {
  const western = text.replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))).replace(/٫/g, '.');
  const patterns = [
    // The pin itself in a place link: ...!3d41.0124164!4d28.9536135
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    // ?q=41.01,28.95 or ?query=... or &destination=...
    /[?&](?:q|query|ll|destination)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    // The camera of a map link: /@41.0124164,28.9536135,17z
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    // Just the two numbers
    /^\s*(-?\d+(?:\.\d+)?)\s*[,،\s]\s*(-?\d+(?:\.\d+)?)\s*$/,
  ];
  for (const pattern of patterns) {
    const match = western.match(pattern);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (valid(lat, lng)) return { lat, lng };
    }
  }
  return null;
}

// The pin, drawn rather than loaded from Leaflet's image files (which a bundler does not serve)
const PIN_HTML = `
<svg width="36" height="46" viewBox="0 0 36 46" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M18 45C18 45 34 28.6 34 17.5C34 8.4 26.8 1 18 1C9.2 1 2 8.4 2 17.5C2 28.6 18 45 18 45Z" fill="#094BAF" stroke="#fff" stroke-width="2"/>
  <circle cx="18" cy="17.5" r="6.5" fill="#C6A15B" stroke="#fff" stroke-width="2"/>
</svg>`;

export const LocationPicker: React.FC<Props> = ({ label, latitude, longitude, onChange, error, hint, required, tour }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const placeMarkerRef = useRef<((lat: number, lng: number, fly?: boolean) => void) | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<Place[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const lat = Number.parseFloat(latitude);
  const lng = Number.parseFloat(longitude);
  const hasPoint = latitude.trim() !== '' && longitude.trim() !== '' && valid(lat, lng);

  // The map, made once
  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | null = null;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !boxRef.current) return;

      const start = hasPoint ? { center: [lat, lng] as [number, number], zoom: PLACE_ZOOM } : OVERVIEW;
      const map = L.map(boxRef.current, { center: start.center, zoom: start.zoom, zoomControl: true, attributionControl: true });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        subdomains: 'abc',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
      }).addTo(map);
      map.attributionControl.setPrefix(false);

      const icon = L.divIcon({ html: PIN_HTML, className: 'location-picker-pin', iconSize: [36, 46], iconAnchor: [18, 45] });
      const place = (pointLat: number, pointLng: number, fly = false) => {
        if (!markerRef.current) {
          markerRef.current = L.marker([pointLat, pointLng], { icon, draggable: true, keyboard: true, title: 'موقعیت انتخاب‌شده (قابل جابه‌جایی)' }).addTo(map);
          markerRef.current.on('dragend', () => {
            const at = markerRef.current!.getLatLng();
            onChangeRef.current(round(at.lat), round(at.lng));
          });
        } else {
          markerRef.current.setLatLng([pointLat, pointLng]);
        }
        if (fly) map.flyTo([pointLat, pointLng], Math.max(map.getZoom(), PLACE_ZOOM), { duration: 0.8 });
      };
      placeMarkerRef.current = place;
      if (hasPoint) place(lat, lng);

      map.on('click', (event: LeafletMouseEvent) => {
        place(event.latlng.lat, event.latlng.lng);
        onChangeRef.current(round(event.latlng.lat), round(event.latlng.lng));
      });

      // The picker often opens inside a modal that is still growing; keep the tiles filling it
      observer = new ResizeObserver(() => map.invalidateSize());
      observer.observe(boxRef.current);
      mapRef.current = map;
      setReady(true);
    })();
    return () => {
      cancelled = true;
      observer?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
      placeMarkerRef.current = null;
    };
    // Made once; later changes to the coordinates move the pin below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Coordinates typed into the boxes move the pin too
  useEffect(() => {
    if (!ready || !hasPoint) return;
    const current = markerRef.current?.getLatLng();
    if (current && Math.abs(current.lat - lat) < 1e-7 && Math.abs(current.lng - lng) < 1e-7) return;
    placeMarkerRef.current?.(lat, lng, true);
  }, [ready, hasPoint, lat, lng]);

  const choose = (place: { lat: number; lng: number }) => {
    placeMarkerRef.current?.(place.lat, place.lng, true);
    onChange(round(place.lat), round(place.lng));
    setResults(null);
  };

  const search = async () => {
    const text = query.trim();
    if (!text) return;
    setSearchError(null);
    const pasted = coordinatesIn(text);
    if (pasted) {
      choose(pasted);
      return;
    }
    if (/^https?:\/\//i.test(text)) {
      setSearchError('مختصات در این لینک پیدا نشد. لینک کامل صفحه مکان در گوگل مپ را (نه لینک کوتاه maps.app.goo.gl) وارد کنید، یا روی نقشه کلیک کنید.');
      return;
    }
    setSearching(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=fa,en&q=${encodeURIComponent(text)}`;
      const response = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error();
      const found = (await response.json()) as { display_name: string; lat: string; lon: string }[];
      setResults(found.map((item) => ({ name: item.display_name, lat: Number(item.lat), lng: Number(item.lon) })));
    } catch {
      setSearchError('جستجو انجام نشد. اتصال اینترنت را بررسی کنید یا محل را مستقیم روی نقشه انتخاب کنید.');
    } finally {
      setSearching(false);
    }
  };

  const recenter = () => {
    if (hasPoint) mapRef.current?.flyTo([lat, lng], Math.max(mapRef.current.getZoom(), PLACE_ZOOM), { duration: 0.6 });
  };

  const locateMe = () => {
    if (!navigator.geolocation) return setSearchError('مرورگر شما موقعیت‌یابی را پشتیبانی نمی‌کند.');
    setSearchError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => choose({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => setSearchError('دسترسی به موقعیت شما داده نشد.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div data-tour={tour}>
      <p className="mb-1.5 block text-[13px] font-bold text-[#0E1B30]">
        {label}
        {required && <span className="mr-0.5 text-[#DC2626]">*</span>}
      </p>

      <div className={`overflow-hidden rounded-lg border bg-white ${error ? 'border-[#DC2626]' : 'border-[#D4DCE8]'}`}>
        {/* Search: an address, a Google Maps link or the coordinates themselves */}
        <div className="relative border-b border-[#E2E8F1] bg-[#F7F9FC] p-2">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A1B5]" />
              <input
                type="search"
                value={query}
                aria-label="جستجوی نشانی یا لینک گوگل مپ"
                placeholder="جستجوی نشانی، نام محل، لینک گوگل مپ یا مختصات (41.0124, 28.9536)"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setResults(null);
                }}
                // The picker sits inside the office form; Enter searches rather than saving
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    search();
                  }
                }}
                className={`${INPUT} ${inputBorder()} h-10 pr-9`}
              />
            </div>
            <button
              type="button"
              onClick={search}
              disabled={searching || !query.trim()}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#094BAF] px-4 text-[13px] font-bold text-white transition-colors hover:bg-[#08419A] disabled:opacity-50 ${FOCUS}`}
            >
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              جستجو
            </button>
          </div>

          {results && (
            <div className="absolute inset-x-2 top-full z-[1000] mt-1 max-h-64 overflow-y-auto rounded-lg border border-[#D4DCE8] bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-[#E2E8F1] px-3 py-2 text-[11px] font-bold text-[#5D6B82]">
                {results.length ? 'یکی از نتیجه‌ها را انتخاب کنید' : 'نتیجه‌ای پیدا نشد؛ عبارت دیگری امتحان کنید یا روی نقشه کلیک کنید.'}
                <button type="button" aria-label="بستن نتیجه‌ها" onClick={() => setResults(null)} className="rounded p-0.5 hover:bg-[#EEF2F8]">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <ul>
                {results.map((place) => (
                  <li key={`${place.lat},${place.lng}`}>
                    <button type="button" onClick={() => choose(place)} className="flex w-full items-start gap-2 px-3 py-2.5 text-start text-[13px] leading-6 text-[#0E1B30] hover:bg-[#F4F6FA]">
                      <MapPin className="mt-1 h-3.5 w-3.5 shrink-0 text-[#094BAF]" />
                      <span>{place.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {searchError && <p className="mt-1.5 px-1 text-xs leading-relaxed text-[#DC2626]">{searchError}</p>}
        </div>

        {/* The map itself; Leaflet lays out left to right whatever the page's direction */}
        {/* isolate: Leaflet's own layers stack inside the map, under the search results */}
        <div className="relative isolate">
          <div ref={boxRef} dir="ltr" className="location-picker-map h-[340px] w-full bg-[#EEF2F8] sm:h-[380px]" />
          {!ready && (
            <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm font-bold text-[#5D6B82]">
              <Loader2 className="h-5 w-5 animate-spin text-[#094BAF]" />
              در حال بارگذاری نقشه...
            </div>
          )}
          {ready && !hasPoint && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-[500] flex justify-center">
              <span className="flex items-center gap-1.5 rounded-full bg-[#0E1B30]/85 px-3.5 py-1.5 text-xs font-bold text-white shadow-lg">
                <Crosshair className="h-3.5 w-3.5" />
                برای انتخاب موقعیت دفتر، روی نقشه کلیک کنید
              </span>
            </div>
          )}
        </div>

        {/* What is chosen, and quick moves */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F1] bg-[#F7F9FC] px-3 py-2">
          <p className="flex items-center gap-1.5 text-xs text-[#3E4C63]">
            <MapPin className={`h-4 w-4 ${hasPoint ? 'text-[#094BAF]' : 'text-[#94A1B5]'}`} />
            {hasPoint ? (
              <>
                موقعیت انتخاب‌شده:
                <span dir="ltr" className="font-mono font-bold text-[#0E1B30]">
                  {fa(`${round(lat)}, ${round(lng)}`)}
                </span>
              </>
            ) : (
              <span className="text-[#94A1B5]">هنوز موقعیتی انتخاب نشده است.</span>
            )}
          </p>
          <div className="flex items-center gap-1">
            <button type="button" onClick={locateMe} className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-bold text-[#3E4C63] hover:bg-[#E6ECEE] ${FOCUS}`}>
              <LocateFixed className="h-3.5 w-3.5" />
              موقعیت فعلی من
            </button>
            {hasPoint && (
              <>
                <button type="button" onClick={recenter} className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-bold text-[#3E4C63] hover:bg-[#E6ECEE] ${FOCUS}`}>
                  <Crosshair className="h-3.5 w-3.5" />
                  نمایش پین
                </button>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${round(lat)},${round(lng)}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-bold text-[#094BAF] hover:bg-[#E7EEFA] ${FOCUS}`}
                >
                  بررسی در گوگل مپ
                </a>
              </>
            )}
          </div>
        </div>
      </div>

      {error ? <p className="mt-1.5 text-xs leading-relaxed text-[#DC2626]">{error}</p> : hint && <p className="mt-1.5 text-xs leading-relaxed text-[#5D6B82]">{hint}</p>}
    </div>
  );
};
