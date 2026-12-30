// Data fetching layer: India Post PIN API, Nominatim geocoding, Overpass live OSM queries, caching, and deduplication

import { classifyOsmTags } from './categories.js';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter'
];

const CACHE_PREFIX = 'nagarsetu_cache_v1_';
const CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

let seedCache = null;

export async function loadSeedAuthorities() {
  if (seedCache) return seedCache;
  try {
    const res = await fetch('./data/seed-authorities.json');
    if (!res.ok) throw new Error('Seed load failed');
    seedCache = await res.json();
    return seedCache;
  } catch (err) {
    console.warn('Could not load seed data:', err);
    return [];
  }
}

export function isIndianPincode(query) {
  return /^[1-9][0-9]{5}$/.test(query.trim());
}

/** Haversine distance in kilometers */
export function distanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(km) {
  if (km == null || Number.isNaN(km)) return '';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

function readCache(key) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.ts > CACHE_TTL_MS) {
      localStorage.removeItem(CACHE_PREFIX + key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache(key, data) {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Storage quota exceeded — ignore safely
  }
}

/** Fetch JSON with timeout */
async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timer);
    return res;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

/**
 * Look up an Indian PIN code via India Post API for official Post Office records + area metadata.
 */
export async function lookupIndiaPostPin(pin) {
  const cacheKey = `pin_${pin}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetchWithTimeout(`https://api.postalpincode.in/pincode/${pin}`, {}, 10000);
    if (!res.ok) return null;
    const json = await res.json();
    const record = Array.isArray(json) ? json[0] : null;
    if (!record || record.Status !== 'Success' || !Array.isArray(record.PostOffice)) {
      return null;
    }
    writeCache(cacheKey, record.PostOffice);
    return record.PostOffice;
  } catch (err) {
    console.warn('India Post PIN lookup failed:', err);
    return null;
  }
}

/**
 * Geocode a PIN code, area, or city name using OpenStreetMap Nominatim.
 */
export async function geocodeLocation(rawQuery) {
  const query = rawQuery.trim();
  if (!query) return null;

  const pin = isIndianPincode(query) ? query : null;
  let postOffices = null;
  let searchText = query;

  if (pin) {
    postOffices = await lookupIndiaPostPin(pin);
    if (postOffices && postOffices.length > 0) {
      const sample = postOffices[0];
      // Build a more accurate fallback query if Nominatim doesn't index the raw PIN
      searchText = `${pin}, ${sample.District || sample.Block || ''}, ${sample.State || ''}, India`;
    }
  }

  const attempts = pin
    ? [
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&countrycodes=in&postalcode=${encodeURIComponent(pin)}`,
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&countrycodes=in&q=${encodeURIComponent(searchText)}`
      ]
    : [
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&countrycodes=in&q=${encodeURIComponent(query)}`,
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&q=${encodeURIComponent(query)}`
      ];

  for (const url of attempts) {
    try {
      const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 10000);
      if (!res.ok) continue;
      const results = await res.json();
      if (results && results.length > 0) {
        const best = results[0];
        const addr = best.address || {};
        const displayShort = [
          addr.suburb || addr.neighbourhood || addr.quarter || addr.village || addr.town || addr.city_district,
          addr.city || addr.town || addr.county || addr.state_district,
          addr.state
        ]
          .filter(Boolean)
          .filter((v, i, arr) => arr.indexOf(v) === i)
          .slice(0, 3)
          .join(', ');

        return {
          lat: parseFloat(best.lat),
          lng: parseFloat(best.lon),
          label: displayShort || best.display_name.split(',').slice(0, 3).join(','),
          fullAddress: best.display_name,
          pincode: addr.postcode || pin || '',
          city: addr.city || addr.town || addr.state_district || (postOffices?.[0]?.District ?? ''),
          state: addr.state || (postOffices?.[0]?.State ?? ''),
          postOffices: postOffices || []
        };
      }
    } catch (err) {
      console.warn('Nominatim attempt failed:', err);
    }
  }

  // Offline / API fallback using seed data cities
  const seed = await loadSeedAuthorities();
  const qLower = query.toLowerCase();
  const matchedSeed = seed.find(
    (s) =>
      (pin && s.pincode === pin) ||
      s.city.toLowerCase().includes(qLower) ||
      s.state.toLowerCase().includes(qLower) ||
      s.name.toLowerCase().includes(qLower)
  );
  if (matchedSeed) {
    return {
      lat: matchedSeed.lat,
      lng: matchedSeed.lng,
      label: `${matchedSeed.city}, ${matchedSeed.state}`,
      fullAddress: `${matchedSeed.city}, ${matchedSeed.state}, India`,
      pincode: pin || matchedSeed.pincode,
      city: matchedSeed.city,
      state: matchedSeed.state,
      postOffices: postOffices || [],
      isOfflineFallback: true
    };
  }

  return null;
}

