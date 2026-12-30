// Main NagarSetu application controller

import { geocodeLocation, reverseGeocode, searchAuthoritiesNear, loadSeedAuthorities } from './api.js';
import { CivicMap } from './map.js';
import {
  renderQuickCities,
  renderCategoryPills,
  renderSkeletonCards,
  renderOfficeCards,
  renderDetailDrawer,
  renderHelplines,
  showToast,
  buildDirectionsUrl
} from './ui.js';

const SAVED_KEY = 'nagarsetu_saved_v1';
const THEME_KEY = 'nagarsetu_theme_v1';
const LAST_LOCATION_KEY = 'nagarsetu_last_location_v1';

const state = {
  location: null,
  radiusKm: 5,
  allItems: [],
  filteredItems: [],
  activeCategory: 'all',
  filterText: '',
  activeOfficeId: null,
  showingSavedOnly: false,
  savedMap: new Map(), // id -> office object (stored offline!)
  mobileView: 'list', // 'list' | 'map'
  loading: false,
  theme: 'light',
  deferredInstallPrompt: null
};

const els = {};
let civicMap;
let searchRequestId = 0;
let wasMapVisible = false;

function clearBusyButtons() {
  if (els.searchBtn) {
    els.searchBtn.disabled = false;
    els.searchBtn.classList.remove('is-busy');
  }
  if (els.gpsBtn) {
    els.gpsBtn.disabled = false;
    els.gpsBtn.classList.remove('is-busy');
  }
}

function loadSavedOffices() {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return;
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      state.savedMap = new Map(arr.map((it) => [it.id, it]));
    }
  } catch {
    state.savedMap = new Map();
  }
}

function persistSavedOffices() {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify([...state.savedMap.values()]));
  } catch {
    // Ignore quota errors
  }
  updateSavedCount();
}

function updateSavedCount() {
  if (els.savedCountBadge) {
    els.savedCountBadge.textContent = String(state.savedMap.size);
    els.savedCountBadge.hidden = state.savedMap.size === 0;
  }
}

function getInitialTheme() {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', theme === 'dark' ? '#0f172a' : '#1e3a8a');
  if (civicMap && civicMap.isReady) {
    civicMap.setTileTheme(theme);
  }
  if (els.themeToggleBtn) {
    els.themeToggleBtn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    els.themeToggleBtn.setAttribute('title', theme === 'dark' ? 'Light mode' : 'Dark mode');
  }
}

