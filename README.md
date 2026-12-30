# NagarSetu — Municipal & Public Authority Directory (PWA)

A responsive, installable **Progressive Web App (PWA)** that helps citizens find addresses, phone numbers, working hours, portals, and directions for local municipal and public authorities across India — including **Nagar Nigam**, **Jal Vibhag**, **Police Stations**, **Post Offices**, **Aadhaar Seva Kendras**, **Electricity Boards (Discoms)**, **RTOs**, **Government Hospitals**, **Fire Stations**, **Courts/Tehsils**, and **Passport Offices**.

## Features

- **Smart Location Search**: Search by 6-digit Indian **PIN code** (powered by India Post PIN API + Nominatim), **city/area name**, or **current GPS location** (`Near Me`), with configurable radius (`2 km`, `5 km`, `10 km`, `25 km`).
- **Live OpenStreetMap + Curated Directory**: Fetches real-time civic authority locations from the free, no-key **Overpass API** (with automatic mirror fallbacks) and merges them with a curated India-specific seed directory covering 10 major cities (`data/seed-authorities.json`).
- **Interactive Map & List Views**: Split-screen view on desktop and a smooth List/Map toggle on mobile, featuring category-colored pins, popups, radius circle, and direct Google Maps navigation links.
- **Quick Civic Actions**: One-tap **Call**, **Directions**, **Copy Details**, **Share**, and **Bookmark/Save** offices locally for offline access.
- **Emergency & National Helplines**: Instant modal with pan-India numbers (`112`, `100`, `101`, `108`, `1947`, `1912`, `1800-266-6868`, `1930`, `181`, `1098`, `1915`, `104`).
- **Light & Dark Mode**: Automatic system preference detection with manual toggle. The map uses OpenStreetMap's standard tiles in either theme.
- **Zero Build Step & Offline-Ready**: Pure HTML5, CSS3, and ES modules with a Service Worker (`sw.js`) and Web App Manifest (`manifest.webmanifest`).

## Run Locally

Because ES modules and Service Workers require HTTP (not `file://`), run any static server from the project folder. With Python 3:

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

## Expanding Curated Data

Add more cities, wards, or verified local offices to `data/seed-authorities.json` using this shape:

```json
{
  "id": "curated-city-slug",
  "name": "Office Name",
  "category": "municipal | water | police | post_office | aadhaar | electricity | rto | health | fire | revenue | passport",
  "city": "City Name",
  "state": "State Name",
  "pincode": "110001",
  "address": "Full street address",
  "phone": "Helpline or desk phone (leave empty if unverified)",
  "website": "https://official-portal.gov.in",
  "hours": "Mon–Fri 09:30–17:30",
  "lat": 28.6289,
  "lng": 77.2195,
  "source": "curated",
  "services": "Key citizen services"
}
```

## Deploy

Since there is no build step, you can deploy the folder directly to **GitHub Pages**, **Netlify**, **Vercel**, or **Cloudflare Pages** (all serve over HTTPS, which enables GPS location and PWA installation).

## Data Attribution

- **OpenStreetMap** contributors (via Nominatim & Overpass API)
- **OpenStreetMap** standard map tiles ([tile usage policy](https://operations.osmfoundation.org/policies/tiles/); no API key required)
- **India Post Postal PIN Code API** (`api.postalpincode.in`)
- **Leaflet.js**

*Note: Please verify direct local desk phone numbers and office hours via the linked official portals before visiting.*
