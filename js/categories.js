// Authority categories, styling tokens, inline SVG icons, OSM classifiers, and national helplines

export const CATEGORIES = [
  {
    id: 'all',
    label: 'All Offices',
    hindi: 'सभी कार्यालय',
    color: '#1e3a8a',
    bg: '#dbeafe',
    darkBg: 'rgba(37, 99, 235, 0.22)',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>`
  },
  {
    id: 'municipal',
    label: 'Nagar Nigam',
    hindi: 'नगर निगम / नगर पालिका',
    color: '#1d4ed8',
    bg: '#dbeafe',
    darkBg: 'rgba(59, 130, 246, 0.22)',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V10l7-5 7 5v11"/><path d="M9 21v-6h6v6"/><path d="M9 10h.01"/><path d="M15 10h.01"/></svg>`
  },
  {
    id: 'water',
    label: 'Jal Vibhag',
    hindi: 'जल विभाग / पानी बोर्ड',
    color: '#0284c7',
    bg: '#e0f2fe',
    darkBg: 'rgba(14, 165, 233, 0.22)',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`
  },
  {
    id: 'police',
    label: 'Police Station',
    hindi: 'पुलिस थाना',
    color: '#4338ca',
    bg: '#e0e7ff',
    darkBg: 'rgba(99, 102, 241, 0.22)',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`
  },
  {
    id: 'post_office',
    label: 'Post Office',
    hindi: 'डाकघर',
    color: '#dc2626',
    bg: '#fee2e2',
    darkBg: 'rgba(239, 68, 68, 0.22)',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`
  },
  {
    id: 'aadhaar',
    label: 'Aadhaar & Seva',
    hindi: 'आधार सेवा केंद्र',
    color: '#d97706',
    bg: '#fef3c7',
    darkBg: 'rgba(245, 158, 11, 0.22)',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="12" r="2.5"/><path d="M14 10h4"/><path d="M14 14h3"/></svg>`
  },
  {
    id: 'electricity',
    label: 'Electricity',
    hindi: 'बिजली विभाग',
    color: '#ea580c',
    bg: '#ffedd5',
    darkBg: 'rgba(249, 115, 22, 0.22)',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`
  },
  {
    id: 'rto',
    label: 'RTO / Transport',
    hindi: 'परिवहन कार्यालय',
    color: '#7c3aed',
    bg: '#ede9fe',
    darkBg: 'rgba(139, 92, 246, 0.22)',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`
  },
  {
    id: 'health',
    label: 'Govt Hospital',
    hindi: 'सरकारी अस्पताल / स्वास्थ्य',
    color: '#059669',
    bg: '#d1fae5',
    darkBg: 'rgba(16, 185, 129, 0.22)',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6v12"/><path d="M6 12h12"/><rect x="3" y="3" width="18" height="18" rx="3"/></svg>`
  },
  {
    id: 'fire',
    label: 'Fire Station',
    hindi: 'अग्निशमन केंद्र',
    color: '#b91c1c',
    bg: '#fee2e2',
    darkBg: 'rgba(220, 38, 38, 0.22)',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`
  },
  {
    id: 'revenue',
    label: 'Tehsil / Tax / Court',
    hindi: 'तहसील / न्यायालय / कर',
    color: '#475569',
    bg: '#e2e8f0',
    darkBg: 'rgba(148, 163, 184, 0.2)',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/></svg>`
  },
  {
    id: 'passport',
    label: 'Passport / Civic',
    hindi: 'पासपोर्ट व अन्य सरकारी',
    color: '#0f766e',
    bg: '#ccfbf1',
    darkBg: 'rgba(20, 184, 166, 0.22)',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`
  }
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export function getCategory(id) {
  return CATEGORY_MAP[id] || CATEGORY_MAP.municipal;
}

/**
 * Classifies an OpenStreetMap element's tags into one of our authority categories.
 * Returns null if the element doesn't belong in the civic authority directory.
 */
export function classifyOsmTags(tags = {}) {
  const name = `${tags.name || ''} ${tags['name:en'] || ''} ${tags.operator || ''} ${tags.description || ''}`.toLowerCase();
  const amenity = (tags.amenity || '').toLowerCase();
  const office = (tags.office || '').toLowerCase();
  const government = (tags.government || '').toLowerCase();
  const manMade = (tags.man_made || '').toLowerCase();
  const operatorType = (tags['operator:type'] || '').toLowerCase();

  // Police
  if (amenity === 'police' || /\b(police|thana|chowki|kotwali)\b/.test(name)) {
    return 'police';
  }

  // Post Office
  if (amenity === 'post_office' || /\b(post office|dakghar|gpo|head post|sub post|india post)\b/.test(name)) {
    return 'post_office';
  }

  // Fire Station
  if (amenity === 'fire_station' || /\b(fire station|fire brigade|agnishaman)\b/.test(name)) {
    return 'fire';
  }

  // Aadhaar / Citizen Seva Kendra
  if (
    /\b(aadhaar|aadhar|uidai|seva kendra|jan seva|e-mitra|emitra|csc\b|common service|meeseva|banga one|karnataka one|apna kendra|setu kendra|suvidha kendra)\b/.test(name)
  ) {
    return 'aadhaar';
  }

  // Water / Jal Vibhag
  if (
    office === 'water_utility' ||
    government === 'water_management' ||
    (manMade === 'water_works' && tags.name) ||
    /\b(jal vibhag|jal nigam|jal board|jal sansthan|jal kal|water board|water supply|water works|water dept|bwSSB|hmwssb|cmwssb|djb|sewerage|phed|jalkal|water utility)\b/i.test(name)
  ) {
    return 'water';
  }

  // Electricity / Bijli Vibhag
  if (
    office === 'energy_supplier' ||
    /\b(bijli|vidyut|electricity|discom|bescom|bses|tpddl|msedcl|uppcl|jvvnl|tsspdcl|tangedco|cesc|pspcl|wbsetcl|kseb|ugvcl|dgvcl|pgvcl|mgvcl|power corp|power dept|ndmc power|best undertaking|lesa)\b/i.test(name)
  ) {
    return 'electricity';
  }

  // RTO / Transport
  if (
    government === 'transportation' ||
    /\b(rto|regional transport|transport office|parivahan|arto|dto\b|motor vehicle|transport authority)\b/.test(name)
  ) {
    return 'rto';
  }

  // Passport
  if (/\b(passport|psk\b|popsk|regional passport|rpo\b)\b/.test(name)) {
    return 'passport';
  }

  // Courts / Tax / Revenue / Tehsil / DM / Collectorate
  if (
    amenity === 'courthouse' ||
    office === 'tax' ||
    government === 'tax' ||
    government === 'register_office' ||
    government === 'court' ||
    /\b(court|nyayalaya|tehsil|taluk|collectorate|collector office|district magistrate|dm office|sdm office|income tax|gst office|sub-registrar|sub registrar|revenue office|patwari|block office|bdo office|zila parishad)\b/.test(name)
  ) {
    return 'revenue';
  }

  // Government Hospitals / Health Centres
  if (
    (amenity === 'hospital' || amenity === 'clinic' || amenity === 'doctors') &&
    (operatorType === 'government' ||
      operatorType === 'public' ||
      /\b(government|govt|district hospital|civil hospital|aiims|phc\b|chc\b|primary health|community health|esic|cghs|municipal hospital|general hospital|medical college|health centre|dispensary)\b/.test(name))
  ) {
    return 'health';
  }

  // Municipal / Nagar Nigam / Town Hall / Panchayat
  if (
    amenity === 'townhall' ||
    government === 'municipal' ||
    government === 'administrative' ||
    /\b(nagar nigam|nagar palika|nagar parishad|municipal|corporation|civic centre|civic center|ward office|zonal office|gram panchayat|panchayat bhavan|cantonment board|bmc\b|bbmp|ghmc|kmc\b|pmc\b|amc\b|mcd\b|ndmc|nmc\b|smc\b)\b/.test(name)
  ) {
    return 'municipal';
  }

  // General government offices fall into civic
  if (office === 'government' || amenity === 'public_building') {
    return 'passport';
  }

  return null;
}

export const QUICK_CITIES = [
  { label: 'New Delhi', pin: '110001', lat: 28.6289, lng: 77.2195 },
  { label: 'Mumbai', pin: '400001', lat: 18.9322, lng: 72.8347 },
  { label: 'Bengaluru', pin: '560001', lat: 12.9766, lng: 77.5993 },
  { label: 'Lucknow', pin: '226001', lat: 26.85, lng: 80.9462 },
  { label: 'Jaipur', pin: '302001', lat: 26.9124, lng: 75.7873 },
  { label: 'Pune', pin: '411001', lat: 18.5204, lng: 73.8567 },
  { label: 'Hyderabad', pin: '500001', lat: 17.385, lng: 78.4867 },
  { label: 'Chennai', pin: '600001', lat: 13.0827, lng: 80.2707 },
  { label: 'Kolkata', pin: '700001', lat: 22.5726, lng: 88.3639 },
  { label: 'Ahmedabad', pin: '380001', lat: 23.0225, lng: 72.5714 }
];

export const NATIONAL_HELPLINES = [
  { name: 'National Emergency', desc: 'All-in-one Police, Fire & Ambulance', number: '112', category: 'police', badge: '24×7' },
  { name: 'Police Control Room', desc: 'Immediate police assistance', number: '100', category: 'police', badge: '24×7' },
  { name: 'Fire Brigade', desc: 'Fire & rescue emergencies', number: '101', category: 'fire', badge: '24×7' },
  { name: 'Ambulance / Medical', desc: 'Emergency medical response', number: '108', category: 'health', badge: '24×7' },
  { name: 'UIDAI Aadhaar Helpline', desc: 'Aadhaar status, updates & centres', number: '1947', category: 'aadhaar', badge: 'Toll-Free' },
  { name: 'Electricity Complaint', desc: 'Power outage & billing complaints', number: '1912', category: 'electricity', badge: 'Pan-India' },
  { name: 'India Post Helpline', desc: 'Speed post, parcels & post offices', number: '1800-266-6868', category: 'post_office', badge: 'Toll-Free' },
  { name: 'Cyber Crime Helpline', desc: 'Report online fraud & cybercrime', number: '1930', category: 'police', badge: '24×7' },
  { name: 'Women Helpline', desc: 'Support & emergency help for women', number: '181', category: 'police', badge: '24×7' },
  { name: 'Childline India', desc: 'Protection & aid for children', number: '1098', category: 'municipal', badge: '24×7' },
  { name: 'National Consumer Helpline', desc: 'Civic & consumer grievances', number: '1915', category: 'revenue', badge: 'Toll-Free' },
  { name: 'Health Helpline', desc: 'State medical advice & guidance', number: '104', category: 'health', badge: '24×7' }
];
