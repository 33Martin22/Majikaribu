// Interactive map of water shops (Leaflet + OpenStreetMap).
//
// Markers come from shopService.list(), the same call the "Find water" page
// uses. In mock mode that returns the sandbox sample shops; with the real
// backend it returns verified shops from GET /api/v1/shops/, so the map fills
// itself with live data without any change here.
//
// We use plain Leaflet with useRef/useEffect (no react-leaflet wrapper) to keep
// dependencies small. This file is lazy-loaded, so Leaflet only downloads when
// the footer scrolls into view.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { USE_MOCK } from '../../services/config';
import { shopService } from '../../services/shopService';

const NAIROBI = [-1.2864, 36.8172];
const TILE_URL = import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const pinIcon = L.divIcon({
  className: 'mk-pin',
  html: '<span class="mk-pin-body"><i class="bi bi-droplet-fill"></i></span>',
  iconSize: [34, 42],
  iconAnchor: [17, 40],
  popupAnchor: [0, -36],
});

// Popup content built with DOM methods (never innerHTML) because shop names
// come from the API.
function buildPopup(shop, onOpen) {
  const root = document.createElement('div');
  root.className = 'mk-popup';
  const name = document.createElement('strong');
  name.textContent = shop.name;
  const meta = document.createElement('div');
  meta.className = 'mk-popup-meta';
  meta.textContent = `${shop.estate} · Open ${shop.opening_time}–${shop.closing_time}`;
  const tag = document.createElement('span');
  tag.className = `mk-popup-tag ${USE_MOCK ? 'is-sample' : 'is-verified'}`;
  tag.textContent = USE_MOCK ? 'Sample listing' : 'Verified shop';
  const link = document.createElement('a');
  link.href = `/shops/${shop.id}`;
  link.textContent = 'View prices and order';
  link.addEventListener('click', (e) => { e.preventDefault(); onOpen(shop.id); });
  root.append(name, meta, tag, link);
  return root;
}

export default function ShopMap() {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const [count, setCount] = useState(null);

  // Create the map once.
  useEffect(() => {
    const map = L.map(containerRef.current, {
      center: NAIROBI,
      zoom: 11,
      scrollWheelZoom: false, // don't hijack page scrolling; enabled after a click
      attributionControl: true,
    });
    L.tileLayer(TILE_URL, { maxZoom: 18, attribution: ATTRIBUTION }).addTo(map);
    map.on('click focus', () => map.scrollWheelZoom.enable());
    map.on('blur mouseout', () => map.scrollWheelZoom.disable());
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
  }, []);

  // Load shops and add a marker for each.
  useEffect(() => {
    let cancelled = false;
    const layer = L.layerGroup();
    shopService.list()
      .then((shops) => {
        const map = mapRef.current;
        if (cancelled || !map) return;
        const located = shops.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng));
        located.forEach((shop) => {
          L.marker([shop.lat, shop.lng], { icon: pinIcon, title: shop.name, alt: shop.name, keyboard: true })
            .bindPopup(() => buildPopup(shop, (id) => navigate(`/shops/${id}`)))
            .addTo(layer);
        });
        layer.addTo(map);
        if (located.length) map.fitBounds(L.latLngBounds(located.map((s) => [s.lat, s.lng])), { padding: [30, 30], maxZoom: 13 });
        setCount(located.length);
      })
      .catch(() => { if (!cancelled) setCount(0); });
    return () => { cancelled = true; layer.remove(); };
  }, [navigate]);

  return (
    <div>
      <div ref={containerRef} className="footer-map" role="region" aria-label="Map of water shops. Use arrow keys to pan and plus or minus to zoom." />
      <p className="footer-map-caption mb-0">
        {count === null && 'Loading shop locations…'}
        {count === 0 && 'Shop locations will appear here once shops are verified.'}
        {count > 0 && (USE_MOCK
          ? `${count} sample locations for preview. Verified shops will be shown here when the platform goes live.`
          : `${count} verified shops. Tap a pin for details.`)}
      </p>
    </div>
  );
}
