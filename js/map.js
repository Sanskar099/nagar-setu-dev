// Interactive Leaflet map wrapper with custom SVG pins, theme-aware tiles, and offline safety

import { getCategory } from './categories.js';

const LIGHT_TILES = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
const DARK_TILES = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
const FALLBACK_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class CivicMap {
  constructor(containerId, { onSelectOffice } = {}) {
    this.containerId = containerId;
    this.onSelectOffice = onSelectOffice;
    this.map = null;
    this.tileLayer = null;
    this.markersLayer = null;
    this.radiusCircle = null;
    this.centerMarker = null;
    this.markersById = new Map();
    this.isReady = false;
    this.theme = 'light';
    this.activeId = null;
  }

  init(theme = 'light') {
    this.theme = theme;
    const container = document.getElementById(this.containerId);
    if (!container) return false;

    if (typeof window.L === 'undefined') {
      container.innerHTML = `
        <div class="map-offline-fallback">
          <div class="map-offline-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
          </div>
          <h3>Map preview unavailable offline</h3>
          <p>Reconnect to the internet to load the interactive map. You can still browse all cached and curated office details in the list.</p>
        </div>
      `;
      return false;
    }

    if (this.isReady) return true;

    this.map = window.L.map(this.containerId, {
      zoomControl: false,
      attributionControl: true
    }).setView([28.6289, 77.2195], 12);

    window.L.control.zoom({ position: 'bottomright' }).addTo(this.map);

    this.setTileTheme(theme);
    this.markersLayer = window.L.layerGroup().addTo(this.map);
    this.isReady = true;
    return true;
  }

  setTileTheme(theme) {
    this.theme = theme;
    if (!this.map) return;
    if (this.tileLayer) {
      this.map.removeLayer(this.tileLayer);
    }
    const url = theme === 'dark' ? DARK_TILES : LIGHT_TILES;
    this.tileLayer = window.L.tileLayer(url, {
      attribution: TILE_ATTR,
      maxZoom: 19,
      subdomains: 'abcd'
    });
    this.tileLayer.on('tileerror', () => {
      // Fallback to standard OSM tiles if CARTO is unreachable
      if (this.tileLayer && this.tileLayer._url !== FALLBACK_TILES) {
        this.map.removeLayer(this.tileLayer);
        this.tileLayer = window.L.tileLayer(FALLBACK_TILES, {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19
        }).addTo(this.map);
      }
    });
    this.tileLayer.addTo(this.map);
  }

  invalidateSize() {
    if (this.map) {
      setTimeout(() => this.map.invalidateSize(), 120);
    }
  }

  setSearchArea(lat, lng, radiusKm = 5, label = '') {
    if (!this.isReady) return;

    if (this.radiusCircle) this.map.removeLayer(this.radiusCircle);
    if (this.centerMarker) this.map.removeLayer(this.centerMarker);

    this.radiusCircle = window.L.circle([lat, lng], {
      radius: radiusKm * 1000,
      color: '#2563eb',
      weight: 1.5,
      dashArray: '6 6',
      fillColor: '#3b82f6',
      fillOpacity: 0.06,
      interactive: false
    }).addTo(this.map);

    const pulseIcon = window.L.divIcon({
      className: 'center-pin-wrapper',
      html: `<div class="center-pin" title="${escapeHtml(label)}"><span></span></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });

    this.centerMarker = window.L.marker([lat, lng], { icon: pulseIcon, zIndexOffset: 500 })
      .bindPopup(`<div class="map-popup"><strong>Search Area</strong><p>${escapeHtml(label || 'Selected Location')}</p></div>`)
      .addTo(this.map);
  }

  renderMarkers(items, { fitBounds = true } = {}) {
    if (!this.isReady) return;

    this.markersLayer.clearLayers();
    this.markersById.clear();

    const coords = [];

    items.forEach((item) => {
      if (item.lat == null || item.lng == null) return;
      if (item.hasExactPin === false) return; // Don't stack approximate India Post PIN items on center

      const cat = getCategory(item.category);
      const isSelected = item.id === this.activeId;

      const icon = window.L.divIcon({
        className: 'civic-marker-wrapper',
        html: `
          <div class="civic-marker ${isSelected ? 'is-active' : ''}" style="--pin-color: ${cat.color};">
            <span class="civic-marker-inner">${cat.icon}</span>
          </div>
        `,
        iconSize: isSelected ? [40, 40] : [32, 32],
        iconAnchor: isSelected ? [20, 40] : [16, 32],
        popupAnchor: [0, isSelected ? -36 : -30]
      });

      const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${item.lat},${item.lng}`)}`;
      const popupHtml = `
        <div class="map-popup">
          <div class="map-popup-badge" style="color:${cat.color};background:${cat.bg}">${escapeHtml(cat.label)}</div>
          <strong class="map-popup-title">${escapeHtml(item.name)}</strong>
          <p class="map-popup-addr">${escapeHtml(item.address)}</p>
          <div class="map-popup-actions">
            ${item.phone ? `<a class="popup-btn popup-btn-call" href="tel:${escapeHtml(item.phone.replace(/[^\d+]/g, ''))}">Call</a>` : ''}
            <a class="popup-btn popup-btn-dir" href="${directionsUrl}" target="_blank" rel="noopener">Directions</a>
            <button type="button" class="popup-btn popup-btn-info" data-popup-id="${escapeHtml(item.id)}">Details</button>
          </div>
        </div>
      `;

      const marker = window.L.marker([item.lat, item.lng], {
        icon,
        zIndexOffset: isSelected ? 900 : 100
      });

      marker.bindPopup(popupHtml, { maxWidth: 270, minWidth: 210 });
      marker.on('click', () => {
        if (this.onSelectOffice) this.onSelectOffice(item.id, { fromMap: true });
      });
      marker.on('popupopen', (e) => {
        const el = e.popup.getElement();
        if (!el) return;
        const btn = el.querySelector('[data-popup-id]');
        if (btn) {
          btn.addEventListener('click', () => {
            if (this.onSelectOffice) this.onSelectOffice(item.id, { openDrawer: true });
          });
        }
      });

      marker.addTo(this.markersLayer);
      this.markersById.set(item.id, marker);
      coords.push([item.lat, item.lng]);
    });

    if (fitBounds && coords.length > 0) {
      const bounds = window.L.latLngBounds(coords);
      if (this.centerMarker) bounds.extend(this.centerMarker.getLatLng());
      this.map.fitBounds(bounds, { padding: [46, 46], maxZoom: 15 });
    } else if (fitBounds && this.centerMarker) {
      this.map.setView(this.centerMarker.getLatLng(), 13);
    }
  }

  focusOffice(item, { openPopup = true } = {}) {
    this.activeId = item?.id || null;
    if (!this.isReady || !item) return;

    const marker = this.markersById.get(item.id);
    if (marker) {
      const target = marker.getLatLng();
      this.map.flyTo(target, Math.max(this.map.getZoom(), 15), { duration: 0.45 });
      if (openPopup) {
        setTimeout(() => marker.openPopup(), 260);
      }
    } else if (item.lat != null && item.lng != null) {
      this.map.flyTo([item.lat, item.lng], 14, { duration: 0.45 });
    }
  }
}
