// UI rendering helpers for categories, office cards, detail drawer, helplines, and toasts

import { CATEGORIES, NATIONAL_HELPLINES, QUICK_CITIES, getCategory } from './categories.js';
import { formatDistance } from './api.js';

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeUrl(url = '') {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

export function cleanTel(phone = '') {
  return String(phone).replace(/[^\d+]/g, '');
}

export function buildDirectionsUrl(item) {
  if (item.hasExactPin === false && item.address) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.address)}`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${item.lat},${item.lng}`)}`;
}

function sourceBadgeMeta(source) {
  if (source === 'curated') {
    return { label: 'Curated Directory', cls: 'source-curated', title: 'Verified major civic HQ & official portal' };
  }
  if (source === 'indiapost') {
    return { label: 'India Post PIN', cls: 'source-indiapost', title: 'Official post office record from India Post PIN API' };
  }
  return { label: 'Live OSM', cls: 'source-osm', title: 'Live map data from OpenStreetMap contributors' };
}

export function renderQuickCities(container, activeCityLabel = '') {
  container.innerHTML = QUICK_CITIES.map(
    (c) => `
    <button
      type="button"
      class="city-chip ${activeCityLabel.toLowerCase().includes(c.label.toLowerCase()) ? 'is-active' : ''}"
      data-city-query="${escapeHtml(c.label)}"
      data-city-pin="${escapeHtml(c.pin)}"
    >
      <span>${escapeHtml(c.label)}</span>
      <small>${escapeHtml(c.pin)}</small>
    </button>
  `
  ).join('');
}

export function renderCategoryPills(container, items, activeCategory) {
  const counts = { all: items.length };
  items.forEach((it) => {
    counts[it.category] = (counts[it.category] || 0) + 1;
  });

  container.innerHTML = CATEGORIES.map((cat) => {
    const count = counts[cat.id] || 0;
    const isActive = activeCategory === cat.id;
    const isEmpty = cat.id !== 'all' && count === 0;
    return `
      <button
        type="button"
        class="cat-pill ${isActive ? 'is-active' : ''} ${isEmpty ? 'is-empty' : ''}"
        data-category="${escapeHtml(cat.id)}"
        style="--cat-color:${cat.color};--cat-bg:${cat.bg};--cat-dark-bg:${cat.darkBg};"
        aria-pressed="${isActive}"
        title="${escapeHtml(cat.label)} (${escapeHtml(cat.hindi)})"
      >
        <span class="cat-pill-icon" aria-hidden="true">${cat.icon}</span>
        <span class="cat-pill-label">${escapeHtml(cat.label)}</span>
        <span class="cat-pill-count">${count}</span>
      </button>
    `;
  }).join('');
}

export function renderSkeletonCards(container, count = 4) {
  container.innerHTML = Array.from({ length: count })
    .map(
      () => `
      <div class="skeleton-card" aria-hidden="true">
        <div class="sk-row">
          <div class="sk-badge"></div>
          <div class="sk-pill"></div>
        </div>
        <div class="sk-title"></div>
        <div class="sk-line"></div>
        <div class="sk-line short"></div>
        <div class="sk-actions">
          <div class="sk-btn"></div>
          <div class="sk-btn"></div>
        </div>
      </div>
    `
    )
    .join('');
}

export function renderOfficeCards(container, items, { activeId, savedIds, showingSavedOnly }) {
  if (!items || items.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="M8 11h6"/></svg>
        </div>
        <h3>${showingSavedOnly ? 'No saved offices yet' : 'No matching authorities found'}</h3>
        <p>${
          showingSavedOnly
            ? 'Bookmark any Nagar Nigam, Jal Vibhag, police station, or post office to keep its address and phone handy offline.'
            : 'Try expanding the search radius, selecting "All Offices", or searching a nearby city or 6-digit PIN code.'
        }</p>
        ${
          showingSavedOnly
            ? `<button type="button" class="btn btn-primary" data-action="exit-saved">Browse Nearby Offices</button>`
            : `<button type="button" class="btn btn-secondary" data-action="reset-filters">Reset Filters</button>`
        }
      </div>
    `;
    return;
  }

  container.innerHTML = items
    .map((item) => {
      const cat = getCategory(item.category);
      const src = sourceBadgeMeta(item.source);
      const isActive = item.id === activeId;
      const isSaved = savedIds.has(item.id);
      const distLabel = item.distance != null && item.hasExactPin !== false ? formatDistance(item.distance) : '';
      const tel = cleanTel(item.phone);
      const dirUrl = buildDirectionsUrl(item);

      return `
        <article
          class="office-card ${isActive ? 'is-active' : ''}"
          data-office-id="${escapeHtml(item.id)}"
          style="--cat-color:${cat.color};--cat-bg:${cat.bg};--cat-dark-bg:${cat.darkBg};"
          tabindex="0"
          role="button"
          aria-label="View details for ${escapeHtml(item.name)}"
        >
          <div class="card-top">
            <div class="card-cat-badge">
              <span class="cat-mini-icon" aria-hidden="true">${cat.icon}</span>
              <span>${escapeHtml(cat.label)}</span>
            </div>
            <div class="card-meta-right">
              ${distLabel ? `<span class="dist-badge">${escapeHtml(distLabel)}</span>` : ''}
              <button
                type="button"
                class="icon-btn save-btn ${isSaved ? 'is-saved' : ''}"
                data-save-id="${escapeHtml(item.id)}"
                aria-label="${isSaved ? 'Remove bookmark' : 'Save office'}"
                title="${isSaved ? 'Saved offline' : 'Save office'}"
              >
                <svg viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
              </button>
            </div>
          </div>

          <h3 class="card-title">${escapeHtml(item.name)}</h3>
          ${item.localName ? `<p class="card-local-name">${escapeHtml(item.localName)}</p>` : ''}

          <div class="card-info-line">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
            <span>${escapeHtml(item.address)}${item.pincode && !item.address.includes(item.pincode) ? ` – ${escapeHtml(item.pincode)}` : ''}</span>
          </div>

          ${
            item.phone
              ? `
              <div class="card-info-line is-phone">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                <span>${escapeHtml(item.phone)}</span>
              </div>`
              : ''
          }

          <div class="card-footer">
            <div class="card-actions">
              ${
                tel
                  ? `<a class="btn-chip btn-chip-call" href="tel:${escapeHtml(tel)}" data-stop-prop>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                      Call
                    </a>`
                  : ''
              }
              <a class="btn-chip btn-chip-dir" href="${dirUrl}" target="_blank" rel="noopener" data-stop-prop>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
                Directions
              </a>
              <button type="button" class="btn-chip" data-copy-addr="${escapeHtml(item.id)}" data-stop-prop>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                Copy
              </button>
            </div>
            <span class="source-tag ${src.cls}" title="${escapeHtml(src.title)}">${escapeHtml(src.label)}</span>
          </div>
        </article>
      `;
    })
    .join('');
}

