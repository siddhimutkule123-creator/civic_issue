import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Complaint } from '../types/civic';
import { getCategoryMeta } from '../utils/workflow';

const DEFAULT_LAT = Number(import.meta.env.VITE_DEFAULT_MAP_LAT || 28.6139);
const DEFAULT_LNG = Number(import.meta.env.VITE_DEFAULT_MAP_LNG || 77.209);

function createPinIcon(color = '#0f2342'): L.DivIcon {
  return L.divIcon({
    className: 'civic-map-pin',
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 2px 8px rgba(15,35,66,0.45);"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

interface CivicMapPickerProps {
  latitude: number;
  longitude: number;
  onSelectLocation?: (lat: number, lng: number) => void;
  interactive?: boolean;
  heightClassName?: string;
  ariaLabel?: string;
}

export function CivicMapPicker({
  latitude,
  longitude,
  onSelectLocation,
  interactive = true,
  heightClassName = 'h-72',
  ariaLabel = 'Complaint location map',
}: CivicMapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  const safeLat = Number.isFinite(latitude) ? latitude : DEFAULT_LAT;
  const safeLng = Number.isFinite(longitude) ? longitude : DEFAULT_LNG;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    try {
      const map = L.map(el, {
        center: [safeLat, safeLng],
        zoom: 15,
        scrollWheelZoom: interactive,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      const marker = L.marker([safeLat, safeLng], {
        draggable: interactive,
        icon: createPinIcon('#0d9488'),
      }).addTo(map);

      if (interactive) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onSelectRef.current?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        });

        map.on('click', (event: L.LeafletMouseEvent) => {
          const { lat, lng } = event.latlng;
          marker.setLatLng([lat, lng]);
          onSelectRef.current?.(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
        });
      }

      mapRef.current = map;
      markerRef.current = marker;
    } catch {
      // Graceful fallback in non-canvas test environments.
    }

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    markerRef.current.setLatLng([safeLat, safeLng]);
    mapRef.current.setView([safeLat, safeLng], mapRef.current.getZoom(), { animate: true });
  }, [safeLat, safeLng]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel}
      className={`w-full overflow-hidden rounded-xl border border-slate-300 bg-slate-100 ${heightClassName}`}
    />
  );
}

interface CivicMapDistributionProps {
  complaints: Complaint[];
  onSelectComplaint?: (complaint: Complaint) => void;
  heightClassName?: string;
}

const STATUS_PIN_COLORS: Record<Complaint['status'], string> = {
  Submitted: '#475569',
  'Under Review': '#d97706',
  Assigned: '#4f46e5',
  'In Progress': '#0284c7',
  Resolved: '#059669',
  Rejected: '#e11d48',
};

export function CivicMapDistribution({
  complaints,
  onSelectComplaint,
  heightClassName = 'h-80',
}: CivicMapDistributionProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectComplaint);
  onSelectRef.current = onSelectComplaint;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    try {
      const map = L.map(el, {
        center: [DEFAULT_LAT, DEFAULT_LNG],
        zoom: 12,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerRef.current = group;
    } catch {
      // Graceful fallback for headless test environments.
    }

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const coords: Array<[number, number]> = [];

    for (const complaint of complaints) {
      const { latitude, longitude, address } = complaint.location;
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;

      coords.push([latitude, longitude]);
      const marker = L.marker([latitude, longitude], {
        icon: createPinIcon(STATUS_PIN_COLORS[complaint.status] ?? '#0f2342'),
      });
      const categoryLabel = getCategoryMeta(complaint.category).shortLabel;
      marker.bindPopup(
        `<div style="min-width:180px;">
          <div style="font-weight:700;color:#0f2342;">${complaint.trackingCode}</div>
          <div style="font-size:12px;margin-top:2px;">${complaint.title.replace(/</g, '&lt;')}</div>
          <div style="font-size:11px;color:#475569;margin-top:4px;">${categoryLabel} • ${complaint.status}</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px;">${address.replace(/</g, '&lt;')}</div>
        </div>`
      );
      marker.on('click', () => onSelectRef.current?.(complaint));
      marker.addTo(group);
    }

    if (coords.length > 0) {
      const bounds = L.latLngBounds(coords);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [complaints]);

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        role="region"
        aria-label={`Geographic distribution map showing ${complaints.length} complaints`}
        className={`w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${heightClassName}`}
      />
      <p className="text-xs text-slate-500">
        Showing {complaints.length} geo-located complaint pin{complaints.length === 1 ? '' : 's'} on
        OpenStreetMap. Select any marker to inspect status and tracking code.
      </p>
    </div>
  );
}