function applyFilters({ fitMap = false } = {}) {
  const baseList = state.showingSavedOnly ? [...state.savedMap.values()] : state.allItems;

  const q = state.filterText.trim().toLowerCase();
  const filtered = baseList.filter((item) => {
    if (state.activeCategory !== 'all' && item.category !== state.activeCategory) return false;
    if (q) {
      const hay = `${item.name} ${item.localName || ''} ${item.address} ${item.pincode || ''} ${item.services || ''} ${item.city || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  state.filteredItems = filtered;

  renderCategoryPills(els.categoryBar, baseList, state.activeCategory);
  renderOfficeCards(els.listContainer, filtered, {
    activeId: state.activeOfficeId,
    savedIds: new Set(state.savedMap.keys()),
    showingSavedOnly: state.showingSavedOnly
  });

  if (els.resultsCount) {
    els.resultsCount.textContent = state.showingSavedOnly
      ? `${filtered.length} saved office${filtered.length === 1 ? '' : 's'}`
      : `${filtered.length} authorit${filtered.length === 1 ? 'y' : 'ies'} found`;
  }

  if (civicMap && civicMap.isReady) {
    civicMap.renderMarkers(filtered, { fitBounds: fitMap });
  }
}

function setStatusBanner(message, type = 'info') {
  if (!els.statusBanner) return;
  if (!message) {
    els.statusBanner.hidden = true;
    els.statusBanner.textContent = '';
    return;
  }
  els.statusBanner.hidden = false;
  els.statusBanner.className = `status-banner status-${type}`;
  els.statusBanner.textContent = message;
}

function updateNetworkBanner() {
  if (!els.offlineBanner) return;
  els.offlineBanner.hidden = navigator.onLine;
}

async function runAreaSearch(location, { showBannerMsg = '', requestId = null } = {}) {
  if (!location) return;
  if (requestId !== null && requestId !== searchRequestId) return;
  const reqId = requestId ?? ++searchRequestId;
  if (requestId === null) clearBusyButtons();

  state.location = location;
  state.showingSavedOnly = false;
  state.activeOfficeId = null;
  els.savedToggleBtn?.classList.remove('is-active');
  closeDrawer();
  if (civicMap && civicMap.isReady) {
    civicMap.setActiveOffice(null);
    civicMap.clearPendingFocus();
  }

  try {
    localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify({ lat: location.lat, lng: location.lng, label: location.label, pincode: location.pincode, city: location.city, state: location.state }));
  } catch {
    // ignore
  }

  if (els.locationLabel) {
    els.locationLabel.textContent = location.label + (location.pincode && !location.label.includes(location.pincode) ? ` (${location.pincode})` : '');
  }
  if (els.searchInput) {
    els.searchInput.value = location.pincode || location.city || location.label;
  }

  renderQuickCities(els.quickCities, location.label);

  if (civicMap && civicMap.isReady) {
    civicMap.setSearchArea(location.lat, location.lng, state.radiusKm, location.label);
  }

  state.loading = true;
  renderSkeletonCards(els.listContainer, 5);
  setStatusBanner(`Searching municipal & civic offices within ${state.radiusKm} km of ${location.label}…`, 'loading');

  try {
    const result = await searchAuthoritiesNear(location, state.radiusKm);
    if (reqId !== searchRequestId) return;
    state.allItems = result.items;
    state.loading = false;

    if (showBannerMsg) {
      setStatusBanner(showBannerMsg, 'info');
    } else if (location.isOfflineFallback) {
      setStatusBanner('Showing offline curated directory for this city. Live OpenStreetMap lookup will resume when online.', 'warning');
    } else if (result.liveError && result.counts.curated > 0) {
      setStatusBanner(`Showing ${result.counts.curated} curated office(s). Live map server is temporarily busy — try again shortly.`, 'warning');
    } else if (result.liveError && result.counts.total === 0) {
      setStatusBanner('Could not reach live OpenStreetMap servers right now. Try again in a moment or pick a major city above.', 'warning');
    } else if (result.fromCache) {
      setStatusBanner(`Showing ${result.counts.total} cached offices (${result.counts.osm} OpenStreetMap · ${result.counts.curated} curated${result.counts.indiapost ? ` · ${result.counts.indiapost} India Post` : ''}).`, 'success');
    } else {
      const parts = [];
      if (result.counts.osm) parts.push(`${result.counts.osm} live OSM`);
      if (result.counts.curated) parts.push(`${result.counts.curated} curated`);
      if (result.counts.indiapost) parts.push(`${result.counts.indiapost} India Post`);
      setStatusBanner(
        parts.length > 0 ? `Updated · ${parts.join(' · ')} within ${state.radiusKm} km` : '',
        'success'
      );
    }

    applyFilters({ fitMap: true });
  } catch (err) {
    if (reqId !== searchRequestId) return;
    console.error('Search failed:', err);
    state.loading = false;
    setStatusBanner('Something went wrong while fetching nearby offices. Please retry.', 'warning');
    applyFilters({ fitMap: true });
  }
}

async function handleSearchSubmit(e) {
  if (e) e.preventDefault();
  const query = els.searchInput.value.trim();
  if (!query) {
    showToast('Enter a 6-digit PIN code, area, or city name');
    els.searchInput.focus();
    return;
  }

  const reqId = ++searchRequestId;
  clearBusyButtons();
  els.searchBtn.disabled = true;
  els.searchBtn.classList.add('is-busy');
  setStatusBanner(`Locating “${query}”…`, 'loading');

  let location = null;
  try {
    location = await geocodeLocation(query);
  } catch (err) {
    if (reqId !== searchRequestId) return;
    console.error('Geocode failed:', err);
    state.loading = false;
    clearBusyButtons();
    setStatusBanner(`Could not look up “${query}”. Please try again.`, 'warning');
    showToast('Location lookup failed');
    return;
  }

  if (reqId !== searchRequestId) return;
  els.searchBtn.disabled = false;
  els.searchBtn.classList.remove('is-busy');

  if (!location) {
    state.loading = false;
    setStatusBanner(`Could not find “${query}”. Try a city name like “Lucknow”, “Mumbai”, or a 6-digit PIN code like “110001”.`, 'warning');
    showToast('Location not found');
    return;
  }

  await runAreaSearch(location, { requestId: reqId });
}

function handleUseMyLocation() {
  if (!navigator.geolocation) {
    showToast('GPS location is not supported in this browser');
    return;
  }

  const reqId = ++searchRequestId;
  clearBusyButtons();
  els.gpsBtn.disabled = true;
  els.gpsBtn.classList.add('is-busy');
  setStatusBanner('Requesting your GPS location…', 'loading');

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      if (reqId !== searchRequestId) return;
      const { latitude, longitude } = pos.coords;
      let loc;
      try {
        loc = await reverseGeocode(latitude, longitude);
      } catch (err) {
        if (reqId !== searchRequestId) return;
        console.error('Reverse geocode failed:', err);
        state.loading = false;
        clearBusyButtons();
        setStatusBanner('Unable to detect location. Try searching by PIN code or city.', 'warning');
        showToast('Unable to detect location');
        return;
      }
      if (reqId !== searchRequestId) return;
      els.gpsBtn.disabled = false;
      els.gpsBtn.classList.remove('is-busy');
      await runAreaSearch(loc, { requestId: reqId });
    },
    (err) => {
      if (reqId !== searchRequestId) return;
      state.loading = false;
      els.gpsBtn.disabled = false;
      els.gpsBtn.classList.remove('is-busy');
      const msg =
        err.code === 1
          ? 'Location permission denied. Enter your PIN code or city instead.'
          : 'Unable to detect location. Try searching by PIN code or city.';
      setStatusBanner(msg, 'warning');
      showToast(msg);
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
  );
}

function findOfficeById(id) {
  return state.allItems.find((x) => x.id === id) || state.savedMap.get(id) || null;
}

function selectOffice(id, { fromMap = false, openDrawer = true } = {}) {
  const item = findOfficeById(id);
  if (!item) return;

  state.activeOfficeId = id;

  // Highlight active card
  els.listContainer.querySelectorAll('.office-card').forEach((card) => {
    card.classList.toggle('is-active', card.dataset.officeId === id);
  });

  if (fromMap) {
    if (civicMap && civicMap.isReady) {
      civicMap.setActiveOffice(id);
    }
    const card = els.listContainer.querySelector(`[data-office-id="${CSS.escape(id)}"]`);
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } else if (civicMap && civicMap.isReady) {
    civicMap.focusOffice(item, { openPopup: true });
  }

  if (openDrawer) {
    renderDetailDrawer(els.drawerContent, item, state.savedMap.has(id));
    els.drawerBackdrop.hidden = false;
    requestAnimationFrame(() => {
      els.drawer.classList.add('is-open');
      els.drawerBackdrop.classList.add('is-open');
    });
  }
}

function closeDrawer() {
  if (!els.drawer) return;
  els.drawer.classList.remove('is-open');
  els.drawerBackdrop.classList.remove('is-open');
  setTimeout(() => {
    if (!els.drawer.classList.contains('is-open')) {
      els.drawerBackdrop.hidden = true;
    }
  }, 240);
}

function toggleSaveOffice(id) {
  const item = findOfficeById(id);
  if (!item) return;

  if (state.savedMap.has(id)) {
    state.savedMap.delete(id);
    showToast('Removed from saved offices');
  } else {
    state.savedMap.set(id, item);
    showToast('Saved for offline access');
  }
  persistSavedOffices();
  applyFilters({ fitMap: false });

  if (state.activeOfficeId === id && els.drawer.classList.contains('is-open')) {
    renderDetailDrawer(els.drawerContent, item, state.savedMap.has(id));
  }
}

async function copyOfficeDetails(id) {
  const item = findOfficeById(id);
  if (!item) return;
  const text = [
    item.name,
    item.address + (item.pincode && !item.address.includes(item.pincode) ? ` – ${item.pincode}` : ''),
    item.phone ? `Phone: ${item.phone}` : '',
    item.website ? `Website: ${item.website}` : '',
    `Directions: ${buildDirectionsUrl(item)}`
  ]
    .filter(Boolean)
    .join('\n');

  try {
    await navigator.clipboard.writeText(text);
    showToast('Address & contact details copied');
  } catch {
    showToast('Could not copy automatically');
  }
}

async function shareOfficeDetails(id) {
  const item = findOfficeById(id);
  if (!item) return;
  const shareText = `${item.name}\n${item.address}${item.phone ? `\nPhone: ${item.phone}` : ''}\n${buildDirectionsUrl(item)}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: item.name, text: shareText });
      return;
    } catch {
      // User cancelled or share failed — fallback to copy
    }
  }
  await copyOfficeDetails(id);
}