export function renderDetailDrawer(container, item, isSaved) {
  const cat = getCategory(item.category);
  const src = sourceBadgeMeta(item.source);
  const tel = cleanTel(item.phone);
  const website = safeUrl(item.website);
  const dirUrl = buildDirectionsUrl(item);
  const distLabel = item.distance != null && item.hasExactPin !== false ? formatDistance(item.distance) : '';

  container.innerHTML = `
    <div class="drawer-header" style="--cat-color:${cat.color};--cat-bg:${cat.bg};--cat-dark-bg:${cat.darkBg};">
      <div class="drawer-badges">
        <span class="card-cat-badge">
          <span class="cat-mini-icon">${cat.icon}</span>
          <span>${escapeHtml(cat.label)} · ${escapeHtml(cat.hindi)}</span>
        </span>
        <span class="source-tag ${src.cls}">${escapeHtml(src.label)}</span>
      </div>
      <button type="button" class="icon-btn drawer-close" data-action="close-drawer" aria-label="Close details">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
      </button>
    </div>

    <div class="drawer-body">
      <h2 class="drawer-title">${escapeHtml(item.name)}</h2>
      ${item.localName ? `<p class="drawer-local">${escapeHtml(item.localName)}</p>` : ''}
      ${distLabel ? `<p class="drawer-distance">${escapeHtml(distLabel)} from searched location</p>` : ''}

      <div class="drawer-primary-actions">
        ${
          tel
            ? `<a class="btn btn-primary" href="tel:${escapeHtml(tel)}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                Call Now
              </a>`
            : ''
        }
        <a class="btn ${tel ? 'btn-secondary' : 'btn-primary'}" href="${dirUrl}" target="_blank" rel="noopener">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
          Directions
        </a>
        <button type="button" class="btn btn-secondary" data-save-id="${escapeHtml(item.id)}">
          <svg viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
          ${isSaved ? 'Saved' : 'Save'}
        </button>
      </div>

      <dl class="detail-list">
        <div class="detail-item">
          <dt>Address</dt>
          <dd>
            ${escapeHtml(item.address)}
            ${item.pincode && !item.address.includes(item.pincode) ? `<br>PIN: ${escapeHtml(item.pincode)}` : ''}
          </dd>
        </div>

        <div class="detail-item">
          <dt>Contact Number / Helpline</dt>
          <dd>
            ${
              item.phone
                ? `<a href="tel:${escapeHtml(tel)}" class="detail-link">${escapeHtml(item.phone)}</a>`
                : '<span class="muted">Not listed in open map data. Check official portal or use national helplines (112 / 1912 / 1947).</span>'
            }
          </dd>
        </div>

        ${
          item.email
            ? `<div class="detail-item"><dt>Email</dt><dd><a href="mailto:${escapeHtml(item.email)}" class="detail-link">${escapeHtml(item.email)}</a></dd></div>`
            : ''
        }

        ${
          website
            ? `<div class="detail-item"><dt>Official Website / Portal</dt><dd><a href="${escapeHtml(website)}" target="_blank" rel="noopener" class="detail-link">${escapeHtml(website.replace(/^https?:\/\/(www\.)?/, ''))} ↗</a></dd></div>`
            : ''
        }

        ${
          item.hours
            ? `<div class="detail-item"><dt>Working Hours</dt><dd>${escapeHtml(item.hours)}</dd></div>`
            : ''
        }

        ${
          item.services
            ? `<div class="detail-item"><dt>Services & Notes</dt><dd>${escapeHtml(item.services)}</dd></div>`
            : ''
        }

        ${
          item.operator
            ? `<div class="detail-item"><dt>Operated By</dt><dd>${escapeHtml(item.operator)}</dd></div>`
            : ''
        }

        <div class="detail-item">
          <dt>Coordinates</dt>
          <dd class="mono">${item.lat.toFixed(5)}, ${item.lng.toFixed(5)}</dd>
        </div>
      </dl>

      <div class="drawer-secondary-actions">
        <button type="button" class="btn btn-secondary" data-copy-addr="${escapeHtml(item.id)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
          Copy Full Details
        </button>
        <button type="button" class="btn btn-secondary" data-share-id="${escapeHtml(item.id)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          Share
        </button>
      </div>

      <p class="drawer-disclaimer">
        Information is combined from OpenStreetMap, India Post PIN records, and curated public portals. Please confirm direct desk hours and phone numbers before visiting.
      </p>
    </div>
  `;
}

export function renderHelplines(container) {
  container.innerHTML = NATIONAL_HELPLINES.map((h) => {
    const cat = getCategory(h.category);
    const tel = cleanTel(h.number);
    return `
      <div class="helpline-card" style="--cat-color:${cat.color};--cat-bg:${cat.bg};--cat-dark-bg:${cat.darkBg};">
        <div class="helpline-icon" aria-hidden="true">${cat.icon}</div>
        <div class="helpline-info">
          <div class="helpline-title-row">
            <strong>${escapeHtml(h.name)}</strong>
            <span class="helpline-badge">${escapeHtml(h.badge)}</span>
          </div>
          <p>${escapeHtml(h.desc)}</p>
        </div>
        <a class="helpline-call" href="tel:${escapeHtml(tel)}">${escapeHtml(h.number)}</a>
      </div>
    `;
  }).join('');
}

let toastTimer = null;
export function showToast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2800);
}