/** Reverse geocode lat/lng from GPS */
export async function reverseGeocode(lat, lng) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`;
    const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 10000);
    if (!res.ok) throw new Error('Reverse geocode failed');
    const data = await res.json();
    const addr = data.address || {};
    const label = [
      addr.suburb || addr.neighbourhood || addr.road || addr.town || addr.village,
      addr.city || addr.state_district || addr.county,
      addr.state
    ]
      .filter(Boolean)
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .slice(0, 3)
      .join(', ');
    return {
      lat,
      lng,
      label: label || 'Current Location',
      fullAddress: data.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      pincode: addr.postcode || '',
      city: addr.city || addr.town || addr.state_district || '',
      state: addr.state || '',
      postOffices: []
    };
  } catch {
    return {
      lat,
      lng,
      label: `Near ${lat.toFixed(3)}, ${lng.toFixed(3)}`,
      fullAddress: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      pincode: '',
      city: '',
      state: '',
      postOffices: []
    };
  }
}

/** Build Overpass QL query for civic & municipal authorities within radiusMeters */
function buildOverpassQuery(lat, lng, radiusMeters) {
  const r = Math.min(Math.max(Math.round(radiusMeters), 1000), 30000);
  return `
[out:json][timeout:20];
(
  nwr["amenity"="townhall"](around:${r},${lat},${lng});
  nwr["amenity"="police"](around:${r},${lat},${lng});
  nwr["amenity"="post_office"](around:${r},${lat},${lng});
  nwr["amenity"="fire_station"](around:${r},${lat},${lng});
  nwr["amenity"="courthouse"](around:${r},${lat},${lng});
  nwr["amenity"="public_building"](around:${r},${lat},${lng});
  nwr["office"="government"](around:${r},${lat},${lng});
  nwr["office"="water_utility"](around:${r},${lat},${lng});
  nwr["office"="energy_supplier"](around:${r},${lat},${lng});
  nwr["office"="tax"](around:${r},${lat},${lng});
  nwr["man_made"="water_works"]["name"](around:${r},${lat},${lng});
  nwr["amenity"~"^(hospital|clinic)$"]["operator:type"~"^(government|public)$"](around:${r},${lat},${lng});
  nwr["name"~"Aadhaar|Aadhar|UIDAI|Seva Kendra|Jal Nigam|Jal Board|Jal Sansthan|Jal Vibhag|Nagar Nigam|Nagar Palika|RTO|Passport",i](around:${r},${lat},${lng});
);
out center 180;
`.trim();
}

function buildOsmAddress(tags) {
  const explicit = tags['addr:full'];
  if (explicit) return explicit;
  const parts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:subdistrict'] || tags['addr:suburb'] || tags['addr:neighbourhood'],
    tags['addr:city'] || tags['addr:town'] || tags['addr:district'],
    tags['addr:state']
  ].filter(Boolean);
  if (parts.length === 0 && tags.address) return tags.address;
  return parts.join(', ');
}

function cleanPhone(tags) {
  return (
    tags.phone ||
    tags['contact:phone'] ||
    tags['contact:mobile'] ||
    tags.mobile ||
    tags.telephone ||
    ''
  )
    .split(';')[0]
    .trim();
}

function normalizeOsmElement(el) {
  const tags = el.tags || {};
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (lat == null || lng == null) return null;

  const rawName = tags.name || tags['name:en'] || tags['name:hi'];
  if (!rawName || rawName.trim().length < 2) return null;

  const category = classifyOsmTags(tags);
  if (!category) return null;

  const address = buildOsmAddress(tags);
  const website = (tags.website || tags['contact:website'] || '').trim();
  const phone = cleanPhone(tags);
  const email = (tags.email || tags['contact:email'] || '').trim();

  return {
    id: `osm-${el.type}-${el.id}`,
    name: rawName.trim(),
    localName: tags['name:hi'] && tags['name:hi'] !== rawName ? tags['name:hi'].trim() : '',
    category,
    city: tags['addr:city'] || tags['addr:district'] || '',
    state: tags['addr:state'] || '',
    pincode: tags['addr:postcode'] || '',
    address: address || (tags.description ? tags.description : 'Address details not listed on OpenStreetMap — use Directions to navigate.'),
    phone,
    email,
    website: website && !website.startsWith('http') ? `https://${website}` : website,
    hours: tags.opening_hours || '',
    operator: tags.operator || '',
    lat,
    lng,
    source: 'osm',
    services: ''
  };
}

/** Query live OpenStreetMap Overpass API with mirror fallbacks and caching */
export async function fetchOsmAuthorities(lat, lng, radiusKm = 5) {
  const roundedLat = lat.toFixed(3);
  const roundedLng = lng.toFixed(3);
  const cacheKey = `osm_${roundedLat}_${roundedLng}_${radiusKm}`;
  const cached = readCache(cacheKey);
  if (cached) {
    return { items: cached, fromCache: true, liveError: null };
  }

  const query = buildOverpassQuery(lat, lng, radiusKm * 1000);
  let lastError = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: `data=${encodeURIComponent(query)}`
        },
        18000
      );
      if (!res.ok) {
        lastError = new Error(`Overpass returned ${res.status}`);
        continue;
      }
      const data = await res.json();
      const elements = Array.isArray(data.elements) ? data.elements : [];
      const normalized = elements.map(normalizeOsmElement).filter(Boolean);
      writeCache(cacheKey, normalized);
      return { items: normalized, fromCache: false, liveError: null };
    } catch (err) {
      lastError = err;
      console.warn(`Overpass mirror failed (${endpoint}):`, err.message);
    }
  }

  return {
    items: [],
    fromCache: false,
    liveError: lastError ? lastError.message : 'Live OpenStreetMap servers are currently busy.'
  };
}