function setMobileView(view) {
  state.mobileView = view;
  document.body.dataset.mobileView = view;
  els.viewToggleBtns.forEach((btn) => {
    const active = btn.dataset.view === view;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active);
  });
  if (civicMap && civicMap.isReady) {
    if (view === 'map') {
      civicMap.invalidateSize();
    }
    wasMapVisible = civicMap.isVisible();
  }
}

function openHelplinesModal() {
  els.helplinesModal.hidden = false;
  requestAnimationFrame(() => els.helplinesModal.classList.add('is-open'));
}

function closeHelplinesModal() {
  els.helplinesModal.classList.remove('is-open');
  setTimeout(() => {
    if (!els.helplinesModal.classList.contains('is-open')) {
      els.helplinesModal.hidden = true;
    }
  }, 200);
}

function cacheDomElements() {
  els.searchForm = document.getElementById('searchForm');
  els.searchInput = document.getElementById('searchInput');
  els.searchBtn = document.getElementById('searchBtn');
  els.gpsBtn = document.getElementById('gpsBtn');
  els.radiusSelect = document.getElementById('radiusSelect');
  els.filterInput = document.getElementById('filterInput');
  els.quickCities = document.getElementById('quickCities');
  els.categoryBar = document.getElementById('categoryBar');
  els.listContainer = document.getElementById('officeList');
  els.locationLabel = document.getElementById('locationLabel');
  els.resultsCount = document.getElementById('resultsCount');
  els.statusBanner = document.getElementById('statusBanner');
  els.offlineBanner = document.getElementById('offlineBanner');
  els.savedToggleBtn = document.getElementById('savedToggleBtn');
  els.savedCountBadge = document.getElementById('savedCountBadge');
  els.themeToggleBtn = document.getElementById('themeToggleBtn');
  els.helplinesBtn = document.getElementById('helplinesBtn');
  els.helplinesModal = document.getElementById('helplinesModal');
  els.helplinesGrid = document.getElementById('helplinesGrid');
  els.installBtn = document.getElementById('installBtn');
  els.drawer = document.getElementById('detailDrawer');
  els.drawerContent = document.getElementById('drawerContent');
  els.drawerBackdrop = document.getElementById('drawerBackdrop');
  els.viewToggleBtns = document.querySelectorAll('[data-view]');
}

function bindEvents() {
  els.searchForm.addEventListener('submit', handleSearchSubmit);
  els.gpsBtn.addEventListener('click', handleUseMyLocation);

  els.radiusSelect.addEventListener('change', () => {
    state.radiusKm = parseInt(els.radiusSelect.value, 10) || 5;
    if (state.location) runAreaSearch(state.location);
  });

  els.filterInput.addEventListener('input', () => {
    state.filterText = els.filterInput.value;
    applyFilters({ fitMap: false });
  });

  els.quickCities.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-city-query]');
    if (!btn) return;
    els.searchInput.value = btn.dataset.cityPin;
    handleSearchSubmit();
  });

  els.categoryBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-category]');
    if (!btn) return;
    state.activeCategory = btn.dataset.category;
    applyFilters({ fitMap: true });
  });

  els.listContainer.addEventListener('click', (e) => {
    if (e.target.closest('[data-stop-prop]')) {
      const copyBtn = e.target.closest('[data-copy-addr]');
      if (copyBtn) copyOfficeDetails(copyBtn.dataset.copyAddr);
      return;
    }
    const saveBtn = e.target.closest('[data-save-id]');
    if (saveBtn) {
      e.stopPropagation();
      toggleSaveOffice(saveBtn.dataset.saveId);
      return;
    }
    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      if (actionBtn.dataset.action === 'reset-filters') {
        state.activeCategory = 'all';
        state.filterText = '';
        els.filterInput.value = '';
        applyFilters({ fitMap: true });
      } else if (actionBtn.dataset.action === 'exit-saved') {
        state.showingSavedOnly = false;
        els.savedToggleBtn.classList.remove('is-active');
        applyFilters({ fitMap: true });
      }
      return;
    }
    const card = e.target.closest('[data-office-id]');
    if (card) selectOffice(card.dataset.officeId, { openDrawer: true });
  });

  els.listContainer.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const card = e.target.closest('[data-office-id]');
      if (card && e.target === card) {
        e.preventDefault();
        selectOffice(card.dataset.officeId, { openDrawer: true });
      }
    }
  });

  els.drawerContent.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="close-drawer"]')) {
      closeDrawer();
      return;
    }
    const saveBtn = e.target.closest('[data-save-id]');
    if (saveBtn) {
      toggleSaveOffice(saveBtn.dataset.saveId);
      return;
    }
    const copyBtn = e.target.closest('[data-copy-addr]');
    if (copyBtn) {
      copyOfficeDetails(copyBtn.dataset.copyAddr);
      return;
    }
    const shareBtn = e.target.closest('[data-share-id]');
    if (shareBtn) {
      shareOfficeDetails(shareBtn.dataset.shareId);
    }
  });

  els.drawerBackdrop.addEventListener('click', closeDrawer);

  els.savedToggleBtn.addEventListener('click', () => {
    state.showingSavedOnly = !state.showingSavedOnly;
    els.savedToggleBtn.classList.toggle('is-active', state.showingSavedOnly);
    state.activeCategory = 'all';
    setStatusBanner(
      state.showingSavedOnly ? 'Showing offices you bookmarked (available offline).' : '',
      'info'
    );
    applyFilters({ fitMap: true });
  });

  els.themeToggleBtn.addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  els.helplinesBtn.addEventListener('click', openHelplinesModal);
  els.helplinesModal.addEventListener('click', (e) => {
    if (e.target === els.helplinesModal || e.target.closest('[data-action="close-helplines"]')) {
      closeHelplinesModal();
    }
  });

  els.viewToggleBtns.forEach((btn) => {
    btn.addEventListener('click', () => setMobileView(btn.dataset.view));
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDrawer();
      closeHelplinesModal();
    }
  });

  window.addEventListener('resize', () => {
    if (!civicMap || !civicMap.isReady) return;
    const nowVisible = civicMap.isVisible();
    if (nowVisible && !wasMapVisible) {
      civicMap.invalidateSize();
    }
    wasMapVisible = nowVisible;
  });

  window.addEventListener('online', updateNetworkBanner);
  window.addEventListener('offline', updateNetworkBanner);

  // PWA install prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    if (els.installBtn) els.installBtn.hidden = false;
  });

  if (els.installBtn) {
    els.installBtn.addEventListener('click', async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      await state.deferredInstallPrompt.userChoice;
      state.deferredInstallPrompt = null;
      els.installBtn.hidden = true;
    });
  }
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('./sw.js');
  } catch (err) {
    console.warn('Service worker registration skipped:', err);
  }
}