/** Deduplicate items by fuzzy name + proximity (< 180m) preferring richer records */
function deduplicateAuthorities(items) {
  const scoreItem = (item) => {
    let score = 0;
    if (item.source === 'curated') score += 5;
    if (item.source === 'indiapost') score += 3;
    if (item.phone) score += 3;
    if (item.website) score += 2;
    if (item.hours) score += 1;
    if (item.address && !item.address.includes('not listed')) score += 2;
    return score;
  };

  const kept = [];
  for (const item of items) {
    const keyName = item.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 22);
    const dupIdx = kept.findIndex((existing) => {
      if (existing.category !== item.category) return false;
      const existName = existing.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 22);
      const dist = distanceKm(existing.lat, existing.lng, item.lat, item.lng);
      return (dist < 0.12 && (existName === keyName || existName.includes(keyName) || keyName.includes(existName)));
    });

    if (dupIdx === -1) {
      kept.push(item);
    } else if (scoreItem(item) > scoreItem(kept[dupIdx])) {
      // Preserve useful fields from the displaced entry
      const prev = kept[dupIdx];
      kept[dupIdx] = {
        ...item,
        phone: item.phone || prev.phone,
        website: item.website || prev.website,
        hours: item.hours || prev.hours
      };
    }
  }
  return kept;
}

/** Convert India Post PIN lookup entries to directory cards (without fake coordinates) */
function mapIndiaPostOffices(postOffices = [], centerLat, centerLng, pin) {
  if (!Array.isArray(postOffices) || postOffices.length === 0) return [];
  return postOffices.slice(0, 8).map((po, idx) => ({
    id: `indiapost-${pin}-${idx}`,
    name: `${po.Name} Post Office (${po.BranchType || 'PO'})`,
    category: 'post_office',
    city: po.District || '',
    state: po.State || '',
    pincode: po.Pincode || pin,
    address: [po.Name, po.Block && po.Block !== 'NA' ? po.Block : '', po.District, po.State, po.Pincode]
      .filter(Boolean)
      .join(', '),
    phone: '1800-266-6868',
    website: 'https://www.indiapost.gov.in',
    hours: 'Mon–Sat 09:00–17:00 (verify branch hours)',
    lat: centerLat,
    lng: centerLng,
    hasExactPin: false,
    source: 'indiapost',
    services: `Delivery status: ${po.DeliveryStatus || 'Standard'} · Division: ${po.Division || 'India Post'}`
  }));
}

/**
 * Main combined search: merges curated seed data within radius + live Overpass OSM results
 * + India Post PIN records (when a 6-digit PIN is searched).
 */
export async function searchAuthoritiesNear(location, radiusKm = 5) {
  const { lat, lng, pincode, postOffices = [] } = location;

  const [seedAll, osmResult] = await Promise.all([
    loadSeedAuthorities(),
    fetchOsmAuthorities(lat, lng, radiusKm)
  ]);

  // Include curated entries strictly within the selected radius
  const curatedNearby = seedAll
    .map((item) => ({ ...item, distance: distanceKm(lat, lng, item.lat, item.lng) }))
    .filter((item) => item.distance <= radiusKm);

  const osmNearby = osmResult.items.map((item) => ({
    ...item,
    distance: distanceKm(lat, lng, item.lat, item.lng)
  }));

  // Append India Post PIN records if none of the OSM/curated post offices match by name
  const ipRecords = pincode ? mapIndiaPostOffices(postOffices, lat, lng, pincode) : [];
  const filteredIp = ipRecords.filter((ip) => {
    const ipBase = ip.name.toLowerCase().split(' post office')[0];
    return !osmNearby.some(
      (o) => o.category === 'post_office' && o.name.toLowerCase().includes(ipBase)
    );
  });

  const merged = deduplicateAuthorities([
    ...curatedNearby,
    ...osmNearby,
    ...filteredIp.map((x) => ({ ...x, distance: null }))
  ]).sort((a, b) => {
    const aApprox = a.hasExactPin === false || a.distance == null || Number.isNaN(a.distance);
    const bApprox = b.hasExactPin === false || b.distance == null || Number.isNaN(b.distance);
    if (aApprox !== bApprox) return aApprox ? 1 : -1;
    if (aApprox && bApprox) return 0; // preserve relative order for approximate records
    return a.distance - b.distance;
  });

  return {
    items: merged,
    counts: {
      total: merged.length,
      osm: osmNearby.length,
      curated: curatedNearby.length,
      indiapost: filteredIp.length
    },
    fromCache: osmResult.fromCache,
    liveError: osmResult.liveError
  };
}