async function init() {
  cacheDomElements();
  loadSavedOffices();
  updateSavedCount();
  applyTheme(getInitialTheme());
  setMobileView('list');
  updateNetworkBanner();

  renderHelplines(els.helplinesGrid);
  renderQuickCities(els.quickCities, 'New Delhi');

  civicMap = new CivicMap('map', {
    onSelectOffice: (id, opts) => selectOffice(id, opts)
  });
  civicMap.init(state.theme);
  wasMapVisible = civicMap.isVisible();

  bindEvents();
  registerServiceWorker();

  // Preload seed data for instant initial display
  const seed = await loadSeedAuthorities();
  let startLocation = {
    lat: 28.6289,
    lng: 77.2195,
    label: 'Connaught Place, New Delhi',
    pincode: '110001',
    city: 'New Delhi',
    state: 'Delhi',
    postOffices: []
  };

  try {
    const savedLoc = JSON.parse(localStorage.getItem(LAST_LOCATION_KEY) || 'null');
    if (savedLoc && typeof savedLoc.lat === 'number' && typeof savedLoc.lng === 'number') {
      startLocation = { ...savedLoc, postOffices: [] };
    }
  } catch {
    // Use default New Delhi
  }

  // Immediately show seed data near startLocation while live OSM fetches
  if (seed.length > 0) {
    state.allItems = seed.filter((s) => s.city.toLowerCase() === (startLocation.city || 'New Delhi').toLowerCase());
    if (state.allItems.length > 0) applyFilters({ fitMap: true });
  }

  await runAreaSearch(startLocation);
}

document.addEventListener('DOMContentLoaded', init);
