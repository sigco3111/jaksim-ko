import {
  queryRestrictedCompound,
  REGIONAL_SUPPRESS_MANIFEST,
  DEV_QUARANTINE_STORAGE_KEY,
  refreshDevQuarantineCache,
} from '../world/arch/zone-policy.js';
import { cameraTanHalfFov, zoomCameraAbout } from '../core/camera-motion.js';
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { bindHudPanels, bindSegments } from './hud-panels.js';
import { bindWeatherHorizon } from './weather-horizon.js';
import { createCurveSelector, JAKARTA_SCHEDULE_MODES } from './curve-selector.js';
import { createAnalyticalPicker } from '../core/analytical-picker.js';
import {
  DISTRICT_ID_LIST,
  DISTRICT_DISPLAY_NAME,
  INFERRED_TYP_LABEL,
  INFERRED_LU_LABEL,
  RES_TIER_LABEL,
  CIVIC_KIND_NAME,
  FRONT_ACCESS,
  GROUP_KIND,
} from '../world/buildings/civic-taxonomy.js';
import { resolveJakartaDistrict } from '../world/buildings/regional-grammars/jakarta-districts.js';
import { rdtrLabel } from '../world/buildings/rdtr-zoning.js';
import { FIDELITY_TIER_NAME } from '../world/buildings/evidence-codes.js';
import { getTenantRecord } from '../world/buildings/tenant-registry.js';
import { lookupRealWorldLogoForSlot } from '../world/arch/realworld-registry.js';
import { GOAL_NAMES, WAIT_REASON_NAMES } from '../sim/citizen-ledger.js';
import { STOP_REASON_NAMES } from '../sim/vehicle-ledger.js';

export function intersectPickMesh(ray, m, hits) {
  const g = m.geometry;
  const attrs = g?.attributes;
  if (!attrs?.position?.array || !attrs?.aMeta?.array || (g.index && !g.index.array)) return;
  /* Guard Three.js r180 checkGeometryIntersection against CPU-dropped normal/uv/uv1 arrays (null[idx] crash!) */
  const dropN = attrs.normal && !attrs.normal.array ? attrs.normal : null;
  const dropU = attrs.uv && !attrs.uv.array ? attrs.uv : null;
  const dropU1 = attrs.uv1 && !attrs.uv1.array ? attrs.uv1 : null;
  if (dropN) attrs.normal = undefined;
  if (dropU) attrs.uv = undefined;
  if (dropU1) attrs.uv1 = undefined;
  try {
    ray.intersectObject(m, false, hits);
  } finally {
    if (dropN) attrs.normal = dropN;
    if (dropU) attrs.uv = dropU;
    if (dropU1) attrs.uv1 = dropU1;
  }
}

const RES_REASON_LABEL = ['', 'heuristik distrik', 'RDTR', 'RDTR + ukuran', 'ukuran mengoreksi RDTR', 'gang mengoreksi RDTR'];
const TENANT_PROV_LABEL = ['', 'terverifikasi', 'data nama tempat', 'simulasi'];
const _tipTenant = {};

const _ARCH_LABELS = [
  'Commuter', 'Office worker', 'Student', 'Shopper', 'Resident',
  'Jogger', 'Nightlife', 'Vendor', 'Staff',
];
const _LOC_MODE_LABELS = [
  'Indoors', 'Walking', 'TransJakarta', 'Rail', 'Ride-hail',
  'Evacuating', 'Sheltering', 'Private vehicle', 'Mikrotrans',
];
const _HEALTH_LABELS = ['', 'Injured', 'Incapacitated', 'Casualty'];
const _GOAL_LABELS = {
  REST_HOME: 'Rest at home',
  WORK_SHIFT: 'Work shift',
  STUDY_CLASS: 'Study / class',
  DINE_LUNCH: 'Dining',
  SHOP_MALL: 'Shopping',
  PRAY_MOSQUE: 'Prayer',
  PARK_LEISURE: 'Park / leisure',
  WALK_PET: 'Walking pet',
  HOTEL_STAY: 'Hotel stay',
  ESCORT_SD: 'School escort',
  NIGHTLIFE: 'Nightlife',
  EVACUATE: 'Evacuating',
  SHELTER_RAIN: 'Sheltering from rain',
};
const _SURFACE_LABELS = {
  sidewalk: 'Sidewalk',
  jpo: 'JPO Skybridge',
  jpo_stair: 'JPO Stair',
  crosswalk: 'Crosswalk',
  alley: 'Alley / Gang',
  halte_deck: 'Halte Deck',
  curb_stop: 'Curb Bus Stop',
  rail_platform: 'Rail Platform',
  rail_stair: 'Rail Stair',
  ramp: 'Access Ramp',
  open_space: 'Open Space',
  indoor: 'Indoors',
  vehicle: 'Inside Vehicle',
};
const _PED_STATE_LABELS = {
  walk: 'Walking',
  pause: 'Paused',
  cross_xw: 'Crossing street',
  wait_xw: 'Waiting at crosswalk',
  to_seat: 'Walking to seat',
  from_seat: 'Leaving seat',
  sit_bench: 'Seated',
  hail_book: 'Booking ride-hail',
  hail_wave: 'Waiting for ride-hail',
  hail_board: 'Boarding ride-hail',
  in_vehicle: 'In ride-hail',
  to_portal: 'Entering building',
  inside_portal: 'Inside building',
  from_portal: 'Exiting building',
  to_parked_veh: 'Walking to parked vehicle',
  driving_private: 'Driving private vehicle',
  from_parked_veh: 'Exiting parked vehicle',
  open_activity: 'Outdoor activity',
  waiter_serve: 'Serving table',
  interact_post: 'At duty post',
  interact_atm: 'At ATM / kiosk',
  tj_ramp_in: 'Entering halte ramp',
  tj_ramp_out: 'Exiting halte ramp',
  to_gate: 'Walking to turnstile',
  tap_gate: 'Tapping in',
  tap_exit_gate: 'Tapping out',
  to_skydeck: 'Heading to skydeck',
  skydeck_view: 'Viewing on skydeck',
  to_door: 'Walking to bus door',
  queue_door: 'Queueing for bus',
  board_bus: 'Boarding bus',
  riding_tj: 'Riding TransJakarta',
  alight_bus: 'Alighting bus',
  rail_stair_in: 'Entering station stair',
  rail_stair_out: 'Exiting station stair',
  rail_tap_in: 'Tapping in (rail)',
  rail_tap_out: 'Tapping out (rail)',
  rail_wait: 'Waiting for train',
  rail_board: 'Boarding train',
  riding_rail: 'Riding train',
  rail_alight: 'Alighting train',
  casualty: 'Incapacitated',
};
const _WAIT_CODE_LABELS = {
  NONE: '',
  CROSSWALK_SIGNAL: 'Waiting for crosswalk signal',
  CROSSWALK_GAP: 'Waiting for traffic gap',
  QUEUE_COUNTER: 'Queueing at venue',
  TRANSIT_ARRIVAL: 'Waiting for transit',
  RIDE_HAIL_PICKUP: 'Waiting for ride-hail',
  SOCIAL_CHAT: 'Socializing',
  DOG_SNIFF: 'Walking dog',
  WORK_DUTY_POST: 'On duty post',
  SEATED_DINING: 'Seated dining',
  SEATED_REST: 'Seated / resting',
  RAIN_SHELTER: 'Sheltering from rain',
  NAV_BLOCKED: '차단됨',
  INJURED: 'Injured',
};
const _ROLE_LABELS = [
  'None', 'Desk', 'Meeting', 'Pantry', 'Overtime', 'Cleaning', 'Security',
  'Shop', 'Dine', 'Rest', 'Sleep', 'Prayer', 'Study', 'Patient',
];
const _ROLE_KEY_TO_LABEL = {
  desk: 'Desk',
  meeting: 'Meeting',
  pantry: 'Pantry',
  overtime: 'Overtime',
  cleaning: 'Cleaning',
  security: 'Security',
  shop: 'Shop',
  dine: 'Dine',
  rest: 'Rest',
  sleep: 'Sleep',
  prayer: 'Prayer',
  study: 'Study',
  patient: 'Patient',
};
const _SUMMARY_META_KEYS = new Set([
  'total', 'capacity', 'affId', 'osmId', 'zones', 'occupancy', 'byZone',
  'roles', 'roleCounts', 'counts', 'entries', 'kind', 'name',
]);
const _STOP_LABELS = {
  moving: 'Moving',
  red_signal: 'Red signal',
  vehicle_ahead: 'Vehicle ahead',
  junction_box_hold: 'Junction clearance',
  crosswalk_pedestrian: 'Pedestrian yield',
  rail_crossing: 'Rail crossing',
  narrow_alley_yield: 'Narrow alley yield',
  parking_maneuver: 'Parking maneuver',
  ride_hail_boarding: 'Ride-hail boarding',
  road_incident: 'Road incident',
  disaster_hazard: 'Disaster hazard',
  downstream_spillback: 'Downstream spillback',
  deadlock_yield: 'Deadlock yield',
  bus_dwell: 'Bus dwell',
  unknown: 'UNKNOWN (BUG)',
};
const _VEH_TYPE_LABELS = {
  car: 'Car',
  moto: 'Motorcycle',
  motoOjol: 'Ojol (Moto)',
  ojol: 'Ojol (Moto)',
  hatch: 'Hatchback',
  suv: 'SUV',
  sedan: 'Sedan',
  mpvLux: 'MPV',
  evMicro: 'Micro EV',
  pickup: 'Pickup',
  taxi: 'Taxi',
  mikro: 'Mikrotrans',
  bajaj: 'Bajaj',
  vanCommuter: 'Commuter van',
  box: 'Box truck',
  truck: 'Truck',
  container: 'Container truck',
  semiCab: 'Container truck',
  bus: 'Bus',
  transjakarta: 'TransJakarta',
  ambulance: 'Ambulance',
  patwal: 'Patwal',
};
const _TJ_STATES = new Set([
  'tj_ramp_in', 'tj_ramp_out', 'to_gate', 'tap_gate', 'tap_exit_gate',
  'to_skydeck', 'skydeck_view', 'to_door', 'queue_door', 'board_bus',
  'riding_tj', 'alight_bus',
]);
const _RAIL_STATES = new Set([
  'rail_stair_in', 'rail_stair_out', 'rail_tap_in', 'rail_tap_out',
  'rail_wait', 'rail_board', 'riding_rail', 'rail_alight',
]);
const _HIDDEN_PED_STATES = new Set([
  'inside_portal', 'in_vehicle', 'driving_private', 'riding_tj', 'riding_rail',
]);

function _cleanVisible(v) {
  return String(v ?? '').replace(/\u2014|--+/g, ' · ').replace(/\s{2,}/g, ' ').trim();
}
function _humanizeToken(raw) {
  const s = _cleanVisible(raw);
  if (!s) return '';
  if (!s.includes('_') && /[a-z]/.test(s) && /[A-Z]/.test(s)) return s;
  const low = s.replace(/_/g, ' ').toLowerCase();
  return low.charAt(0).toUpperCase() + low.slice(1);
}
function _affLabel(ctx, affId) {
  if (!Number.isFinite(affId) || affId < 0) return '';
  const aff = ctx?.CITY_INTEL?.items?.[affId];
  if (!aff) return '';
  if (aff.name) return _cleanVisible(aff.name);
  if (aff.kind) return _humanizeToken(aff.kind);
  return '';
}
function _deckLabel(ctx, deckId) {
  if (typeof deckId === 'string' && deckId.trim()) return _cleanVisible(deckId);
  if (!Number.isFinite(deckId) || deckId < 0) return '';
  const dk = ctx?.WORLD_ANCHORS?.halteDecks?.[deckId];
  if (dk?.name) return _cleanVisible(dk.name);
  if (dk?.label) return _cleanVisible(dk.label);
  return `Deck #${Math.round(deckId)}`;
}
function _formatWaitReason(raw) {
  if (raw == null || raw === false) return '';
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return '';
    const key = WAIT_REASON_NAMES[raw];
    return key ? (_WAIT_CODE_LABELS[key] ?? _humanizeToken(key)) : `Wait #${raw}`;
  }
  const s = _cleanVisible(raw);
  if (!s || s === '0') return '';
  const up = s.toUpperCase();
  if (up === 'NONE') return '';
  if (Object.prototype.hasOwnProperty.call(_WAIT_CODE_LABELS, up)) return _WAIT_CODE_LABELS[up];
  if (/^[A-Z0-9_]+$/.test(s)) return _humanizeToken(s);
  return s;
}
function _formatGoal(raw) {
  if (raw == null) return '';
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return '';
    const key = GOAL_NAMES[raw];
    return key ? (_GOAL_LABELS[key] || _humanizeToken(key)) : '';
  }
  const s = _cleanVisible(raw);
  if (!s) return '';
  const up = s.toUpperCase().replace(/^GOAL_/, '');
  return _GOAL_LABELS[up] || (/^[A-Z0-9_]+$/.test(s) ? _humanizeToken(s) : s);
}
function _formatRole(raw) {
  if (raw == null || raw === false) return '';
  if (typeof raw === 'number') {
    const idx = Math.round(raw);
    return idx > 0 && idx < _ROLE_LABELS.length ? _ROLE_LABELS[idx] : '';
  }
  const s = _cleanVisible(raw);
  if (!s) return '';
  const norm = s.toLowerCase().replace(/^role_/, '');
  if (norm === 'none' || norm === '0') return '';
  return _ROLE_KEY_TO_LABEL[norm] || _humanizeToken(norm);
}
function _inferSurfaceKind(p, locMode) {
  if (p?.surfaceKind) return String(p.surfaceKind);
  const st = p?.st || '';
  if (st === 'inside_portal' || locMode === 0) return 'indoor';
  if (st === 'riding_tj' || st === 'riding_rail' || st === 'in_vehicle' || st === 'driving_private') return 'vehicle';
  if (st === 'tj_ramp_in' || st === 'tj_ramp_out') return 'ramp';
  if (st === 'rail_stair_in' || st === 'rail_stair_out') return 'rail_stair';
  if (_RAIL_STATES.has(st)) return 'rail_platform';
  if (_TJ_STATES.has(st) || p?.onDeck) return 'halte_deck';
  if (st === 'open_activity') return 'open_space';
  if (st === 'cross_xw' || st === 'wait_xw') return 'crosswalk';
  const sk = p?.seg?.kind;
  if (sk) return String(sk);
  return p ? 'sidewalk' : '';
}
function _readNeeds(causal, led, cid) {
  const keys = [
    ['hunger', 'Hunger'],
    ['energy', 'Energy'],
    ['work', 'Work'],
    ['social', 'Social'],
    ['comfort', 'Comfort'],
  ];
  const src = causal?.needs && typeof causal.needs === 'object' ? causal.needs : null;
  const raw = [];
  let hasAny = false;
  let maxVal = -1;
  let hasFrac = false;
  for (let i = 0; i < keys.length; i++) {
    const [k, label] = keys[i];
    const capK = 'need' + label;
    let v = src && Number.isFinite(src[k]) ? src[k]
      : (src && Number.isFinite(src[capK]) ? src[capK] : (Number.isFinite(causal?.[capK]) ? causal[capK] : NaN));
    let known255 = false;
    if (!Number.isFinite(v) && led && cid >= 0 && led[capK] && cid < led[capK].length) {
      v = led[capK][cid];
      known255 = true;
    }
    if (Number.isFinite(v)) {
      hasAny = true;
      if (!known255) {
        if (v > maxVal) maxVal = v;
        if (v > 0 && v < 1) hasFrac = true;
      }
    }
    raw.push({ label, v, known255 });
  }
  if (!hasAny && led?.needsPacked && cid >= 0 && cid < led.needsPacked.length) {
    const np = led.needsPacked[cid] >>> 0;
    return [
      { label: 'Hunger', pct: Math.round(((np >>> 8) & 255) / 2.55) },
      { label: 'Energy', pct: Math.round((np & 255) / 2.55) },
      { label: 'Work', pct: Math.round(((np >>> 16) & 255) / 2.55) },
      { label: 'Social', pct: Math.round(((np >>> 24) & 255) / 2.55) },
    ];
  }
  if (!hasAny) return [];
  const scale255 = causal?.needsScale === 255 || maxVal > 100;
  const scale01 = !scale255 && (causal?.needsScale === 1 || (maxVal <= 1 && hasFrac));
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const it = raw[i];
    if (!Number.isFinite(it.v)) continue;
    const pct = (it.known255 || scale255) ? Math.round(Math.max(0, Math.min(255, it.v)) / 2.55)
      : scale01 ? Math.round(Math.max(0, Math.min(1, it.v)) * 100)
      : Math.round(Math.max(0, Math.min(100, it.v)));
    out.push({ label: it.label, pct });
  }
  return out;
}

export function formatInteriorRoles(summary, fallbackCounts = null) {
  const out = [];
  const pushRole = (label, count) => {
    const n = Math.round(Number(count) || 0);
    if (!label || n <= 0) return;
    out.push({ label, count: n });
  };
  const readIndexed = arr => {
    if (!arr || typeof arr.length !== 'number') return false;
    let found = false;
    for (let i = 1; i < arr.length && i < _ROLE_LABELS.length; i++) {
      const n = Number(arr[i]) || 0;
      if (n > 0) { pushRole(_ROLE_LABELS[i], n); found = true; }
    }
    return found;
  };
  if (Array.isArray(summary)) {
    for (let i = 0; i < summary.length; i++) {
      const it = summary[i];
      if (!it) continue;
      if (Array.isArray(it)) pushRole(_formatRole(it[0]) || _cleanVisible(it[0]), it[1]);
      else if (typeof it === 'object') pushRole(it.label ? _cleanVisible(it.label) : _formatRole(it.role), it.count ?? it.value);
    }
  } else if (summary && typeof summary === 'object') {
    if (Array.isArray(summary.entries)) {
      for (let i = 0; i < summary.entries.length; i++) {
        const it = summary.entries[i];
        if (!it) continue;
        if (Array.isArray(it)) pushRole(_formatRole(it[0]) || _cleanVisible(it[0]), it[1]);
        else if (typeof it === 'object') pushRole(it.label ? _cleanVisible(it.label) : _formatRole(it.role), it.count ?? it.value);
      }
    } else if (summary.roles && typeof summary.roles === 'object') {
      if (Array.isArray(summary.roles) || ArrayBuffer.isView(summary.roles)) readIndexed(summary.roles);
      else {
        for (const [k, v] of Object.entries(summary.roles)) {
          if (_SUMMARY_META_KEYS.has(k)) continue;
          pushRole(_formatRole(k) || _humanizeToken(k), v);
        }
      }
    } else if (summary.roleCounts || summary.counts) {
      readIndexed(summary.roleCounts || summary.counts);
    } else if (ArrayBuffer.isView(summary)) {
      readIndexed(summary);
    } else {
      for (const [k, v] of Object.entries(summary)) {
        if (_SUMMARY_META_KEYS.has(k) || typeof v !== 'number') continue;
        pushRole(_formatRole(k) || _humanizeToken(k), v);
      }
    }
  }
  if (!out.length && fallbackCounts) readIndexed(fallbackCounts);
  return out;
}

export function buildBuildingOccupancyModel(ctx, osmId) {
  const intel = ctx?.CITY_INTEL;
  if (!intel || osmId == null || !intel.byOsmId) return null;
  let affId = intel.byOsmId.has(osmId) ? intel.byOsmId.get(osmId) : -1;
  if (affId < 0) {
    const asStr = String(osmId);
    if (intel.byOsmId.has(asStr)) affId = intel.byOsmId.get(asStr);
  }
  if (affId < 0 || !intel.items) return null;
  const aff = intel.items[affId];
  if (!aff) return null;
  const summary = typeof ctx?.citizenLedger?.getBuildingActivitySummary === 'function'
    ? ctx.citizenLedger.getBuildingActivitySummary(affId)
    : null;
  const sem = typeof intel.getSemanticObject === 'function' ? intel.getSemanticObject(aff) : null;
  const occState = sem?.occupancyState;
  const occ = Math.max(0, Math.round(
    occState?.total ?? (intel._liveAuthoritativeOccupancy ? (intel.affTotalOcc?.[affId] | 0) : aff.occCount) ?? 0
  ));
  const cap = Math.max(0, Math.round(Math.max(
    Number.isFinite(sem?.capacity) ? sem.capacity : 0,
    Number.isFinite(aff.capacity) ? aff.capacity : 0,
    Number.isFinite(aff.expectedLiveCap) ? aff.expectedLiveCap : 0,
    Number.isFinite(summary?.capacity) ? summary.capacity : 0,
    Number.isFinite(summary?.expectedLiveCap) ? summary.expectedLiveCap : 0
  )));
  const zones = [
    ['Ground public', Math.max(0, Math.round(occState?.groundPublic ?? aff._zone0 ?? 0))],
    ['Mid work/study', Math.max(0, Math.round(occState?.midWorkStudy ?? aff._zone1 ?? 0))],
    ['Upper res/hotel', Math.max(0, Math.round(occState?.upperResGuest ?? aff._zone2 ?? 0))],
    ['Staff on duty', Math.max(0, Math.round(occState?.staffDuty ?? aff._zone3 ?? 0))],
  ];
  const roles = formatInteriorRoles(summary, aff._roleCounts || null);
  let status = '';
  let statusAlert = false;
  if (aff.destroyed) { status = 'Destroyed'; statusAlert = true; }
  else if (aff.burning) { status = 'Burning'; statusAlert = true; }
  else if (aff.contaminated) { status = 'Contaminated'; statusAlert = true; }
  else if ((sem && sem.availability === false) || summary?.isClosed || aff.isClosed) { status = 'Closed'; }
  return { affId, occ, cap, zones, roles, status, statusAlert };
}

export function formatStopEvidence(reasonCode, ev, v = null) {
  let raw = '';
  if (typeof reasonCode === 'string') raw = reasonCode;
  else if (typeof ev?.reason === 'string' && ev.reason) raw = ev.reason;
  else if (typeof reasonCode === 'number' && reasonCode >= 0 && reasonCode < STOP_REASON_NAMES.length) raw = STOP_REASON_NAMES[reasonCode] || '';
  const norm = raw.toLowerCase().replace(/^stop_/, '').trim();
  const noteStr = typeof ev?.note === 'string' ? _cleanVisible(ev.note) : '';
  const noteLow = noteStr.toLowerCase();
  const isBusDwell = norm === 'bus_dwell' || (!norm && (v?.dwell || 0) > 0);
  const isDisaster = norm === 'disaster' || norm === 'disaster_hazard' || (!norm && !!v?._wreck);
  const isUnknown = norm === 'unknown'
    || norm.includes('unknown')
    || noteLow === 'unattributed_stop'
    || (typeof reasonCode === 'number' && reasonCode > 0 && !norm && !isBusDwell && !isDisaster);
  const label = isUnknown ? 'UNKNOWN (BUG)'
    : isBusDwell ? 'Bus dwell'
    : isDisaster ? 'Disaster hazard'
    : (_STOP_LABELS[norm] || (norm ? _humanizeToken(norm) : 'Stopped'));
  const parts = [];
  if (ev && typeof ev === 'object') {
    if (Number.isFinite(ev.blockerId) && ev.blockerId >= 0) {
      const prefix = (norm === 'narrow_alley_yield' || norm === 'junction_box_hold' || norm === 'deadlock_yield')
        ? 'Yielding to' : 'Vehicle ahead';
      parts.push(`${prefix} #${ev.blockerId}`);
    }
    if ((Number.isFinite(ev.signalId) && ev.signalId >= 0) || (typeof ev.signalId === 'string' && ev.signalId)) {
      const ph = ev.phase ? _cleanVisible(ev.phase) : '';
      parts.push(ph && ph.toLowerCase() !== 'red' ? `Signal #${ev.signalId} (${ph})` : `Red signal #${ev.signalId}`);
    }
    if (Number.isFinite(ev.pedId) && ev.pedId >= 0) parts.push(`Pedestrian #${ev.pedId}`);
    if (!isBusDwell && Number.isFinite(ev.outEdgeId) && ev.outEdgeId >= 0) {
      if (norm === 'downstream_spillback') parts.push(`Downstream spillback · edge #${ev.outEdgeId}`);
      else if (norm === 'junction_box_hold') parts.push(`Exit edge #${ev.outEdgeId}`);
      if (Number.isFinite(ev.freeM) && ev.freeM >= 0) parts.push(`${ev.freeM.toFixed(1)} m free`);
    }
    if (Number.isFinite(ev.bayIdx) && ev.bayIdx >= 0) parts.push(`Parking bay #${ev.bayIdx}`);
    if (Number.isFinite(ev.junctionId) && ev.junctionId >= 0) parts.push(`Junction #${ev.junctionId}`);
    if ((Number.isFinite(ev.incidentId) && ev.incidentId >= 0) || (typeof ev.incidentId === 'string' && ev.incidentId)) {
      parts.push(`Incident #${ev.incidentId}`);
    }
    if (Number.isFinite(ev.edgeId) && ev.edgeId >= 0 && isBusDwell) {
      parts.push(Number.isFinite(ev.stopS) && ev.stopS >= 0 ? `Edge #${ev.edgeId} · s ${ev.stopS.toFixed(0)} m` : `Edge #${ev.edgeId}`);
    }
    if (Number.isFinite(ev.distM) && ev.distM >= 0 && !(isBusDwell && ev.distM === 0)) parts.push(`${ev.distM.toFixed(1)} m`);
    if (noteStr && !(isUnknown && noteLow === 'unattributed_stop') && noteLow !== norm && !(isBusDwell && noteLow === 'bus_dwell')) {
      parts.push(/^[a-z0-9_]+$/i.test(noteStr) ? _humanizeToken(noteStr) : noteStr);
    }
  } else if (isBusDwell && v?.e && Number.isFinite(v.e.i)) {
    parts.push(`Bus dwell · edge #${v.e.i}`);
  } else if (isUnknown) {
    parts.push('Unattributed stop');
  }
  return { label, norm, isUnknown, detail: parts.join(' · ') };
}

export function buildCitizenInspectorModel(ctx, { cid = -1, pedId = -1, ped = null } = {}) {
  const led = ctx?.citizenLedger || null;
  const p = ped || null;
  const effCid = (Number.isFinite(cid) && cid >= 0) ? cid : ((p && Number.isFinite(p.citizenId) && p.citizenId >= 0) ? p.citizenId : -1);
  const effPedId = (p && Number.isFinite(p.id) && p.id >= 0) ? p.id : ((Number.isFinite(pedId) && pedId >= 0) ? pedId : -1);
  const causal = (effCid >= 0 && typeof led?.getCitizenCausalState === 'function')
    ? (led.getCitizenCausalState(effCid, {}, ctx?.vehicleLedger || null) || null)
    : null;
  const archRaw = causal?.archetype ?? causal?.arch ?? p?.archetype ?? p?.arch ?? (effCid >= 0 ? led?.arch?.[effCid] : undefined);
  const roleLabel = typeof archRaw === 'string' && archRaw
    ? _humanizeToken(archRaw)
    : (_ARCH_LABELS[archRaw] || (p?.role && p.role !== 'citizen' ? _humanizeToken(p.role) : 'Citizen'));
  const locMode = causal?.locMode ?? p?.locMode ?? (effCid >= 0 ? led?.locMode?.[effCid] : undefined);
  const health = causal?.healthState ?? p?.healthState ?? (effCid >= 0 ? led?.healthState?.[effCid] : 0) ?? 0;
  const goalText = _formatGoal(causal?.goal ?? causal?.activity ?? causal?.goalCode ?? p?.goalCode ?? (effCid >= 0 ? led?.goalCode?.[effCid] : undefined));
  const destAffId = causal?.destAffId ?? p?.destAffId ?? (effCid >= 0 ? led?.destAffId?.[effCid] : -1) ?? -1;
  const insideAffId = causal?.insideAffId ?? p?.insideAffId ?? (effCid >= 0 ? led?.insideAffId?.[effCid] : -1) ?? -1;
  const destName = _affLabel(ctx, destAffId) || (causal?.destName ? _cleanVisible(causal.destName) : '') || (p?.destKind ? _humanizeToken(p.destKind) : '');
  const insideName = _affLabel(ctx, insideAffId) || (causal?.insideName ? _cleanVisible(causal.insideName) : '');

  const stRaw = p?.st || causal?.state || (locMode === 0 ? 'inside_portal' : '');
  const stateLabel = _PED_STATE_LABELS[stRaw] || _humanizeToken(stRaw) || 'Idle';
  const spd = p ? (Number.isFinite(p.speed) && p.speed > 0 ? p.speed : ((p.mv || 0) > 0.05 ? (p.v || 1.2) * p.mv : 0)) : 0;
  const stateText = spd > 0.15 && (stRaw === 'walk' || stRaw === 'cross_xw' || stRaw === 'to_portal' || stRaw === 'from_portal')
    ? `${stateLabel} · ${spd.toFixed(1)} m/s`
    : stateLabel;

  const surfKind = causal?.surfaceKind || _inferSurfaceKind(p, locMode);
  const surfLabel = _SURFACE_LABELS[surfKind] || _humanizeToken(surfKind) || 'Ground';
  const rawSurfId = p?.surfaceId ?? causal?.surfaceId;
  const surfId = (rawSurfId != null && rawSurfId !== '' && rawSurfId !== -1) ? rawSurfId
    : (p?.deckId >= 0 ? `deck ${p.deckId}` : (p?.railStation?.id ?? (Number.isFinite(p?.seg?.id) ? p.seg.id : null)));
  const surfaceText = surfId != null
    ? `${surfLabel} · ${typeof surfId === 'number' ? '#' + surfId : _cleanVisible(surfId)}`
    : surfLabel;
  const elevY = Number.isFinite(p?.y) ? p.y : (Number.isFinite(causal?.y) ? causal.y : NaN);

  const inTj = !!p && (_TJ_STATES.has(p.st) || p.deckId >= 0 || p.onDeck);
  const inRail = !!p && (_RAIL_STATES.has(p.st) || !!p.railStation);
  let tjDiag = null;
  if (inTj && typeof ctx?.tjNpcCtrl?.getCommuterDiagnostics === 'function') {
    const d = ctx.tjNpcCtrl.getCommuterDiagnostics(p, {});
    if (d && (d.halteName || (Number.isFinite(d.deckId) && d.deckId >= 0) || d.state || Number.isFinite(d.waitingSec))) tjDiag = d;
  }
  let railDiag = null;
  if (!tjDiag && inRail && typeof ctx?.railStationCtrl?.getRailCommuterDiagnostics === 'function') {
    const d = ctx.railStationCtrl.getRailCommuterDiagnostics(p, {});
    if (d && (d.stationName || d.halteName || d.stationId || d.state || Number.isFinite(d.waitingSec))) railDiag = d;
  }
  const tDiag = tjDiag || railDiag;

  const be = p?.blockEvidence || causal?.blockEvidence || null;
  let blocked = null;
  if (be && typeof be === 'object') {
    const progM = Number.isFinite(be.progressM) ? be.progressM : (Number.isFinite(be.progress) ? be.progress : NaN);
    const stuckS = Number.isFinite(be.stuckSec) ? be.stuckSec : (Number.isFinite(be.stuckS) ? be.stuckS : (Number.isFinite(be.elapsedSec) ? be.elapsedSec : NaN));
    const progText = Number.isFinite(progM) && Number.isFinite(stuckS)
      ? `${progM.toFixed(2)} m / ${stuckS.toFixed(1)} s`
      : Number.isFinite(stuckS) ? `${stuckS.toFixed(1)} s stalled`
      : Number.isFinite(progM) ? `${progM.toFixed(2)} m` : '';
    blocked = {
      obstacle: be.obstacle ? _cleanVisible(be.obstacle) : 'Unknown obstacle',
      progress: progText,
      recovery: be.recovery ? _cleanVisible(be.recovery) : (be.action ? _cleanVisible(be.action) : 'Replanning'),
    };
  }

  const waitText = _formatWaitReason(p?.waitReason) || _formatWaitReason(p?.waitReasonCode) || _formatWaitReason(causal?.waitReason);
  const subParts = [roleLabel];
  if (goalText) subParts.push(goalText);
  if (effCid >= 0 && effPedId >= 0) subParts.push(`Slot ${effPedId}`);
  if (health > 0 && _HEALTH_LABELS[health]) subParts.push(_HEALTH_LABELS[health]);

  const rows = [];
  if (goalText || destName) {
    rows.push(['Activity / Goal', destName ? (goalText ? `${goalText} · ${destName}` : destName) : goalText, false, true]);
  }
  rows.push(['Surface', surfaceText]);
  if (Number.isFinite(elevY)) rows.push(['Elevation', `${elevY.toFixed(2)} m`, true]);
  rows.push(['State', stateText]);
  if (waitText && !(blocked && waitText.toLowerCase() === 'blocked')) {
    rows.push(['Why stopped', waitText, false, true]);
  }
  if (!p) {
    rows.push(['Tracking', insideName ? `Indoors · ${insideName}` : (locMode === 0 ? 'Indoors' : 'Macro ledger')]);
  }

  const transitRows = [];
  if (tDiag) {
    const isRail = !!railDiag && !tjDiag;
    const stopLbl = isRail ? 'Station' : (tDiag.isCurbStop ? 'Curb stop' : 'Halte');
    const stopName = tDiag.halteName || tDiag.stationName || (Number.isFinite(tDiag.deckId) && tDiag.deckId >= 0 ? _deckLabel(ctx, tDiag.deckId) : '') || (tDiag.stationId ? _cleanVisible(tDiag.stationId) : '');
    if (stopName) transitRows.push([stopLbl, _cleanVisible(stopName)]);
    const qLen = Number(tDiag.queueLen);
    const qRank = Number(tDiag.queueRank);
    if (Number.isFinite(qLen) && qLen > 0) {
      const rankDisp = Number.isFinite(qRank) && qRank > 0 ? Math.min(qLen, Math.round(qRank)) : null;
      transitRows.push(['Queue', rankDisp != null ? `${rankDisp} of ${Math.round(qLen)}` : `${Math.round(qLen)} waiting`, true]);
    }
    const isWaitSt = tDiag.state === 'queue_door' || tDiag.state === 'to_door' || tDiag.state === 'to_gate'
      || tDiag.state === 'tap_gate' || tDiag.state === 'tj_ramp_in' || tDiag.state === 'rail_wait'
      || tDiag.state === 'rail_stair_in' || tDiag.state === 'rail_tap_in';
    const wSec = Number(tDiag.waitingSec);
    if (Number.isFinite(wSec) && wSec >= 0 && (wSec > 0 || isWaitSt)) transitRows.push(['Waiting', `${Math.round(wSec)} s`, true]);
    const eSec = Number(tDiag.expectedWaitSec);
    if (Number.isFinite(eSec) && eSec >= 0 && (eSec > 0 || isWaitSt)) transitRows.push(['Expected wait', `${Math.round(eSec)} s`, true]);
    if (tDiag.nextAction) {
      const naRaw = _cleanVisible(tDiag.nextAction);
      const naTxt = (naRaw.includes('_') || /^[A-Z0-9_]+$/.test(naRaw)) ? _humanizeToken(naRaw) : naRaw;
      if (naTxt) transitRows.push(['Next action', naTxt, false, true]);
    }
    if (tDiag.reason) {
      const rTxt = _formatWaitReason(tDiag.reason);
      if (rTxt && rTxt !== waitText) transitRows.push(['Transit status', rTxt, false, true]);
    }
  }

  const needs = _readNeeds(causal, led, effCid);
  const tripRows = [];
  const modeRaw = causal?.mode ?? causal?.tripMode ?? p?.tripMode;
  const modeText = typeof modeRaw === 'string' && modeRaw && modeRaw !== 'indoor'
    ? ({ transit_tj: 'TransJakarta', transit_rail: 'Rail', walk: 'Walking', private_veh: 'Private vehicle', ride_hail: 'Ride-hail', mikro: 'Mikrotrans' }[modeRaw] || _humanizeToken(modeRaw))
    : (Number.isFinite(locMode) && locMode > 0 ? (_LOC_MODE_LABELS[locMode] || '') : '');
  if (modeText) tripRows.push(['Mode', modeText]);

  const tp = p?.transitPlan || causal?.transitPlan || null;
  let bDeck = tp ? (tp.boardDeckName ?? tp.boardDeck ?? tp.boardDeckId) : undefined;
  let aDeck = tp ? (tp.alightDeckName ?? tp.alightDeck ?? tp.alightDeckId) : undefined;
  if ((bDeck == null || bDeck === -1) && effCid >= 0 && led?.planBoardDeckId && effCid < led.planBoardDeckId.length) {
    const d0 = led.planBoardDeckId[effCid];
    if (d0 >= 0) bDeck = d0;
  }
  if ((aDeck == null || aDeck === -1) && effCid >= 0 && led?.planAlightDeckId && effCid < led.planAlightDeckId.length) {
    const d1 = led.planAlightDeckId[effCid];
    if (d1 >= 0) aDeck = d1;
  }
  if ((bDeck == null || bDeck === -1) && p && (p.tjOriginDeck >= 0 || p.tjDestDeckId >= 0)) {
    if (p.tjOriginDeck >= 0) bDeck = p.tjOriginDeck;
    if (p.tjDestDeckId >= 0) aDeck = p.tjDestDeckId;
  }
  const bLbl = _deckLabel(ctx, bDeck);
  const aLbl = _deckLabel(ctx, aDeck);
  if (bLbl || aLbl) {
    tripRows.push(['Transit plan', `${bLbl || '?'} -> ${aLbl || '?'}`, false, true]);
  }

  const ownerVehId = [
    causal?.ownerVehId,
    effCid >= 0 ? led?.ownerVehId?.[effCid] : -1,
    p?.ownerVehId,
    p?._driveVehUid,
  ].find(x => Number.isFinite(x) && x >= 0);
  if (ownerVehId != null) {
    const vTag = p?.st === 'driving_private' ? ' · driving' : '';
    tripRows.push(['Vehicle', `#${ownerVehId}${vTag}`, true]);
  }

  const roleCode = causal?.interiorRole ?? p?.interiorRole ?? (effCid >= 0 ? led?.interiorRole?.[effCid] : undefined);
  const intRoleText = _formatRole(roleCode);
  if (intRoleText || locMode === 0 || stRaw === 'inside_portal' || insideAffId >= 0) {
    if (intRoleText) tripRows.push(['Interior role', insideName ? `${intRoleText} · ${insideName}` : intRoleText, false, Boolean(insideName)]);
  }

  return {
    title: effCid >= 0 ? `Citizen #${effCid}` : `Citizen #${Math.max(0, effPedId)}`,
    subtitle: subParts.join(' · '),
    alert: Boolean(blocked),
    rows,
    transitRows,
    blocked,
    needs,
    tripRows,
  };
}

export function buildVehicleInspectorModel(ctx, { uid = -1, vid = -1, veh = null } = {}) {
  const v = veh || null;
  const effUid = (v && Number.isFinite(v.uid) && v.uid >= 0) ? v.uid : ((Number.isFinite(uid) && uid >= 0) ? uid : -1);
  const effVid = (v && Number.isFinite(v._ledgerVid) && v._ledgerVid >= 0) ? v._ledgerVid : ((Number.isFinite(vid) && vid >= 0) ? vid : -1);
  const vLed = ctx?.vehicleLedger || null;
  const causal = (effVid >= 0 && typeof vLed?.getVehicleCausalState === 'function')
    ? (vLed.getVehicleCausalState(effVid, {}) || null)
    : null;
  const rawType = v?.sub || v?.type || causal?.sub || causal?.type || causal?.kind || 'car';
  const typeLabel = _VEH_TYPE_LABELS[rawType] || _humanizeToken(rawType);
  const subParts = [typeLabel];
  if (effVid >= 0) subParts.push(`Ledger #${effVid}`);
  if (v?._wreck || causal?.wrecked || causal?.state === 8) subParts.push('Wrecked');
  else if (!v) subParts.push(causal ? (causal.state === 0 ? 'Parked' : 'Offscreen') : 'Despawned');

  const speedMs = v ? (Number.isFinite(v.v) ? v.v : 0) : (Number.isFinite(causal?.speed) ? causal.speed : NaN);
  const ledgerPax = causal ? ((Number.isFinite(causal.pax0) && causal.pax0 >= 0 ? 1 : 0) + (Number.isFinite(causal.pax1) && causal.pax1 >= 0 ? 1 : 0)) : 0;
  const pax = v
    ? (v.passengers && typeof v.passengers.size === 'number' ? v.passengers.size : (v.carryingPax ? 1 : 0))
    : (Number.isFinite(causal?.passengers) ? causal.passengers : ledgerPax);

  const ownerCid = [
    causal?.ownerCitizenId,
    v?.ownerCitizenId,
    v?._driverCid,
    v?._privateDriver?.citizenId,
    effVid >= 0 ? vLed?.ownerCitizenId?.[effVid] : -1,
  ].find(x => Number.isFinite(x) && x >= 0);
  let ownerText = '';
  if (ownerCid != null) ownerText = `Citizen #${ownerCid}`;
  else if (rawType === 'bus' || rawType === 'transjakarta' || rawType === 'mikro') ownerText = 'Public transit';
  else if (rawType === 'motoOjol' || rawType === 'ojol' || rawType === 'taxi' || rawType === 'bajaj') ownerText = 'Fleet / ride-hail';
  else if (rawType === 'ambulance' || rawType === 'patwal') ownerText = 'Emergency service';
  else ownerText = 'Ambient';

  const actRaw = v?._tripActivity || causal?.activity || causal?.purpose || causal?.goal
    || (v?.hailReq ? `Ride-hail (${v.hailReq.state || 'active'})` : '')
    || ((v?.dwell || 0) > 0 ? 'Bus stop dwell' : '')
    || (v?.portal ? 'Parking maneuver' : '')
    || (v?._emergency ? `Emergency (${v._emergency.phase || 'active'})` : '');
  const actText = actRaw ? (_formatGoal(actRaw) || (/^[a-z0-9_]+$/i.test(actRaw) ? _humanizeToken(actRaw) : _cleanVisible(actRaw))) : '';

  const destAffId = v?.dest?.affId ?? v?._privateDriver?.dest?.id ?? causal?.destAffId ?? -1;
  let destText = _affLabel(ctx, destAffId)
    || (v?.dest?.name ? _cleanVisible(v.dest.name) : '')
    || (typeof causal?.destName === 'string' && causal.destName ? _cleanVisible(causal.destName) : '')
    || (typeof causal?.dest === 'string' && causal.dest ? _cleanVisible(causal.dest) : '');
  const dObj = v?.dest || v?._privateDriver?.dest || (Number.isFinite(causal?.destX) && Number.isFinite(causal?.destZ) ? { x: causal.destX, z: causal.destZ } : null);
  if (!destText && dObj && Number.isFinite(dObj.x) && Number.isFinite(dObj.z)) {
    const vx = v?.hasRp && Number.isFinite(v.rpx) ? v.rpx : (v?.e?.midX ?? NaN);
    const vz = v?.hasRp && Number.isFinite(v.rpz) ? v.rpz : (v?.e?.midZ ?? NaN);
    destText = Number.isFinite(vx) && Number.isFinite(vz)
      ? `${Math.round(Math.hypot(dObj.x - vx, dObj.z - vz))} m away`
      : `${Math.round(dObj.x)}, ${Math.round(dObj.z)} m`;
  }

  const simT = ctx?.state?.simT;
  const waitSec = v && Number.isFinite(simT) && v.waitingSince > 0 && simT >= v.waitingSince
    ? (simT - v.waitingSince)
    : (Number.isFinite(v?._stopHoldSec) && v._stopHoldSec > 0 ? v._stopHoldSec : 0);

  const isStopped = (v && (speedMs < 0.25 || Boolean(v.stopReason) || Boolean(v._wreck) || (v.dwell || 0) > 0))
    || (!v && Boolean(causal?.stopReason));
  let stopInfo = null;
  let unknownAlert = null;
  if (isStopped) {
    const reasonCode = v ? (v.stopReason ?? 0) : (causal?.stopReason ?? 0);
    const ev = v ? v.stopEvidence : causal?.stopEvidence;
    const fmtStop = formatStopEvidence(reasonCode, ev, v);
    const stalledNoCode = fmtStop.norm === '' && !fmtStop.isUnknown && waitSec > 0.5 && !(v?.dwell > 0) && !v?._wreck;
    if (fmtStop.isUnknown || stalledNoCode) {
      const locText = v?.e && Number.isFinite(v.e.i)
        ? `Edge #${v.e.i} · s ${(v.s || 0).toFixed(0)} m`
        : '';
      unknownAlert = {
        label: 'UNKNOWN (BUG)',
        detail: fmtStop.detail || 'Unattributed stop (no causal blocker)',
        waitSec,
        locText,
      };
    } else {
      stopInfo = { label: fmtStop.label, detail: fmtStop.detail, waitSec };
    }
  }

  const rows = [];
  if (Number.isFinite(speedMs)) rows.push(['Speed', `${(speedMs * 3.6).toFixed(1)} km/h`, true]);
  rows.push(['Passengers', String(pax), true]);
  rows.push(['Owner', ownerText]);
  if (actText) rows.push(['Activity', actText]);
  if (destText) rows.push(['Destination', destText, false, true]);
  const roadName = v?.e?.r?.n || v?.e?.r?.name;
  if (roadName || (v?.e && Number.isFinite(v.e.i))) {
    const laneTxt = Number.isFinite(v.lane) ? ` · lane ${v.lane + 1}` : '';
    rows.push(['Road', (roadName ? _cleanVisible(roadName) : `Edge #${v.e.i}`) + laneTxt, false, true]);
  } else if (Number.isFinite(causal?.bayIdx) && causal.bayIdx >= 0) {
    rows.push(['Parking', `Bay #${causal.bayIdx}`, true]);
  }
  if (!isStopped && v) {
    rows.push(['Status', 'Moving']);
  } else if (stopInfo) {
    rows.push(['Stop reason', stopInfo.label]);
    if (stopInfo.waitSec >= 0.2) rows.push(['Stopped for', `${stopInfo.waitSec.toFixed(1)} s`, true]);
    if (stopInfo.detail) rows.push(['Evidence', stopInfo.detail, false, true]);
  }

  return {
    title: effUid >= 0 ? `Vehicle #${effUid}` : `Vehicle #${Math.max(0, effVid)}`,
    subtitle: subParts.join(' · '),
    alert: Boolean(unknownAlert),
    rows,
    unknownAlert,
  };
}

export function initCameraPickingHud(ctx) {
  const {
    $, AREA_LBL, CFG, CITY_SCHED, ENV, FT, GREEN, MODS, PEDS, PICK, RAILPL, REDUCED, REV_Z, ROADCLS, ROADS, SD, SW, SX0, SX1, SZ0, SZ1, TREES, U, WATERP, animeWorld, aoCam, areaR, canvas, ensureWorldB, getWibHour, gtao, gtaoMatO, gtaoMatP, orient, ortho, pathOf, persp, pts2, renderPass, scene, setWxMode, toLL, toXZ
  } = ctx;
const st0 = toXZ(...CFG.start);
let initX = st0[0], initZ = st0[1], initZoom = CFG.zoom.start, initYaw = Math.PI / 4, initProj = 0;
{
  const sp = new URLSearchParams(location.search);
  const camQ = sp.get('cam'), llQ = sp.get('ll');
  if (camQ) {
    const parts = camQ.split(',').map(Number);
    if (Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      initX = Math.max(SX0, Math.min(SX1, parts[0]));
      initZ = Math.max(SZ0, Math.min(SZ1, parts[1]));
      if (Number.isFinite(parts[2]) && parts[2] > 0) initZoom = Math.max(CFG.zoom.min, Math.min(CFG.zoom.max, parts[2]));
      if (Number.isFinite(parts[3])) initYaw = parts[3];
      if (parts[4] === 1) initProj = 1;
    }
  } else if (llQ) {
    const parts = llQ.split(',').map(Number);
    if (Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      const xz = toXZ(parts[0], parts[1]);
      initX = Math.max(SX0, Math.min(SX1, xz[0]));
      initZ = Math.max(SZ0, Math.min(SZ1, xz[1]));
      if (Number.isFinite(parts[2]) && parts[2] > 0) initZoom = Math.max(CFG.zoom.min, Math.min(CFG.zoom.max, parts[2]));
      if (Number.isFinite(parts[3])) initYaw = parts[3];
      if (parts[4] === 1) initProj = 1;
    }
  }
}
const CAM = { cur: { x: initX, z: initZ, zoom: initZoom, yaw: initYaw, proj: initProj }, goal: { x: initX, z: initZ, zoom: initZoom, yaw: initYaw, proj: initProj }, vel: { x: 0, z: 0, lz: 0, yaw: 0, proj: 0 }, projLin: initProj };
const SLAB_DIAG = Math.hypot(SW, SD);
const D = Math.max(6000, Math.ceil(SLAB_DIAG * 0.85)), PITCH = CFG.pitch, viewH = z => CFG.frustumH / z;
const _tgtV = new THREE.Vector3(), _offV = new THREE.Vector3();
const offDir = yaw => _offV.set(Math.cos(PITCH) * Math.sin(yaw), Math.sin(PITCH), Math.cos(PITCH) * Math.cos(yaw));
ctx.state.AO_ON = true;
/* uji geometri QA: Clay Render (G / ?gray) & GPU CAD Wireframe (W / ?wire). Pakai scene.overrideMaterial (100% aman untuk CPU-dropped GPU geometry & otomatis mencakup cell PlaceStreamer baru!). */
const GRAY = { on: false, m: new THREE.MeshStandardMaterial({ color: 0xbcbab4, roughness: 0.86, metalness: 0 }) };
const WIRE = { on: false };
let _qaSkySaved = null;
let _clayWireMat = null;
let _qaToastEl = null, _qaToastTmr = 0;
function _syncQaHud(flashNormal = false) {
  if (typeof document === 'undefined' || !document.body) return;
  if (!_qaToastEl) {
    const el = document.createElement('div');
    el.id = 'qaModeToast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:6;pointer-events:none;display:none;padding:5px 11px;border-radius:7px;background:rgba(14,16,13,.78);border:1px solid rgba(255,255,255,.16);color:#f6f7f2;font:500 11px/1.2 var(--mono,monospace);letter-spacing:.05em;text-transform:uppercase;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 2px 10px rgba(0,0,0,.38);';
    document.body.appendChild(el);
    _qaToastEl = el;
  }
  if (_qaToastTmr) { clearTimeout(_qaToastTmr); _qaToastTmr = 0; }
  if (GRAY.on || WIRE.on) {
    const label = GRAY.on && WIRE.on ? 'QA · CLAY + WIREFRAME (G / W)' : GRAY.on ? 'QA · CLAY (G)' : 'QA · WIREFRAME (W)';
    _qaToastEl.textContent = label;
    _qaToastEl.style.borderColor = 'rgba(201,242,59,.45)';
    _qaToastEl.style.color = '#c9f23b';
    _qaToastEl.style.display = 'block';
  } else if (flashNormal) {
    _qaToastEl.textContent = 'QA · NORMAL';
    _qaToastEl.style.borderColor = 'rgba(255,255,255,.16)';
    _qaToastEl.style.color = '#f6f7f2';
    _qaToastEl.style.display = 'block';
    _qaToastTmr = setTimeout(() => { if (_qaToastEl && !GRAY.on && !WIRE.on) _qaToastEl.style.display = 'none'; _qaToastTmr = 0; }, 1100);
  } else {
    _qaToastEl.style.display = 'none';
  }
}
function _buildCadWireMat(clayStyle = false) {
  return new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vWPos;
      varying vec3 vVPos;
      void main() {
        vec4 wp = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        wp = modelMatrix * wp;
        vWPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vVPos = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: clayStyle ? `
      varying vec3 vWPos;
      varying vec3 vVPos;
      void main() {
        vec3 nFace = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
        float nCrease = length(fwidth(nFace));
        float zJump = fwidth(length(vVPos)) / max(1.0, length(vVPos) * 0.008);
        float edge = clamp(smoothstep(0.05, 0.22, nCrease) * 1.15 + smoothstep(0.30, 0.90, zJump) * 0.85, 0.0, 1.0);
        float lit = 0.44 + 0.48 * max(dot(nFace, normalize(vec3(0.55, 0.78, 0.30))), 0.0);
        vec3 clay = vec3(0.74, 0.73, 0.70) * lit;
        vec3 ink = vec3(0.04, 0.06, 0.09);
        gl_FragColor = vec4(mix(clay, ink, edge), 1.0);
      }
    ` : `
      varying vec3 vWPos;
      varying vec3 vVPos;
      void main() {
        vec3 nFace = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
        float nCrease = length(fwidth(nFace));
        float zJump = fwidth(length(vVPos)) / max(1.0, length(vVPos) * 0.008);
        vec3 gCoord = abs(fract(vWPos * 0.25 - 0.5) - 0.5) / max(fwidth(vWPos * 0.25), vec3(0.0005));
        float gridL = 1.0 - min(min(gCoord.x, gCoord.z), gCoord.y);
        float microGrid = smoothstep(0.0, 0.45, gridL) * 0.22;
        float edge = clamp(smoothstep(0.05, 0.24, nCrease) * 1.15 + smoothstep(0.32, 0.95, zJump) * 0.85 + microGrid, 0.0, 1.0);
        float lit = 0.52 + 0.34 * max(dot(nFace, normalize(vec3(0.55, 0.78, 0.30))), 0.0);
        vec3 paper = vec3(0.64, 0.68, 0.72) * lit;
        vec3 ink = vec3(0.02, 0.05, 0.11);
        gl_FragColor = vec4(mix(paper, ink, edge), 1.0);
      }
    `,
  });
}
function _applyQaOverride() {
  const active = GRAY.on || WIRE.on;
  if (active && !_qaSkySaved) {
    const hideList = new Set([ctx.skyDome, ctx.cloudMesh, ctx.cloudVeilMesh].filter(Boolean));
    // Also hide additive / non-depthWrite helper cones (streetlight glow cones, beacons, particles)
    // so Clay & GPU CAD Wireframe stay 100% pure architectural form with zero giant solid cones!
    scene.traverse(o => {
      if (!o.isMesh || !o.visible || !o.material) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!m) return;
      if (m.blending === THREE.AdditiveBlending || (m.transparent && m.depthWrite === false && !m.alphaTest)) {
        hideList.add(o);
      }
    });
    _qaSkySaved = [...hideList].map(o => [o, o.visible]);
    for (const [o] of _qaSkySaved) o.visible = false;
  } else if (!active && _qaSkySaved) {
    for (const [o, vis] of _qaSkySaved) o.visible = vis;
    _qaSkySaved = null;
  }
  if (GRAY.on && WIRE.on) {
    if (!_clayWireMat) _clayWireMat = _buildCadWireMat(true);
    scene.overrideMaterial = _clayWireMat;
  } else if (WIRE.on) {
    if (!_wireMat) _wireMat = _buildCadWireMat(false);
    scene.overrideMaterial = _wireMat;
  } else if (GRAY.on) {
    scene.overrideMaterial = GRAY.m;
  } else {
    scene.overrideMaterial = null;
  }
}
function toggleGray(v = !GRAY.on) {
  GRAY.on = !!v;
  _applyQaOverride();
  _syncQaHud(true);
  return GRAY.on;
}
function toggleWireframe(v = !WIRE.on) {
  WIRE.on = !!v;
  _applyQaOverride();
  _syncQaHud(true);
  return WIRE.on;
}
window.__toggleWireframe = toggleWireframe;
window.__toggleClay = toggleGray;
function applyCamera() {
  const c = CAM.cur, vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight), asp = vpW / vpH, H = CFG.frustumH, tgt = _tgtV.set(c.x, 0, c.z), off = offDir(c.yaw);
  /* DYNAMIC SLAB-BOUNDED ORTHO DEPTH TIGHTENING + REVERSE-Z:
     Proyeksikan 8 sudut slab (+ envelope Orrery & bayangan kolong saat overview zoom < 1.0) -> ~2.5x presisi Z ekstra tanpa memotong Matahari/Bulan! */
  const camX = tgt.x + off.x * D, camY = tgt.y + off.y * D, camZ = tgt.z + off.z * D;
  /* Smoothly blend overview depth envelope across zoom 0.72..1.28 (zero 1-frame ortho.near/far cliff at zoom=1.0!) */
  const ovK = 1 - THREE.MathUtils.smoothstep(c.zoom, 0.72, 1.28);
  const padXY = SW * 0.26 * ovK;
  const minY = THREE.MathUtils.lerp(-90, -120, ovK), maxY = THREE.MathUtils.lerp(520, 820, ovK);
  let slabMinD = 1e9, slabMaxD = -1e9;
  for (let ix = 0; ix < 2; ix++) {
    const px = ix ? (SX1 + padXY) : (SX0 - padXY);
    for (let iz = 0; iz < 2; iz++) {
      const pz = iz ? (SZ1 + padXY) : (SZ0 - padXY);
      for (let iy = 0; iy < 2; iy++) {
        const py = iy ? maxY : minY;
        const dAlong = (camX - px) * off.x + (camY - py) * off.y + (camZ - pz) * off.z;
        if (dAlong < slabMinD) slabMinD = dAlong;
        if (dAlong > slabMaxD) slabMaxD = dAlong;
      }
    }
  }
  const oHalfMax = Math.max(3400, Math.ceil(SLAB_DIAG * 0.56));
  const oHalf = THREE.MathUtils.clamp(viewH(c.zoom) * 1.18 + 460, 820, oHalfMax);
  ortho.near = Math.max(150, Math.max(D - oHalf, slabMinD - 180));
  ortho.far = Math.min(D + oHalf, slabMaxD + 260);
  if (ortho.far < ortho.near + 900) { ortho.near = Math.max(150, D - 1100); ortho.far = D + 1100; }
  ortho.left = -H * asp / 2; ortho.right = H * asp / 2; ortho.top = H / 2; ortho.bottom = -H / 2; ortho.zoom = c.zoom;
  ortho.position.set(camX, camY, camZ); ortho.lookAt(tgt);
  ortho._reversedDepth = REV_Z;
  ortho.updateProjectionMatrix();
  ortho.updateMatrixWorld(true);
  aoCam.copy(ortho); aoCam._reversedDepth = REV_Z; aoCam.layers.set(0);
  if (c.proj > 1e-4) {
    /* interpolasi tan(fov/2) linear dari 0,5° (hampir identik ortografik, distorsi < 0,4%) ke 36°: transisi dolly-zoom mulus tanpa lompatan skala */
    const tanH = cameraTanHalfFov(c.proj);
    const fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanH));
    const dist = (viewH(c.zoom) / 2) / tanH;
    persp.fov = fov; persp.aspect = asp;
    /* Keep entire diorama slab inside [near, far] during dolly-zoom under WebGL2 Reverse-Z */
    const pNearPad = Math.max(5800, Math.ceil(SLAB_DIAG * 0.62));
    const pFarPad = Math.max(5200, Math.ceil(SLAB_DIAG * 0.72));
    persp.near = Math.max(4.0, dist - pNearPad);
    persp.far = Math.max(persp.near + 2800, dist + pFarPad);
    persp.position.copy(tgt).addScaledVector(off, dist); persp.lookAt(tgt);
    persp._reversedDepth = REV_Z;
    persp.updateProjectionMatrix();
    persp.updateMatrixWorld(true);
    ctx.state.cam = persp;
  } else ctx.state.cam = ortho;
  renderPass.camera = ctx.state.cam;
  if (gtao) {
    gtao.camera = ctx.state.cam;
    gtao.gtaoMaterial = ctx.state.cam.isPerspectiveCamera ? gtaoMatP : gtaoMatO;
    /* blendIntensity, enabled & radius/thickness dikendalikan satu sumber di stepFX()/frame-loop -> nol konflik! */
  }
  U.uCamBack.value.copy(off);
}
const clampT = () => { const g = CAM.goal; g.x = Math.max(SX0, Math.min(SX1, g.x)); g.z = Math.max(SZ0, Math.min(SZ1, g.z)); g.zoom = Math.max(CFG.zoom.min, Math.min(CFG.zoom.max, g.zoom)); };
function panBy(dx, dy) { const g = CAM.goal, vpH = Math.max(1, innerHeight), wpp = viewH(CAM.cur.zoom) / vpH, y = CAM.cur.yaw, sp = Math.sin(PITCH); g.x += -Math.cos(y) * dx * wpp - Math.sin(y) * dy * wpp / sp; g.z += Math.sin(y) * dx * wpp - Math.cos(y) * dy * wpp / sp; clampT(); }
function zoomAt(k, sx, sy, allowTrack = true) {
  const kk = zoomCameraAbout(CAM, CFG, ctx, k, sx, sy, Math.max(1, innerWidth), Math.max(1, innerHeight), allowTrack);
  if (Math.abs(kk - 1) > 1e-4) ctx.audio?.notifyZoom?.(Math.log2(kk) * 2.8);
}
const MOUSE = { x: -1, y: -1, dirty: false, in: false, gx: 0, gz: 0, push: 0 };
const ptrs = new Map(); ctx.state.dragMoved = 0; let pinch0 = 0, pinchAng0 = 0, lastPinchMid = null, wasMultiTouch = false, pinchLiftUntil = 0, tapOwner;
const clearFocusLock = () => { focus.lockF = -1; focus.lockWorld = null; focus.lockY = null; focus.lockTimer = 0; };
canvas.addEventListener('pointerdown', e => {
  MOUSE.x = e.clientX; MOUSE.y = e.clientY; MOUSE.in = !ctx.disasterTap; MOUSE.dirty = true; MOUSE.type = e.pointerType;
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 1) {
    ctx.state.dragMoved = 0;
    wasMultiTouch = false;
    tapOwner = ctx.disasterTap;
    if (!tapOwner) ctx.onCloudPointerDown?.(e.clientX, e.clientY);
  } else if (ptrs.size === 2) {
    wasMultiTouch = true;
    ctx.state.dragMoved = 99;
    const [a, b] = [...ptrs.values()];
    pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
    pinchAng0 = Math.atan2(b[1] - a[1], b[0] - a[0]);
    lastPinchMid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  }
});
canvas.addEventListener('pointermove', e => {
  MOUSE.x = e.clientX; MOUSE.y = e.clientY; MOUSE.dirty = true; MOUSE.in = !ctx.disasterTap; MOUSE.type = e.pointerType;
  /* Jika user sengaja menggeser kursor cukup jauh setelah klik fokus tilt-shift, lepas kunci klik supaya live hover kembali mengalir mulus */
  if (ptrs.size === 0 && (focus.lockF >= 0 || focus.lockWorld || focus.lockY !== null) && ctx.state.pinnedF < 0 && !_pinnedEntity) {
    if (Math.hypot(e.clientX - focus.lockMouseX, e.clientY - focus.lockMouseY) > 26) clearFocusLock();
  }
  if (!ptrs.has(e.pointerId)) return; const p = ptrs.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1]; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 1) {
    if (performance.now() < pinchLiftUntil) return;
    const slop = e.pointerType === 'touch' ? 12 : 4;
    ctx.state.dragMoved += Math.abs(dx) + Math.abs(dy);
    if (ctx.state.dragMoved > slop) { if (ctx.state.pinnedF < 0) clearFocusLock(); canvas.classList.add('drag'); panBy(dx, dy); }
  } else if (ptrs.size === 2) {
    if (ctx.state.pinnedF < 0) clearFocusLock();
    const [a, b] = [...ptrs.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const hasPanOrRot = Boolean(lastPinchMid && (Math.hypot(mid[0] - lastPinchMid[0], mid[1] - lastPinchMid[1]) > 0.25 || Math.abs(ang - pinchAng0) > 0.004));
    if (pinch0 >= 20 && d >= 16) zoomAt(Math.max(0.75, Math.min(1.35, d / pinch0)), mid[0], mid[1], !hasPanOrRot);
    if (lastPinchMid) {
      panBy(mid[0] - lastPinchMid[0], mid[1] - lastPinchMid[1]);
      let dAng = ang - pinchAng0;
      if (dAng > Math.PI) dAng -= Math.PI * 2;
      if (dAng < -Math.PI) dAng += Math.PI * 2;
      if (Math.abs(dAng) > 0.004 && Math.abs(dAng) < 0.55) CAM.goal.yaw -= dAng;
    }
    pinch0 = d; pinchAng0 = ang; lastPinchMid = mid; ctx.state.dragMoved = 99;
  }
});
const endPtr = e => {
  const was2 = ptrs.size >= 2;
  ptrs.delete(e.pointerId);
  canvas.classList.remove('drag');
  if (ptrs.size < 2) {
    pinch0 = 0; pinchAng0 = 0; lastPinchMid = null;
    if (was2 && ptrs.size === 1) pinchLiftUntil = performance.now() + 140;
  }
  const tapSlop = e.pointerType === 'touch' ? 12 : 4;
  if (e.type === 'pointerup' && !wasMultiTouch && ctx.state.dragMoved <= tapSlop && ptrs.size === 0 && tapOwner === ctx.disasterTap) {
    if (!tapOwner) onClick(e.clientX, e.clientY);
    else if (e.button === 0) tapOwner(e.clientX, e.clientY);
  }
  if (ptrs.size === 0) { wasMultiTouch = false; tapOwner = undefined; }
};
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('pointerleave', () => { MOUSE.in = false; MOUSE.dirty = true; });
canvas.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), e.clientX, e.clientY); }, { passive: false });
const rotate = d => { CAM.goal.yaw += d * Math.PI / 2; };
const _isTxtIn = t => !!(t && ((t.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes(t.type)) || t.tagName === 'TEXTAREA' || t.isContentEditable));
addEventListener('keydown', e => { if (_isTxtIn(e.target)) return; const k = e.key.toLowerCase(), onRange = e.target && e.target.tagName === 'INPUT' && e.target.type === 'range';
  if (k === 'q') rotate(-1); else if (k === 'e') rotate(1); else if (k === '+' || k === '=') zoomAt(1.3, Math.max(1, innerWidth) / 2, Math.max(1, innerHeight) / 2); else if (k === '-') zoomAt(1 / 1.3, Math.max(1, innerWidth) / 2, Math.max(1, innerHeight) / 2);
  else if (!onRange && k === 'arrowleft') panBy(60, 0); else if (!onRange && k === 'arrowright') panBy(-60, 0); else if (!onRange && k === 'arrowup') panBy(0, 60); else if (!onRange && k === 'arrowdown') panBy(0, -60);
  else if (k === 'p') setProj(CAM.goal.proj ? 0 : 1); else if (!e.ctrlKey && !e.metaKey && !e.altKey && k === 'w') { if (e.shiftKey) toggleWind(); else toggleWireframe(); } else if (k === 'a') ctx.state.AO_ON = !ctx.state.AO_ON; else if (!e.ctrlKey && !e.metaKey && !e.altKey && k === 'g') toggleGray(); else if (k === 'escape') unpin(); });

/* ================================================================
   HOVER (semua fitur OSM), FOKUS TILT-SHIFT, TOOLTIP KACA, LABEL
   ================================================================ */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _projV = new THREE.Vector3(), _hudG = new THREE.Vector3();
ctx.state.hoverF = -1; ctx.state.rawHoverF = -1; ctx.state.pinnedF = -1;
const focus = { cur: 0.5, goal: 0.5, cx: 0.5, gx: 0.5, worldCur: new THREE.Vector3(), worldGoal: new THREE.Vector3(), worldReady: false, lockF: -1, lockWorld: null, lockY: null, lockMouseX: 0, lockMouseY: 0, lockTimer: 0, clickPulse: 0 };
function groundAt(sx, sy, out = new THREE.Vector3()) {
  const vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight);
  ndc.set(sx / vpW * 2 - 1, -(sy / vpH) * 2 + 1);
  ray.setFromCamera(ndc, ctx.state.cam);
  if (ctx.terrain && (ctx.terrain.mode === 'dem' || ctx.disaster?.ledger.craters.length)) {
    const o = ray.ray.origin, d = ray.ray.direction;
    return ctx.terrain.raycastHeight(o.x, o.y, o.z, d.x, d.y, d.z, out);
  }
  return ray.ray.intersectPlane(groundPlane, out) ? out : null;
}
/* Indeks spasial AABB ringan atas PICK (di-cache saat pick pertama & otomatis dibangun ulang jika PICK berubah):
   raycast HANYA 2–8 mesh yang kotak batas 3D-nya berpotongan sinar, bukan 1.436 mesh (2,14 jt segitiga)! */
let _pickIndex = null, _pickLen = -1;
const _pickBoxHit = new THREE.Vector3(), _pickCands = [], _pickHits = [];
const _cmpPickCand = (a, b) => a.d - b.d;
const _cmpPickHit = (a, b) => a.distance - b.distance;
function rebuildPickIndex() {
  _pickLen = PICK.length;
  const list = [];
  for (let i = 0; i < PICK.length; i++) {
    const m = PICK[i];
    if (!m || !m.geometry || !m.geometry.attributes?.aMeta) continue;
    const g = m.geometry;
    if (!g.boundingBox) {
      if (!g.attributes.position?.array) continue;
      g.computeBoundingBox();
    }
    if (!g.boundingBox || g.boundingBox.isEmpty()) continue;
    m.updateMatrixWorld();
    const box = g.boundingBox.clone().applyMatrix4(m.matrixWorld);
    if (!Number.isFinite(box.min.x) || !Number.isFinite(box.max.x) || !Number.isFinite(box.min.z) || !Number.isFinite(box.max.z)) continue;
    list.push({ m, box, d: 0 });
  }
  _pickIndex = list;
}
const _analyticalPicker = createAnalyticalPicker({ FT, pts2, inRing: ctx.inRing });
ctx.analyticalPicker = _analyticalPicker;
function pickAll(sx, sy) {
  const vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight);
  ndc.set(sx / vpW * 2 - 1, -(sy / vpH) * 2 + 1);
  ray.setFromCamera(ndc, ctx.state.cam);
  // 1) Primary analytical 2D-grid + 3D-prism feature picker (zero CPU vertex buffers needed, <0.05ms!)
  const aHits = _analyticalPicker.pickRay(ray.ray.origin, ray.ray.direction, 6);
  if (aHits.length) return aHits;
  // 2) Legacy fallback ONLY for any dynamic/bespoke PICK mesh that still retains CPU position + aMeta arrays
  if (!_pickIndex || _pickLen !== PICK.length) rebuildPickIndex();
  if (!_pickIndex.length) return [];
  _pickCands.length = 0;
  _pickHits.length = 0;
  const r = ray.ray, ro = r.origin;
  for (let i = 0; i < _pickIndex.length; i++) {
    const entry = _pickIndex[i];
    if (r.intersectBox(entry.box, _pickBoxHit)) {
      entry.d = ro.distanceToSquared(_pickBoxHit);
      _pickCands.push(entry);
    }
  }
  if (!_pickCands.length) return [];
  if (_pickCands.length > 1) _pickCands.sort(_cmpPickCand);
  for (let i = 0; i < _pickCands.length; i++) {
    const m = _pickCands[i].m;
    intersectPickMesh(ray, m, _pickHits);
  }
  if (_pickHits.length > 1) _pickHits.sort(_cmpPickHit);
  const out = [];
  for (let i = 0; i < _pickHits.length; i++) {
    const hit = _pickHits[i], a = hit.object.geometry.attributes.aMeta;
    if (!a || !a.array || !hit.face) continue;
    const id = Math.round(a.getX(hit.face.a));
    if (id >= 0 && !out.some(o => o.id === id)) out.push({ id, d: hit.distance });
    if (out.length > 5) break;
  }
  _pickCands.length = 0;
  _pickHits.length = 0;
  return out;
}
const pickAt = (sx, sy) => (pickAll(sx, sy)[0] || { id: -1 }).id;
// hover stabil: permukaan yang bertumpuk (taman di atas rumput, ribbon di simpang) tidak boleh saling rebut tiap piksel
const PRI = { b: 3, m: 3, hi: 2, l: 2, w: 1, r: 1, a: 0 };
let candF = -2; ctx.state.candN = 0;
let _hoverEntity = null, _pinnedEntity = null, _activeEntity = null, _activeEntityAlert = false, _tipRefreshT = 0;
const _entProj = [0, 0, 0], _entPos = { ok: false, x: 0, y: 0, z: 0, r: 0.7, headH: 2.0 }, _entFocusV = new THREE.Vector3();
const _entHit = { kind: '', id: -1, pedId: -1, uid: -1, vid: -1, ref: null, x: 0, y: 0, z: 0, distPx: 0, rayT: 0, ndcZ: 0 };
function _projectInto(x, y, z, out) {
  const vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight);
  _projV.set(x, y, z).project(ctx.state.cam);
  out[0] = (_projV.x + 1) * 0.5 * vpW;
  out[1] = (1 - _projV.y) * 0.5 * vpH;
  out[2] = _projV.z;
  return _projV.z < 1 && (REV_Z ? _projV.z > 0 : _projV.z > -1);
}
function _vehFootprintHalf(v) {
  const t = v?.sub || v?.type || '';
  if (t === 'bus' || t === 'transjakarta' || t === 'container' || t === 'semiCab' || t === 'truck') return 5.5;
  if (t === 'box' || t === 'vanCommuter') return 3.2;
  if (t === 'moto' || t === 'motoOjol' || t === 'ojol' || t === 'bajaj') return 1.25;
  return 2.35;
}
function _resolvePedRef(ent) {
  if (!ent) return null;
  const cid = Number.isFinite(ent.cid) ? ent.cid : -1;
  const pedId = Number.isFinite(ent.pedId) ? ent.pedId : -1;
  const ref = ent.ref;
  if (ref && ref.active && (cid < 0 || ref.citizenId === cid) && (pedId < 0 || ref.id === pedId)) return ref;
  const getById = typeof window !== 'undefined' && typeof window.__getPedById === 'function' ? window.__getPedById : null;
  if (getById && cid >= 0) {
    const p = getById(cid);
    if (p && p.active && p.citizenId === cid) { ent.ref = p; ent.pedId = p.id ?? pedId; return p; }
  }
  const peds = ctx.PEDS;
  if (peds && peds.length) {
    if (cid >= 0) {
      for (let i = 0; i < peds.length; i++) {
        const p = peds[i];
        if (p && p.active && p.citizenId === cid) { ent.ref = p; ent.pedId = p.id ?? pedId; return p; }
      }
    } else if (pedId >= 0) {
      for (let i = 0; i < peds.length; i++) {
        const p = peds[i];
        if (p && p.active && p.id === pedId) { ent.ref = p; if (p.citizenId >= 0) ent.cid = p.citizenId; return p; }
      }
    }
  }
  if (getById && pedId >= 0) {
    const p = getById(pedId);
    if (p && p.active && (cid < 0 || p.citizenId === cid) && p.id === pedId) { ent.ref = p; return p; }
  }
  return null;
}
function _resolveVehRef(ent) {
  if (!ent) return null;
  const uid = Number.isFinite(ent.uid) ? ent.uid : -1;
  const ref = ent.ref;
  const vehs = ctx.VEH;
  if (ref && ref.uid === uid && vehs && ref._vehIdx >= 0 && vehs[ref._vehIdx] === ref) return ref;
  if (uid >= 0) {
    const byWin = typeof window !== 'undefined' && typeof window.__getVehByUid === 'function' ? window.__getVehByUid(uid) : null;
    if (byWin) { ent.ref = byWin; if (byWin._ledgerVid >= 0) ent.vid = byWin._ledgerVid; return byWin; }
    const byBridge = ctx.tripBridge?.getVehicleByUid?.(uid) || null;
    if (byBridge) { ent.ref = byBridge; if (byBridge._ledgerVid >= 0) ent.vid = byBridge._ledgerVid; return byBridge; }
    if (vehs && vehs.length) {
      for (let i = 0; i < vehs.length; i++) {
        const v = vehs[i];
        if (v && v.uid === uid) { ent.ref = v; if (v._ledgerVid >= 0) ent.vid = v._ledgerVid; return v; }
      }
    }
  }
  return null;
}
function _resolveEntityPos(ent, out) {
  out.ok = false;
  if (!ent) return false;
  if (ent.kind === 'citizen') {
    const p = _resolvePedRef(ent);
    if (p && !_HIDDEN_PED_STATES.has(p.st) && Number.isFinite(p.x) && Number.isFinite(p.z)) {
      out.ok = true; out.x = p.x; out.y = Number.isFinite(p.y) ? p.y : 0.24; out.z = p.z; out.r = 0.68; out.headH = 1.95;
      return true;
    }
    return false;
  }
  if (ent.kind === 'vehicle') {
    const v = _resolveVehRef(ent);
    if (v && v.hasRp && Number.isFinite(v.rpx) && Number.isFinite(v.rpz)) {
      const half = _vehFootprintHalf(v);
      out.ok = true; out.x = v.rpx; out.y = Number.isFinite(v._sY) ? v._sY : 0.24; out.z = v.rpz;
      out.r = Math.max(1.15, half * 0.92);
      out.headH = half >= 4.0 ? 3.4 : (half <= 1.3 ? 1.7 : 2.1);
      return true;
    }
  }
  return false;
}
function _sameEntity(a, b) {
  if (!a || !b || a.kind !== b.kind) return false;
  if (a.kind === 'citizen') return a.cid >= 0 && b.cid >= 0 ? a.cid === b.cid : a.pedId === b.pedId;
  return a.uid >= 0 && b.uid >= 0 ? a.uid === b.uid : a.vid === b.vid;
}
function _entityTargetKey(ent) {
  if (!ent) return '';
  if (ent.kind === 'citizen') return ent.cid >= 0 ? `c:${ent.cid}` : `cs:${ent.pedId}`;
  return ent.uid >= 0 ? `v:${ent.uid}` : `vl:${ent.vid}`;
}
function pickEntityAt(sx, sy, featureHits, isClick) {
  const vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight);
  const vh = viewH(CAM.cur.zoom);
  const ppm = vpH / Math.max(1, vh);
  if (ppm < (isClick ? 0.65 : 1.35)) return null;
  const maxR = vh * 1.45 + 160;
  const camX = CAM.cur.x, camZ = CAM.cur.z;
  const ro = ray.ray.origin, rd = ray.ray.direction;
  let occD = Infinity;
  if (featureHits && featureHits.length) {
    for (let i = 0; i < featureHits.length; i++) {
      const h = featureHits[i];
      const k = FT[h.id]?.kind;
      if (k === 'b' || k === 'm') { if (h.d < occD) occD = h.d; }
    }
  }
  const padClick = isClick ? 4 : 0;
  const pedR = Math.min(28, Math.max(9, ppm * 1.25 + 6 + padClick));
  let bestScore = Infinity;
  let found = false;

  const peds = ctx.PEDS;
  if (peds && peds.length) {
    for (let i = 0; i < peds.length; i++) {
      const p = peds[i];
      if (!p || !p.active || _HIDDEN_PED_STATES.has(p.st)) continue;
      if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
      if (Math.abs(p.x - camX) > maxR || Math.abs(p.z - camZ) > maxR) continue;
      const py = (Number.isFinite(p.y) ? p.y : 0.24) + 0.9;
      if (!_projectInto(p.x, py, p.z, _entProj)) continue;
      const dpx = Math.hypot(_entProj[0] - sx, _entProj[1] - sy);
      if (dpx > pedR) continue;
      const rayT = (p.x - ro.x) * rd.x + (py - ro.y) * rd.y + (p.z - ro.z) * rd.z;
      if (occD < Infinity && rayT > occD + 3.5) continue;
      const score = dpx;
      if (score < bestScore) {
        bestScore = score;
        found = true;
        _entHit.kind = 'citizen';
        _entHit.id = Number.isFinite(p.citizenId) ? p.citizenId : -1;
        _entHit.pedId = Number.isFinite(p.id) ? p.id : i;
        _entHit.uid = -1; _entHit.vid = -1; _entHit.ref = p;
        _entHit.x = p.x; _entHit.y = Number.isFinite(p.y) ? p.y : 0.24; _entHit.z = p.z;
        _entHit.distPx = dpx; _entHit.rayT = rayT; _entHit.ndcZ = _entProj[2];
      }
    }
  }

  const vehs = ctx.VEH;
  if (vehs && vehs.length) {
    for (let i = 0; i < vehs.length; i++) {
      const v = vehs[i];
      if (!v || !v.hasRp || !Number.isFinite(v.rpx) || !Number.isFinite(v.rpz)) continue;
      if (Math.abs(v.rpx - camX) > maxR || Math.abs(v.rpz - camZ) > maxR) continue;
      const half = _vehFootprintHalf(v);
      const vy = (Number.isFinite(v._sY) ? v._sY : 0.24) + (half >= 4.0 ? 1.45 : 0.8);
      if (!_projectInto(v.rpx, vy, v.rpz, _entProj)) continue;
      const vehR = Math.min(36, Math.max(11, ppm * half * 0.72 + 7 + padClick));
      const dpx = Math.hypot(_entProj[0] - sx, _entProj[1] - sy);
      if (dpx > vehR) continue;
      const rayT = (v.rpx - ro.x) * rd.x + (vy - ro.y) * rd.y + (v.rpz - ro.z) * rd.z;
      if (occD < Infinity && rayT > occD + half + 2.5) continue;
      const score = dpx + 3.5;
      if (score < bestScore) {
        bestScore = score;
        found = true;
        _entHit.kind = 'vehicle';
        _entHit.id = -1; _entHit.pedId = -1;
        _entHit.uid = Number.isFinite(v.uid) ? v.uid : -1;
        _entHit.vid = Number.isFinite(v._ledgerVid) ? v._ledgerVid : -1;
        _entHit.ref = v;
        _entHit.x = v.rpx; _entHit.y = Number.isFinite(v._sY) ? v._sY : 0.24; _entHit.z = v.rpz;
        _entHit.distPx = dpx; _entHit.rayT = rayT; _entHit.ndcZ = _entProj[2];
      }
    }
  }
  return found ? _entHit : null;
}
function resolveHover() {
  /* Hentikan raycasting CPU 30 Hz sepenuhnya saat Mode Pilih gedung nonaktif! */
  if (!HOVER_ON || ctx.disasterTap) {
    if (ctx.disasterTap) setHover(-1);
    if (_hoverEntity) { _hoverEntity = null; if (!_pinnedEntity) _hideEntityTip(); }
    if (ctx.state.rawHoverF >= 0) ctx.state.rawHoverF = -1;
    ctx.state.candN = 0;
    return false;
  }
  const hs = MOUSE.in ? pickAll(MOUSE.x, MOUSE.y) : [];
  if (MOUSE.in && !_pinnedEntity && ctx.state.pinnedF < 0) {
    const eHit = pickEntityAt(MOUSE.x, MOUSE.y, hs, false);
    if (eHit) {
      if (!_sameEntity(_hoverEntity, { kind: eHit.kind, cid: eHit.id, pedId: eHit.pedId, uid: eHit.uid, vid: eHit.vid })) {
        _hoverEntity = { kind: eHit.kind, cid: eHit.id, pedId: eHit.pedId, uid: eHit.uid, vid: eHit.vid, ref: eHit.ref };
      } else {
        _hoverEntity.ref = eHit.ref;
      }
      ctx.state.rawHoverF = -1; ctx.state.hoverF = -1; ctx.state.candN = 0;
      canvas.classList.add('pick');
      showEntityTip(_hoverEntity, false);
      return false;
    }
  }
  const hadHoverEnt = !!_hoverEntity;
  if (_hoverEntity) {
    _hoverEntity = null;
    if (!_pinnedEntity) { _activeEntity = null; _activeEntityAlert = false; ctx.state.inspectedEntity = null; }
  }
  let want = -1;
  if (hs.length) { const d0 = hs[0].d, near = hs.filter(h => h.d < d0 + 3);
    if (ctx.state.rawHoverF >= 0 && near.some(h => h.id === ctx.state.rawHoverF)) want = ctx.state.rawHoverF;
    else want = near.reduce((b, h) => (PRI[FT[h.id].kind] ?? 0) > (PRI[FT[b.id].kind] ?? 0) ? h : b, near[0]).id; }
  if (want === ctx.state.rawHoverF) {
    ctx.state.candN = 0;
    if (hadHoverEnt && want < 0 && !_pinnedEntity && ctx.state.pinnedF < 0) { canvas.classList.remove('pick'); showTip(-1); }
    return false;
  }
  if (want === candF) ctx.state.candN++; else { candF = want; ctx.state.candN = 1; }
  if (ctx.state.candN >= (want < 0 ? (hadHoverEnt ? 1 : 3) : (hadHoverEnt ? 1 : 2))) { ctx.state.rawHoverF = want; setHover(want); ctx.state.candN = 0; return false; }
  return true; }
const project = (x, y, z) => { const vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight); const v = _projV.set(x, y, z).project(ctx.state.cam); return [(v.x + 1) / 2 * vpW, (1 - v.y) / 2 * vpH, v.z]; };
const safeGet = (k, fb = null) => { try { return localStorage.getItem(k); } catch (_) { return fb; } };
const safeSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
const IC = d => `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const TICON = { /* ikon per tipologi (dulu satu ikon gedung untuk semua) */
  masjid: IC('<path d="M3 16h12M4.5 16v-5a4.5 4.5 0 0 1 9 0v5M9 3.2v1.6M8 4h2M15.5 7v9M15.5 7l-.6-1.4h1.2z"/>'), gereja: IC('<path d="M9 1.8v3.4M7.6 3.2h2.8M5 16V8.5L9 5.5l4 3V16M3 16h12M8 16v-3a1 1 0 0 1 2 0v3"/>'),
  hotel: IC('<path d="M3 16V4h12v12M2 16h14M6 7h1M11 7h1M6 10h1M11 10h1M7.5 16v-3h3v3"/>'), mall: IC('<path d="M2.5 7h13l-1 9h-11zM6 7a3 3 0 0 1 6 0"/>'),
  kantor: IC('<path d="M5 16V2h8v14M3 16h12M7.2 5h3.6M7.2 8h3.6M7.2 11h3.6"/>'), ruko: IC('<path d="M2 16V6h14v10M1.5 16h15M2 6l1.4-3h11.2L16 6M5 16v-4h3v4M10.5 9.5h3v2.5h-3z"/>'),
  rumah: IC('<path d="M2.5 8.5 9 3l6.5 5.5M4.5 7v9h9V7M7.5 16v-4h3v4"/>'), kampung: IC('<path d="M1.5 9 5.5 5.5 9.5 9M2.5 8.3V16h6V8.3M8.5 10l4-3.5 4 3.5M9.5 9.2V16h6V9.2"/>'),
  stasiun: IC('<path d="M5 2.5h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM3 8h12M6 13.5 4 16M12 13.5l2 2.5M6 10.8h.01M12 10.8h.01"/>'),
  sipil: IC('<path d="M2 6.5 9 2.5l7 4M3 6.5h12M4 8.5v5.5M7 8.5v5.5M11 8.5v5.5M14 8.5v5.5M2.5 16h13M3 14h12"/>'), sekolah: IC('<path d="M1.5 7 9 3.5 16.5 7 9 10.5zM4.5 8.5v4c1.2 1.4 2.7 2 4.5 2s3.3-.6 4.5-2v-4"/>'),
  rs: IC('<path d="M3 16V4h12v12M2 16h14M9 6.5v4M7 8.5h4"/>') };
const typIcon = (r) => { const n = r.n || '', t = r.t || ''; if (/mosque|masjid/i.test(t + ' ' + n) || r.dome) return TICON.masjid; if (/church|cathedral|gereja|katedral/i.test(t + ' ' + n)) return TICON.gereja;
  if (/train_station|stasiun/i.test(t + ' ' + n)) return TICON.stasiun; if (/hospital|clinic|rumah sakit/i.test(t + ' ' + n)) return TICON.rs; if (/school|university|college|sekolah|universitas/i.test(t + ' ' + n)) return TICON.sekolah;
  if (r.lm || /museum|istana|government|kementerian|gedung kesenian|kantor pos/i.test(t + ' ' + n)) return TICON.sipil; if (/hotel/i.test(t + ' ' + n) || r.typ === 'hotel') return TICON.hotel;
  if (/mall|plaza|grand indonesia|sarinah|pasar|retail/i.test(t + ' ' + n) || r.typ === 'komersial') return TICON.mall; const ty = r.typ;
  return ty === 'kantor' || ty === 'apartemen' ? TICON.kantor : ty === 'ruko' ? TICON.ruko : ty === 'kampung' ? TICON.kampung : ty === 'rumah' ? TICON.rumah : ty === 'institusi' ? TICON.sipil : TICON.kantor; };
const ICON = {
  b: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 16V3h7v13M11 7h3v9M2 16h14M6.5 6h2M6.5 9h2M6.5 12h2"/></svg>',
  m: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 16h12M4 16V10a5 5 0 0 1 10 0v6M9 2v3M15 6v10"/></svg>',
  a: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="7" r="4.5"/><path d="M9 11.5V16M5 16h8"/></svg>',
  r: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 2 3 16M12 2l3 14M9 3v2M9 8v2M9 13v2"/></svg>',
  l: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 2v14M12 2v14M4 5h10M4 9h10M4 13h10"/></svg>',
  w: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 7c2-2 3-2 5 0s3 2 5 0 3-2 4 0M2 12c2-2 3-2 5 0s3 2 5 0 3-2 4 0"/></svg>',
  hi: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="9" r="6.5"/><circle cx="9" cy="9" r="3"/></svg>',
  t: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 2v14M3 6l6 4 6-4"/></svg>',
  citizen: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="5.5" r="2.7"/><path d="M4.2 15.5a4.8 4.8 0 0 1 9.6 0"/></svg>',
  vehicle: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 11.5v-2l1.8-3.6A1.3 1.3 0 0 1 5.5 5.2h7a1.3 1.3 0 0 1 1.2.7l1.8 3.6v2"/><path d="M2.5 11.5h13M4.5 11.5v2.2M13.5 11.5v2.2"/><circle cx="5.2" cy="9.2" r=".7" fill="currentColor" stroke="none"/><circle cx="12.8" cy="9.2" r=".7" fill="currentColor" stroke="none"/></svg>',
};
const BTYPE = { government_office: 'Kantor pemerintahan', school: 'Sekolah', commercial: 'Komersial', house: 'Rumah', roof: 'Atap / kanopi', mosque: 'Masjid', office: 'Perkantoran', bank: 'Bank', apartments: 'Apartemen', power_substation: 'Gardu listrik', hospital: 'Rumah sakit', embassy: 'Kedutaan', residential: 'Hunian', transportation: 'Transportasi', hotel: 'Hotel', church: 'Gereja', kindergarten: 'TK', retail: 'Ritel', parking: 'Gedung parkir', government: 'Pemerintahan', clinic: 'Klinik', train_station: 'Stasiun', cathedral: 'Katedral' };
const titleCase = s => String(s).replace(/(^|[\s/(·-])(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
const _svgParser = new DOMParser();
function makeSvgNode(svgStr, size) {
  const src = svgStr.includes('xmlns=') ? svgStr : svgStr.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  const doc = _svgParser.parseFromString(src, 'image/svg+xml');
  const node = document.importNode(doc.documentElement, true);
  if (size) { node.setAttribute('width', String(size)); node.setAttribute('height', String(size)); }
  return node;
}
const _tmpTipParcel = {};
const _tipDom = { targetKey: '', sig: '', icoEl: null, nm: null, cl: null, body: null, iconKey: '' };
if (typeof document !== 'undefined' && document.head && !document.getElementById('causalInspectorCss')) {
  const st = document.createElement('style');
  st.id = 'causalInspectorCss';
  st.textContent = [
    '#tip .ci-body{display:block}',
    '#tip .cell.ci-full{flex:1 0 100%}',
    '#tip dd.ci-mono{font-family:var(--mono);font-variant-numeric:tabular-nums}',
    '#tip .ci-sec{margin-top:8px;padding-top:6px;border-top:1px solid var(--line)}',
    '#tip .ci-sec-t{font:700 10px/1.15 var(--sans);letter-spacing:.05em;text-transform:uppercase;color:var(--faint);margin-bottom:5px}',
    '#tip .ci-sec dl{border-top:0;padding-top:0}',
    '#tip .ci-alert{margin-top:8px;padding:7px 9px;border-radius:var(--r-in);background:rgba(248,113,113,.13)}',
    '#tip .ci-alert-t{font:700 11px/1.2 var(--sans);color:#f87171;margin-bottom:4px;letter-spacing:.02em}',
    '#tip .ci-alert dl{border-top:0;padding-top:0;gap:4px 12px}',
    '#tip .ci-alert dt{color:rgba(246,247,242,.66)}',
    '#tip .ci-needs{display:grid;grid-template-columns:56px 1fr 32px;align-items:center;gap:4px 8px}',
    '#tip .ci-nl{font:400 11px/1.2 var(--sans);color:var(--dim)}',
    '#tip .ci-nb{height:3px;border-radius:2px;background:rgba(246,247,242,.12);overflow:hidden}',
    '#tip .ci-nf{height:100%;border-radius:2px;background:var(--lime)}',
    '#tip .ci-nv{font:400 10px/1.2 var(--mono);font-variant-numeric:tabular-nums;color:var(--ink);text-align:right}',
    '#tip .ci-occ-hd{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:5px}',
    '#tip .ci-occ-val{font:700 13.5px/1.15 var(--mono);font-variant-numeric:tabular-nums;color:var(--ink)}',
    '#tip .ci-occ-st{font:400 11px/1.2 var(--sans);color:var(--dim)}',
    '#tip .ci-occ-st.is-alert{font-weight:700;color:#f87171}',
    '#tip .ci-zones{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px}',
    '#tip .ci-z{display:flex;justify-content:space-between;gap:6px;font:400 11px/1.25 var(--sans);color:var(--dim)}',
    '#tip .ci-z b{font:700 11px/1.25 var(--mono);font-variant-numeric:tabular-nums;color:var(--ink)}',
    '#tip .ci-sub-t{font:700 10px/1.15 var(--sans);letter-spacing:.04em;text-transform:uppercase;color:var(--faint);margin:7px 0 4px}',
    '#tip .ci-roles{display:flex;flex-wrap:wrap;gap:3px 12px;font:400 11.5px/1.3 var(--sans);color:var(--dim)}',
    '#tip .ci-roles b{font:700 11.5px/1.3 var(--mono);font-variant-numeric:tabular-nums;color:var(--ink)}',
    '#tip .ci-qact{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;padding-top:7px;border-top:1px solid var(--line)}',
    '#tip .ci-qbtn{appearance:none;border:0;border-radius:var(--r-in);padding:5px 9px;background:rgba(246,247,242,.08);color:var(--ink);font:700 11px/1.2 var(--sans);cursor:pointer}',
    '#tip .ci-qbtn:hover{background:rgba(246,247,242,.15)}',
    '#tip .ci-qbtn.is-danger{background:rgba(248,113,113,.16);color:#f87171}',
    '#tip .ci-qbtn.is-danger:hover{background:rgba(248,113,113,.26)}',
  ].join('');
  document.head.appendChild(st);
}
function _buildDl(rows) {
  const dl = document.createElement('dl');
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const cell = document.createElement('div');
    cell.className = row[3] ? 'cell ci-full' : 'cell';
    const dt = document.createElement('dt'); dt.textContent = String(row[0] ?? '');
    const dd = document.createElement('dd'); dd.textContent = String(row[1] ?? '');
    if (row[2]) dd.className = 'ci-mono';
    cell.append(dt, dd);
    dl.appendChild(cell);
  }
  return dl;
}
function _mountTipShell(container, targetKey, sig, icoSvg, iconColor, title, subtitle, fillBody) {
  if (container === tip && _tipDom.targetKey === targetKey && _tipDom.sig === sig && _tipDom.body && container.contains(_tipDom.body)) {
    return false;
  }
  if (container === tip && _tipDom.targetKey === targetKey && _tipDom.body && container.contains(_tipDom.body)) {
    _tipDom.nm.textContent = title;
    _tipDom.cl.textContent = subtitle;
    _tipDom.icoEl.style.color = iconColor;
    if (_tipDom.iconKey !== icoSvg) {
      _tipDom.icoEl.textContent = '';
      _tipDom.icoEl.appendChild(makeSvgNode(icoSvg, 22));
      _tipDom.iconKey = icoSvg;
    }
    const prevScroll = container.scrollTop;
    _tipDom.body.textContent = '';
    fillBody(_tipDom.body);
    container.scrollTop = prevScroll;
    _tipDom.sig = sig;
    return true;
  }
  container.textContent = '';
  const hd = document.createElement('div'); hd.className = 'hd';
  const icoEl = document.createElement('div'); icoEl.className = 'ico';
  icoEl.style.color = iconColor;
  icoEl.appendChild(makeSvgNode(icoSvg, 22));
  const titleWrap = document.createElement('div');
  const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = title;
  const cl = document.createElement('div'); cl.className = 'cl'; cl.textContent = subtitle;
  titleWrap.append(nm, cl);
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'tip-close';
  closeBtn.setAttribute('aria-label', '상세 정보 닫기');
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', ev => { ev.stopPropagation(); unpin(); });
  hd.append(icoEl, titleWrap, closeBtn);
  const body = document.createElement('div'); body.className = 'ci-body';
  fillBody(body);
  container.append(hd, body);
  container.scrollTop = 0;
  if (container === tip) {
    _tipDom.targetKey = targetKey;
    _tipDom.sig = sig;
    _tipDom.icoEl = icoEl;
    _tipDom.nm = nm;
    _tipDom.cl = cl;
    _tipDom.body = body;
    _tipDom.iconKey = icoSvg;
  }
  return true;
}
function _appendSection(parent, heading) {
  const sec = document.createElement('div');
  sec.className = 'ci-sec';
  const t = document.createElement('div');
  t.className = 'ci-sec-t';
  t.textContent = heading;
  sec.appendChild(t);
  parent.appendChild(sec);
  return sec;
}
function renderEntityTipDOM(container, ent) {
  const targetKey = _entityTargetKey(ent);
  if (ent.kind === 'citizen') {
    const p = _resolvePedRef(ent);
    const m = buildCitizenInspectorModel(ctx, { cid: ent.cid, pedId: ent.pedId, ped: p });
    _activeEntityAlert = m.alert;
    const sig = JSON.stringify(m);
    const changed = _mountTipShell(container, targetKey, sig, ICON.citizen, m.alert ? '#f87171' : 'var(--lime)', m.title, m.subtitle, body => {
      if (m.rows.length) body.appendChild(_buildDl(m.rows));
      if (m.blocked) {
        const box = document.createElement('div'); box.className = 'ci-alert';
        const ht = document.createElement('div'); ht.className = 'ci-alert-t'; ht.textContent = '차단됨';
        const bRows = [['Obstacle', m.blocked.obstacle, false, true]];
        if (m.blocked.progress) bRows.push(['Progress', m.blocked.progress, true]);
        bRows.push(['Recovery', m.blocked.recovery, false, true]);
        box.append(ht, _buildDl(bRows));
        body.appendChild(box);
      }
      if (m.transitRows.length) {
        const sec = _appendSection(body, 'Transit');
        sec.appendChild(_buildDl(m.transitRows));
      }
      if (m.needs.length) {
        const sec = _appendSection(body, 'Needs');
        const grid = document.createElement('div'); grid.className = 'ci-needs';
        for (let i = 0; i < m.needs.length; i++) {
          const n = m.needs[i];
          const lbl = document.createElement('span'); lbl.className = 'ci-nl'; lbl.textContent = n.label;
          const bar = document.createElement('div'); bar.className = 'ci-nb';
          const fill = document.createElement('div'); fill.className = 'ci-nf'; fill.style.width = `${n.pct}%`;
          bar.appendChild(fill);
          const val = document.createElement('span'); val.className = 'ci-nv'; val.textContent = `${n.pct}%`;
          grid.append(lbl, bar, val);
        }
        sec.appendChild(grid);
      }
      if (m.tripRows.length) {
        const sec = _appendSection(body, 'Trip plan');
        sec.appendChild(_buildDl(m.tripRows));
      }
    });
    return changed;
  }
  const v = _resolveVehRef(ent);
  const m = buildVehicleInspectorModel(ctx, { uid: ent.uid, vid: ent.vid, veh: v });
  _activeEntityAlert = m.alert;
  const sig = JSON.stringify(m);
  return _mountTipShell(container, targetKey, sig, ICON.vehicle, m.alert ? '#f87171' : 'var(--lime)', m.title, m.subtitle, body => {
    if (m.rows.length) body.appendChild(_buildDl(m.rows));
    if (m.unknownAlert) {
      const box = document.createElement('div'); box.className = 'ci-alert';
      const ht = document.createElement('div'); ht.className = 'ci-alert-t'; ht.textContent = m.unknownAlert.label;
      const aRows = [['Stop reason', m.unknownAlert.detail, false, true]];
      if (m.unknownAlert.waitSec >= 0.2) aRows.push(['Stopped for', `${m.unknownAlert.waitSec.toFixed(1)} s`, true]);
      if (m.unknownAlert.locText) aRows.push(['Location', m.unknownAlert.locText, true]);
      box.append(ht, _buildDl(aRows));
      body.appendChild(box);
    }
  });
}
const _qClearBoxes = [];
function _loadQuarantineQueue() {
  try {
    const raw = globalThis?.localStorage?.getItem?.(DEV_QUARANTINE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(e => e && (typeof e === 'string' || e.id)) : [];
  } catch {
    return [];
  }
}
function _saveQuarantineQueue(entries) {
  try {
    if (entries.length) globalThis?.localStorage?.setItem?.(DEV_QUARANTINE_STORAGE_KEY, JSON.stringify(entries));
    else globalThis?.localStorage?.removeItem?.(DEV_QUARANTINE_STORAGE_KEY);
  } catch {}
  refreshDevQuarantineCache();
}
function _quarantineIdSet(entries) {
  const s = new Set();
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const id = typeof e === 'string' ? e : (e?.id != null ? String(e.id) : '');
    if (id) s.add(id);
  }
  return s;
}
function _buildMergedSuppressManifest() {
  const entries = _loadQuarantineQueue();
  const ids = new Set((REGIONAL_SUPPRESS_MANIFEST?.suppressIds || []).map(String));
  for (const id of _quarantineIdSet(entries)) ids.add(id);
  const boxes = [
    ...(Array.isArray(REGIONAL_SUPPRESS_MANIFEST?.clearBoxes) ? REGIONAL_SUPPRESS_MANIFEST.clearBoxes : []),
    ..._qClearBoxes,
  ];
  return {
    version: 1,
    suppressIds: [...ids].sort(),
    regionalPolicies: Array.isArray(REGIONAL_SUPPRESS_MANIFEST?.regionalPolicies)
      ? REGIONAL_SUPPRESS_MANIFEST.regionalPolicies
      : [],
    clearBoxes: boxes,
  };
}
function _copyManifestJson(btnEl) {
  const text = JSON.stringify(_buildMergedSuppressManifest(), null, 2) + '\n';
  if (navigator?.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      if (btnEl) {
        const prev = btnEl.textContent;
        btnEl.textContent = '복사됨';
        setTimeout(() => { if (btnEl.isConnected) btnEl.textContent = prev; }, 1200);
      }
    }).catch(() => { console.info(text); });
  } else {
    console.info(text);
  }
}

function renderTipDOM(container, fi) {
  const F = FT[fi], r = F.rec, rows = []; let ico = ICON[F.kind] || ICON.b, cls = '', name = r.n;
  if (F.kind === 'b') {
    const pr = ctx.PARCEL_STORE && r.id ? ctx.PARCEL_STORE.readInto(r.id, _tmpTipParcel) : null;
    const distKey = r.district || (pr && DISTRICT_ID_LIST[pr.districtId]) || resolveJakartaDistrict(F.c[0], F.c[1], r.zone || 'mixed');
    const distLabel = DISTRICT_DISPLAY_NAME[distKey] || 'Jakarta Perkotaan';
    cls = titleCase(BTYPE[r.t]
      || (r.t && r.t !== 'yes' ? r.t.replace(/_/g, ' ') : (pr && pr.inferredTyp > 0 ? INFERRED_TYP_LABEL[pr.inferredTyp] : null))
      || ({ kampung: 'Rumah kampung', rumah: 'Rumah hunian', ruko: 'Ruko', kantor: 'Perkantoran', apartemen: 'Apartemen', hotel: 'Hotel', komersial: 'Komersial', institusi: 'Institusi', stasiun: 'Stasiun' }[r.typ] || 'Bangunan'));
    ico = typIcon(r);
    if (!name && r.retail?.name) name = r.retail.name;
    else if (!name && pr?.placeName && !r.retail?.interior) name = pr.placeName;
    else if (!name && pr?.roadName) name = `${cls} · ${pr.roadName}`;
    rows.push(['Kawasan', distLabel]);
    if (r.id) rows.push(['OSM ID', String(r.id), true]);
    if (r.ovId || (r.id && String(r.id).startsWith('ov_'))) {
      rows.push(['Sumber', r.cf ? `Overture (${r.cf})` : 'Overture']);
    }
    if (r.retail) {
      const {directory, chains, source, street, format, interior} = r.retail;
      const other = chains.filter(chain => !directory?.some(item => item.chain === chain));
      if (other.length) rows.push([interior ? 'Kandidat tenant' : 'Identitas gerai', other.join(', ')]);
      if (source) {
        const label = { footprint: 'Nama bangunan OSM', curated: 'Kurasi', overture: 'Overture', osm: 'Titik OSM' };
        rows.push(['Sumber gerai', `${r.retail.verified ? 'Locator resmi' : label[source] || source} (${format})`]);
      } else if (directory) rows.push(['Sumber tenant', directory[0].branch ? 'Locator resmi' : 'Direktori resmi mal']);
      for (const item of directory || []) {
        const where = [item.branch, item.wing, item.floor && `Lt. ${item.floor}`, item.zone].filter(Boolean);
        rows.push([item.name, where.join(' / ')]);
        if (item.driveThru) rows.push(['Drive-thru', 'Tercantum, posisi akses belum diketahui']);
      }
      if (street?.roadId) rows.push(['Muka gerai', `${street.name || street.roadId} (${street.access === 'vehicle-capable' ? 'jalan kendaraan' : 'pejalan kaki'})`]);
    }
    if (pr?.placeName && r.n && pr.placeName !== F.placeNameAlias && pr.placeName.toLowerCase() !== String(r.n).toLowerCase()) {
      rows.push(['Tenant / Tempat', pr.placeName]);
    }
    if (pr && pr.inferredLu > 0) {
      const luSrcTag = pr.luSource === 0 ? 'OSM' : (pr.hasOvertureLu ? 'Overture' : 'terinferensi');
      rows.push(['Zona lahan', `${INFERRED_LU_LABEL[pr.inferredLu]} (${luSrcTag})`]);
    }
    if (pr?.roadName) {
      const accSuffix = pr.frontAccess === FRONT_ACCESS.PED_ONLY ? ' · gang' : pr.isJunctionCorner ? ' · hook/simpang' : '';
      rows.push(['Jalan', pr.roadName + accSuffix]);
    }
    if (pr && pr.rdtrIdx > 0) {
      rows.push(['Zonasi RDTR', `${rdtrLabel(pr.rdtrIdx)} (rencana)`]);
    }
    if (pr && pr.resTierCode > 0 && RES_TIER_LABEL[pr.resTierCode]) {
      const why = RES_REASON_LABEL[pr.resReason] || '';
      rows.push(['Strata hunian', why ? `${RES_TIER_LABEL[pr.resTierCode]} (${why})` : RES_TIER_LABEL[pr.resTierCode]]);
    }
    const tenant = r.id ? getTenantRecord(r.id, _tipTenant) : null;
    if (tenant) {
      const logo = lookupRealWorldLogoForSlot(tenant.brandId);
      rows.push(['Tenant', `${logo?.displayName || 'Toko tipologi'} · ${TENANT_PROV_LABEL[tenant.provenance]}`]);
    }
    if (pr && pr.fidelityTier >= 0) rows.push(['Tier fidelitas', FIDELITY_TIER_NAME[pr.fidelityTier]]);
    if (F.compoundLabel) {
      rows.push(['Blok', F.compoundLabel]);
    } else if (pr && pr.groupKind === GROUP_KIND.TOWNHOUSE_CLUSTER) {
      rows.push(['Blok', `Cluster Townhouse (${pr.groupSize} unit)`]);
    } else if (pr && pr.groupKind === GROUP_KIND.ESTATE_KOMPLEK) {
      rows.push(['Blok', `Komplek Perumahan (${pr.groupSize} unit)`]);
    } else if (pr && pr.groupKind === GROUP_KIND.RUKO_STRIP) {
      rows.push(['Blok', `Deret ruko (${pr.groupSize} unit)`]);
    } else if (pr && pr.groupKind === GROUP_KIND.CIVIC_COMPOUND) {
      rows.push(['Blok', `Kompleks ${CIVIC_KIND_NAME[pr.civicKind] || 'institusi'} (${pr.groupSize} gedung)`]);
    }
    const hVal = F.hTxt || ((r.hs === 0 || r._parcelHeightApplied) ? (Math.round(r.h * 10) / 10) + ' m' : '±' + Math.round(r.h) + ' m');
    const hShort = hVal + (r.lv ? ` · ${r.lv} lt` : '');
    rows.push(['Tinggi', hShort]);
    if (r.mh) rows.push(['Mulai dari', r.mh + ' m']); if (r.c) rows.push(['Warna', r.c]); if (r.m) rows.push(['Material', r.m]); }
  else if (F.kind === 'r') { cls = (ROADCLS[r.c] || [0, 0, r.c])[2]; rows.push(['Kelas OSM', titleCase(r.c.replace(/_/g, ' '))], ['Lebar', r.w + ' m'], ['Lajur', r.ln], ['Satu arah', r.o ? 'ya' : 'tidak']); if (r.y) rows.push(['Layang', '±' + r.y + ' m (bridge=yes)']); }
  else if (F.kind === 'a') { cls = AREA_LBL[r.t] || 'Area'; let A = 0; r.r.forEach((q, i) => A += (i ? -1 : 1) * Math.abs(areaR(pts2(q)))); rows.push(['Luas', (A / 1e4).toFixed(2) + ' ha']); }
  else if (F.kind === 'l') { cls = 'Rel kereta'; rows.push(['Elevasi', r.y ? 'viaduk ±9 m (bridge=yes, layer 2)' : 'di permukaan']); }
  else if (F.kind === 'w') { cls = { river: 'Sungai', canal: 'Kanal', drain: 'Saluran', fountain: 'Air mancur' }[r.t] || 'Air'; if (r.w) rows.push(['Lebar', r.w + ' m']); }
  else if (F.kind === 'hi') { cls = 'Plaza · kolam'; ico = ICON.hi; }
  else if (F.kind === 'm') { cls = { monument: 'Monumen', memorial: 'Memorial' }[r.t] || 'Monumen'; ico = ICON.t; }

  cls = titleCase(cls);
  const occModel = F.kind === 'b' ? buildBuildingOccupancyModel(ctx, r.id) : null;
  const canQuarantine = F.kind === 'b' && Boolean(r.id) && !r.mon;
  const qEntries = canQuarantine ? _loadQuarantineQueue() : null;
  const qId = canQuarantine ? String(r.id) : '';
  const isStaged = canQuarantine ? _quarantineIdSet(qEntries).has(qId) : false;
  const stagedCount = qEntries ? qEntries.length : 0;
  const showQAct = canQuarantine && (fi === ctx.state.pinnedF || isStaged);
  const titleStr = name || (cls + ' tanpa nama');
  const sig = JSON.stringify([titleStr, cls, ico, rows, occModel, showQAct, isStaged, stagedCount]);
  return _mountTipShell(container, 'f:' + fi, sig, ico, '#64c494', titleStr, cls, body => {
    body.appendChild(_buildDl(rows));
    if (occModel) {
      const sec = _appendSection(body, 'Live occupancy');
      const hdRow = document.createElement('div'); hdRow.className = 'ci-occ-hd';
      const valEl = document.createElement('div'); valEl.className = 'ci-occ-val';
      valEl.textContent = `${occModel.occ} / ${occModel.cap}`;
      const stEl = document.createElement('div');
      stEl.className = occModel.statusAlert ? 'ci-occ-st is-alert' : 'ci-occ-st';
      const pctTxt = occModel.cap > 0 ? `${Math.min(100, Math.round(occModel.occ / occModel.cap * 100))}%` : '';
      stEl.textContent = occModel.status ? (pctTxt ? `${occModel.status} · ${pctTxt}` : occModel.status) : pctTxt;
      hdRow.append(valEl, stEl);
      sec.appendChild(hdRow);
      const zGrid = document.createElement('div'); zGrid.className = 'ci-zones';
      for (let i = 0; i < occModel.zones.length; i++) {
        const [zl, zv] = occModel.zones[i];
        const zEl = document.createElement('div'); zEl.className = 'ci-z';
        const zk = document.createElement('span'); zk.textContent = zl;
        const zn = document.createElement('b'); zn.textContent = String(zv);
        zEl.append(zk, zn);
        zGrid.appendChild(zEl);
      }
      sec.appendChild(zGrid);
      if (occModel.roles.length) {
        const rt = document.createElement('div'); rt.className = 'ci-sub-t'; rt.textContent = '실내 구역 용도';
        const rWrap = document.createElement('div'); rWrap.className = 'ci-roles';
        for (let i = 0; i < occModel.roles.length; i++) {
          const item = occModel.roles[i];
          const sp = document.createElement('span');
          const rk = document.createTextNode(`${item.label}: `);
          const rv = document.createElement('b'); rv.textContent = String(item.count);
          sp.append(rk, rv);
          rWrap.appendChild(sp);
        }
        sec.append(rt, rWrap);
      }
    }
    if (showQAct) {
      const bar = document.createElement('div'); bar.className = 'ci-qact';
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = isStaged ? 'ci-qbtn' : 'ci-qbtn is-danger';
      toggleBtn.textContent = isStaged ? 'Restore' : 'Quarantine';
      toggleBtn.onclick = ev => {
        ev.stopPropagation();
        const cur = _loadQuarantineQueue().filter(e => (typeof e === 'string' ? e : String(e?.id || '')) !== qId);
        if (!isStaged) {
          cur.push({
            id: qId,
            dist: r.district || '',
            x: Math.round((F.c?.[0] || 0) * 10) / 10,
            z: Math.round((F.c?.[1] || 0) * 10) / 10,
            h: Math.round((r.h || 0) * 10) / 10,
            ov: Boolean(r.ovId || qId.startsWith('ov_')),
            cf: r.cf || '',
            t: r.t || '',
            reason: 'manual_click',
          });
        }
        _saveQuarantineQueue(cur);
        renderTipDOM(tip, fi);
        ctx.state.tipH = tip.offsetHeight || 180;
      };
      bar.appendChild(toggleBtn);
      if (stagedCount > 0) {
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'ci-qbtn';
        copyBtn.textContent = `Copy JSON (${stagedCount})`;
        copyBtn.onclick = ev => { ev.stopPropagation(); _copyManifestJson(copyBtn); };
        const reloadBtn = document.createElement('button');
        reloadBtn.type = 'button';
        reloadBtn.className = 'ci-qbtn';
        reloadBtn.textContent = 'Reload';
        reloadBtn.onclick = ev => { ev.stopPropagation(); location.reload(); };
        bar.append(copyBtn, reloadBtn);
      }
      body.appendChild(bar);
    }
  });
}
const tip = $('#tip'), tipwrap = $('#tipwrap'); ctx.state.tipF = -1; ctx.state.tipPos = [0, 0]; ctx.state.tipW = 352; ctx.state.tipH = 190;
tip.inert = true;
function _hideEntityTip() {
  _activeEntity = null;
  _activeEntityAlert = false;
  ctx.state.inspectedEntity = null;
  if (ctx.state.tipF < 0) {
    tip.inert = true;
    tip.classList.remove('pinned');
    tipwrap.classList.remove('show-info');
  }
}
function _positionEntityTip(ent, pinned, snap, dt) {
  const vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight);
  const tipW = ctx.state.tipW || 280, tipH = ctx.state.tipH || 180;
  let tx, ty;
  if (vpW <= 640) {
    tx = Math.max(12, (vpW - tipW) * 0.5);
    ty = Math.max(76, Math.min(92, vpH - tipH - 84));
  } else if (pinned && _resolveEntityPos(ent, _entPos) && _projectInto(_entPos.x, _entPos.y + _entPos.headH, _entPos.z, _entProj)) {
    tx = _entProj[0] + 18;
    ty = _entProj[1] - 20;
    tx = Math.max(12, Math.min(tx, vpW - tipW - 12));
    ty = Math.max(110, Math.min(ty, vpH - tipH - 12));
  } else if (!pinned && MOUSE.in) {
    tx = Math.max(12, Math.min(MOUSE.x + 18, vpW - tipW - 12));
    ty = Math.max(110, Math.min(MOUSE.y + 16, vpH - tipH - 12));
  } else {
    const curX = ctx.state.tipPos[0] > 0 ? ctx.state.tipPos[0] : vpW - tipW - 24;
    const curY = ctx.state.tipPos[1] > 0 ? ctx.state.tipPos[1] : 110;
    tx = Math.max(12, Math.min(curX, vpW - tipW - 12));
    ty = Math.max(110, Math.min(curY, vpH - tipH - 12));
  }
  const tipA = (snap || REDUCED) ? 1 : 1 - Math.exp(-18 * dt);
  ctx.state.tipPos[0] += (tx - ctx.state.tipPos[0]) * tipA;
  ctx.state.tipPos[1] += (ty - ctx.state.tipPos[1]) * tipA;
  tipwrap.style.transform = `translate(${ctx.state.tipPos[0].toFixed(1)}px,${ctx.state.tipPos[1].toFixed(1)}px)`;
}
function showEntityTip(ent, pinned) {
  if (!ent) { _hideEntityTip(); return; }
  const wasOpen = tipwrap.classList.contains('show-info');
  ctx.state.tipF = -1;
  _activeEntity = ent;
  ctx.state.inspectedEntity = ent.kind === 'citizen'
    ? { kind: 'citizen', cid: ent.cid, pedId: ent.pedId, pinned }
    : { kind: 'vehicle', uid: ent.uid, vid: ent.vid, pinned };
  const changed = renderEntityTipDOM(tip, ent);
  tip.inert = !pinned;
  tip.classList.toggle('pinned', pinned);
  tipwrap.classList.add('show-info');
  if (changed || !wasOpen) {
    ctx.state.tipW = tip.offsetWidth || 280;
    ctx.state.tipH = tip.offsetHeight || 180;
  }
  _positionEntityTip(ent, pinned, !wasOpen, 0.016);
}
function showTip(fi) {
  if (fi >= 0) {
    _pinnedEntity = null;
    _hoverEntity = null;
    _activeEntity = null;
    _activeEntityAlert = false;
    ctx.state.inspectedEntity = null;
  } else if (_activeEntity) {
    return;
  }
  if (fi === ctx.state.tipF && (fi < 0 || _tipDom.targetKey === 'f:' + fi)) return;
  ctx.state.tipF = fi;
  tip.inert = fi < 0;
  tipwrap.classList.toggle('show-info', fi >= 0);
  // Retain the last content through the exit. Swapping buildings while open
  // updates the data in place, without replaying the edge reveal.
  if (fi < 0) return;
  renderTipDOM(tip, fi);
  tip.classList.toggle('pinned', fi === ctx.state.pinnedF);
  ctx.state.tipW = tip.offsetWidth || 280;
  ctx.state.tipH = tip.offsetHeight || 180;
}
let hovT = 0, hov2 = 0;
ctx.state.hovChanges = 0;
let HOVER_ON = safeGet('dio.hover') === '1'; /* default nonaktif */
document.addEventListener('dragstart', e => e.preventDefault()); document.addEventListener('selectstart', e => { if (!e.target.closest || !e.target.closest('input,textarea')) e.preventDefault(); });
function setHover(fi) { if (!HOVER_ON) fi = -1; if (fi === ctx.state.hoverF) return; ctx.state.hovChanges++; if (ctx.state.hoverF >= 0) { U.uHoverId2.value = ctx.state.hoverF; hov2 = U.uHoverAmt.value; } ctx.state.hoverF = fi; hovT = 0; canvas.classList.toggle('pick', fi >= 0 || !!_hoverEntity); if (ctx.state.pinnedF < 0 && !_pinnedEntity && !_hoverEntity) showTip(fi); }
/* ---------- hover = garis tepi vektor (LineSegments2), bukan tint permukaan ----------
   Kenapa: tint di shader ikut ke-modulasi shadow map + GTAO + tilt-shift, jadi warnanya "berdenyut" tiap bayangan pohon/awan lewat.
   Outline terpisah: lebar konstan dalam piksel, tidak menerima bayangan, tidak masuk GBuffer AO.
   Dua pass: depan (depth-tested, tepi digeser 0,3 m keluar footprint supaya tidak z-fight) + tersembunyi (tanpa depth, 22%). */
const OUTLINE_COL = new THREE.Color('#c9f23b');
function miterOut(ring, d) { const n = ring.length, o = [];
  for (let i = 0; i < n; i++) { const a = ring[(i - 1 + n) % n], b = ring[i], c = ring[(i + 1) % n];
    let e1x = b[0] - a[0], e1z = b[1] - a[1], e2x = c[0] - b[0], e2z = c[1] - b[1]; const l1 = Math.hypot(e1x, e1z) || 1, l2 = Math.hypot(e2x, e2z) || 1; e1x /= l1; e1z /= l1; e2x /= l2; e2z /= l2;
    let nx = e1z + e2z, nz = -(e1x + e2x); const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl; const k = Math.min(3, 1 / Math.max(0.3, nx * e1z - nz * e1x)); // CCW → normal kanan = luar
    o.push([b[0] + nx * d * k, b[1] + nz * d * k]); } return o; }
function offsetLine(pts, d) { return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; return [p[0] - tz / l * d, p[1] + tx / l * d]; }); }
const ROAD_BY_ID = new Map();
for (let i = 0; i < ROADS.length; i++) if (ROADS[i].yfn) ROAD_BY_ID.set(ROADS[i].id, ROADS[i]);
function outlineSegs(fi) {
  const F = FT[fi], S = []; if (!F) return S;
  const r = F.rec;
  const seg = (a, b) => S.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  const loop = (ring, y) => { for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; seg([a[0], y, a[1]], [b[0], y, b[1]]); } };
  const poly = (pts, yf) => { for (let i = 1; i < pts.length; i++) seg([pts[i - 1][0], yf(i - 1), pts[i - 1][1]], [pts[i][0], yf(i), pts[i][1]]); };
  if (F.kind === 'b' && F.pickPrisms?.length) {
    // Never project the full podium to tower height. Use the same stepped
    // outlines as the analytical hit test, with sparse uprights on curves.
    for (const { rings, bottom, top } of F.pickPrisms) {
      const edge = miterOut(rings[0], .18);
      if (!bottom) loop(edge, .12);
      loop(edge, top + .12);
      const stride = Math.max(1, Math.ceil(edge.length / 10));
      for (let i = 0; i < edge.length; i += stride) {
        const [x, z] = edge[i];
        seg([x, bottom + .12, z], [x, top + .12, z]);
      }
    }
    return S;
  }
  if (F.kind === 'b') {
    const rings = r.r ? orient(r.r.map(pts2)) : null; if (!rings) return S;
    const y0 = (r.mh || 0) + 0.12, y1 = r.h + 0.18, out = miterOut(rings[0], 0.3);
    if (r.mon) { loop(out, y0); seg([F.c[0], 0, F.c[1]], [F.c[0], r.h + 2, F.c[1]]); return S; }
    loop(out, y0); loop(out, y1 + (r.rf === 0 && r.h > 6 ? 0.9 : 0)); // parapet ikut
    // tepi vertikal hanya di sudut nyata (belokan > 28°), maksimal 28 supaya footprint melengkung tidak jadi "sisir"
    const n = out.length; let cnt = 0;
    for (let i = 0; i < n && cnt < 28; i++) { const a = rings[0][(i - 1 + n) % n], b = rings[0][i], c = rings[0][(i + 1) % n];
      const t = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])));
      if (t > 0.49) { seg([out[i][0], y0, out[i][1]], [out[i][0], y1 + (r.rf === 0 && r.h > 6 ? 0.9 : 0), out[i][1]]); cnt++; } }
  } else if (F.kind === 'a' || F.kind === 'hi') { (r.r ? orient(r.r.map(pts2)) : []).forEach((q, i) => loop(i ? q : miterOut(q, 0.4), F.kind === 'hi' ? 0.6 : 0.35)); }
  else if (F.kind === 'r') {
    const rd = ROAD_BY_ID.get(fi);
    const pts = rd ? rd.pl.p : pts2(r.p), hw = ((rd ? rd.r.w : r.w) || 6) / 2 + 0.35;
    const yf = rd ? (i => (rd.yfn ? rd.yfn(rd.pl.c[i]) : rd.y0) + 0.22) : (() => ((ROADCLS[r.c] || [0.25])[0]) + 0.22);
    const A = offsetLine(pts, hw), B = offsetLine(pts, -hw); poly(A, yf); poly(B, yf); const e = pts.length - 1;
    seg([A[0][0], yf(0), A[0][1]], [B[0][0], yf(0), B[0][1]]); seg([A[e][0], yf(e), A[e][1]], [B[e][0], yf(e), B[e][1]]); }
  else if (F.kind === 'l') { const pts = pts2(r.p), y = (r.y || 0) + 0.6; poly(offsetLine(pts, 2.2), () => y); poly(offsetLine(pts, -2.2), () => y); }
  else if (F.kind === 'w') { if (F.ring) loop(miterOut(F.ring, 0.3), 0.6); else if (r.p) { const pts = pts2(r.p), d = (r.w || 3) / 2 + 0.4; poly(offsetLine(pts, d), () => 0.35); poly(offsetLine(pts, -d), () => 0.35); } }
  else if (F.kind === 'm') { const ring = Array.from({ length: 20 }, (_, i) => [F.c[0] + Math.cos(i / 20 * 6.283) * 4, F.c[1] + Math.sin(i / 20 * 6.283) * 4]); loop(ring, 0.3); loop(ring, F.top - 6); }
  return S;
}
const OL = (() => {
  const mk = (depth, op, order) => { const m = new LineMaterial({ color: OUTLINE_COL, linewidth: depth ? 2.4 : 1.4, transparent: true, opacity: 0, depthTest: depth, depthWrite: false, worldUnits: false });
    m.fog = false; m.toneMapped = false; m.resolution.set(Math.max(1, innerWidth), Math.max(1, innerHeight));
    if (REV_Z) {
      /* Fix Three.js r180 LineMaterial.trimSegment() nearEstimate under Reverse-Z: b/(a+1) = near instead of b/a = far! */
      m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('float nearEstimate = - 0.5 * b / a;', 'float nearEstimate = -0.5 * b / (a + 1.0);'); };
    }
    /* Seed valid dummy segment so empty LineSegmentsGeometry never triggers NaN boundingSphere! */
    const g = new LineSegmentsGeometry().setPositions([0, -999, 0, 0, -999, 0.01]);
    const l = new LineSegments2(g, m); l.frustumCulled = false; l.layers.set(1); l.renderOrder = order; l.visible = false; l.userData.op = op; scene.add(l); return l; };
  return [{ front: mk(true, 1, 20), back: mk(false, 0.22, 19), fi: -1, a: 0 }, { front: mk(true, 1, 20), back: mk(false, 0.22, 19), fi: -1, a: 0 }];
})();
let olCur = 0;
function setOutline(fi) {
  if (OL[olCur].fi === fi) return;
  const prev = OL[olCur]; olCur ^= 1; const nx = OL[olCur]; // yang lama memudar, yang baru muncul: crossfade tanpa kedip
  nx.fi = fi; nx.a = 0;
  if (fi >= 0) { const S = outlineSegs(fi); if (S.length) { for (const l of [nx.front, nx.back]) { l.geometry.dispose(); l.geometry = new LineSegmentsGeometry().setPositions(S); } } else nx.fi = -1; }
  prev.fi = -1;
}
const _entColAlert = new THREE.Color('#f87171');
const _entRing = (() => {
  const segs = 24, pos = [];
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
    pos.push(Math.cos(a0), 0, Math.sin(a0), Math.cos(a1), 0, Math.sin(a1));
  }
  const mk = (depth, op, order) => {
    const m = new LineMaterial({ color: OUTLINE_COL, linewidth: depth ? 2.4 : 1.4, transparent: true, opacity: 0, depthTest: depth, depthWrite: false, worldUnits: false });
    m.fog = false; m.toneMapped = false; m.resolution.set(Math.max(1, innerWidth), Math.max(1, innerHeight));
    if (REV_Z) {
      m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('float nearEstimate = - 0.5 * b / a;', 'float nearEstimate = -0.5 * b / (a + 1.0);'); };
    }
    const g = new LineSegmentsGeometry().setPositions(pos);
    const l = new LineSegments2(g, m);
    l.frustumCulled = false; l.layers.set(1); l.renderOrder = order; l.visible = false; l.userData.op = op; l.userData.dyn = true;
    scene.add(l);
    return l;
  };
  return { front: mk(true, 1, 20), back: mk(false, 0.24, 19), a: 0 };
})();
function stepOutline(dt) { const sp = REDUCED ? 99 : 9, night = U.uNight.value;
  for (let i = 0; i < 2; i++) { const o = OL[i], goal = i === olCur && o.fi >= 0 ? 1 : 0; o.a += (goal - o.a) * Math.min(1, dt * sp); if (o.a < 0.004 && goal === 0) o.a = 0;
    const e = o.a * o.a * (3 - 2 * o.a);
    for (const l of [o.front, o.back]) { l.visible = e > 0; l.material.opacity = e * l.userData.op * (l === o.back ? 1 : 0.92 + 0.08 * night); } }
  const ringEnt = _pinnedEntity || _hoverEntity;
  const hasPos = _resolveEntityPos(ringEnt, _entPos);
  const rGoal = hasPos ? 1 : 0;
  _entRing.a += (rGoal - _entRing.a) * Math.min(1, dt * sp);
  if (_entRing.a < 0.004 && rGoal === 0) _entRing.a = 0;
  const re = _entRing.a * _entRing.a * (3 - 2 * _entRing.a);
  const rCol = _activeEntityAlert ? _entColAlert : OUTLINE_COL;
  for (const l of [_entRing.front, _entRing.back]) {
    l.visible = re > 0;
    if (re > 0) {
      if (hasPos) { l.position.set(_entPos.x, _entPos.y + 0.14, _entPos.z); l.scale.set(_entPos.r, 1, _entPos.r); }
      l.material.color.copy(rCol);
      l.material.opacity = re * l.userData.op * (l === _entRing.back ? 1 : 0.92 + 0.08 * night);
    }
  }
  if (_activeEntity && ctx.state.tipF < 0 && tipwrap.classList.contains('show-info')) {
    _positionEntityTip(_activeEntity, Boolean(_pinnedEntity), false, dt);
  }
  if (_pinnedEntity || (ctx.state.pinnedF >= 0 && FT[ctx.state.pinnedF]?.kind === 'b')) {
    _tipRefreshT += dt;
    if (_tipRefreshT >= 0.25) {
      _tipRefreshT = 0;
      if (_pinnedEntity) {
        if (renderEntityTipDOM(tip, _pinnedEntity)) {
          ctx.state.tipW = tip.offsetWidth || 280;
          ctx.state.tipH = tip.offsetHeight || 180;
        }
      } else if (renderTipDOM(tip, ctx.state.pinnedF)) {
        ctx.state.tipW = tip.offsetWidth || 280;
        ctx.state.tipH = tip.offsetHeight || 180;
      }
    }
  } else {
    _tipRefreshT = 0;
  }
}
function focusOn(fi) { const F = FT[fi]; CAM.goal.x = F.c[0]; CAM.goal.z = F.c[1]; if (CAM.goal.zoom < 1.8) CAM.goal.zoom = 2.2; clampT(); }
function onClick(sx, sy) {
  /* 1) Klik interaktif pada awan (part/carve burst & picu kilat lokal di awan badai) — terpisah bersih dari klik gedung! */
  if (ctx.onCloudClick?.(sx, sy)) return;
  if (ctx.onSimInspectorClick?.(sx, sy)) return;
  /* 2) Interactive Tilt-Shift Click-to-Focus: SELALU aktif (bahkan saat Mode Pilih gedung nonaktif!) -> rack-focus 3D langsung ke gedung/titik yang diklik! */
  const vpH = Math.max(1, innerHeight);
  const hs = pickAll(sx, sy);
  if (HOVER_ON) {
    const eHit = pickEntityAt(sx, sy, hs, true);
    if (eHit) {
      ctx.audio?.playFeatureClick?.(null, sx);
      focus.lockF = -1;
      focus.lockWorld = _entFocusV.set(eHit.x, eHit.y, eHit.z);
      focus.lockY = THREE.MathUtils.clamp(1 - sy / vpH, 0.08, 0.92);
      focus.lockMouseX = sx;
      focus.lockMouseY = sy;
      focus.lockTimer = MOUSE.type === 'touch' ? 4.5 : 0;
      focus.clickPulse = 1.0;
      focus.goal = _projectInto(eHit.x, eHit.y + 0.9, eHit.z, _entProj) && Number.isFinite(_entProj[1])
        ? THREE.MathUtils.clamp(1 - _entProj[1] / vpH, 0.08, 0.92)
        : focus.lockY;
      ctx.state.pinnedF = -1; ctx.state.hoverF = -1; ctx.state.rawHoverF = -1;
      setOutline(-1);
      _hoverEntity = null;
      _pinnedEntity = { kind: eHit.kind, cid: eHit.id, pedId: eHit.pedId, uid: eHit.uid, vid: eHit.vid, ref: eHit.ref };
      showEntityTip(_pinnedEntity, true);
      return;
    }
  }
  const fi = hs.length ? hs.reduce((b, h) => (PRI[FT[h.id].kind] ?? 0) > (PRI[FT[b.id].kind] ?? 0) && h.d < hs[0].d + 3 ? h : b, hs[0]).id : -1;
  ctx.audio?.playFeatureClick?.(fi >= 0 ? FT[fi] : null, sx);
  const fk = fi >= 0 ? FT[fi].kind : '';
  const targetLockF = (fi >= 0 && (fk === 'b' || fk === 'm' || fk === 'hi' || fk === 'l')) ? fi : -1;
  /* Tap kedua pada target/titik terkunci (saat !HOVER_ON) melepas kunci fokus agar mobile tidak pernah terjebak lock permanen */
  const hadLock = focus.lockF >= 0 || !!focus.lockWorld || focus.lockY !== null;
  if (!HOVER_ON && hadLock && ((targetLockF >= 0 && targetLockF === focus.lockF) || Math.hypot(sx - focus.lockMouseX, sy - focus.lockMouseY) < 28)) {
    clearFocusLock();
    unpin(true);
    return;
  }
  focus.lockF = targetLockF;
  focus.lockWorld = focus.lockF < 0 ? groundAt(sx, sy) : null;
  focus.lockY = THREE.MathUtils.clamp(1 - sy / vpH, 0.08, 0.92);
  focus.lockMouseX = sx;
  focus.lockMouseY = sy;
  focus.lockTimer = MOUSE.type === 'touch' ? 4.5 : 0;
  focus.clickPulse = 1.0;
  if (focus.lockF >= 0) {
    const F = FT[focus.lockF], [, syF] = project(F.c[0], F.top * 0.45, F.c[1]);
    focus.goal = Number.isFinite(syF) ? THREE.MathUtils.clamp(1 - syF / vpH, 0.08, 0.92) : focus.lockY;
  } else {
    focus.goal = focus.lockY;
  }
  /* 3) Mode Pilih gedung (tooltip + outline + kamera fokus): hanya jika HOVER_ON aktif */
  if (!HOVER_ON) { unpin(true); return; }
  if (fi < 0) { unpin(true); return; }
  ctx.state.pinnedF = fi; ctx.state.tipF = -2; showTip(fi); focusOn(fi);
}
{
  const saved = safeGet('dio.dock');
  const compact = innerWidth <= 640 || (Boolean(CFG.mobileLite) && innerWidth <= 768);
  bindHudPanels(ctx, {
    collapsed: saved === null ? compact : saved === '1',
    saveFold: collapsed => safeSet('dio.dock', collapsed ? '1' : '0'),
    isTyping: _isTxtIn,
  });
  const hb = $('#hovb');
  if (hb && !hb.dataset.ciTitle) {
    hb.title = '건물·시민·차량 정보: 마우스를 올리거나 클릭 (H)';
    hb.dataset.ciTitle = '1';
  }
  const setHov = on => {
    HOVER_ON = on;
    hb.setAttribute('aria-pressed', on);
    safeSet('dio.hover', on ? '1' : '0');
    if (!on) {
      _hoverEntity = null;
      if (!_pinnedEntity) _hideEntityTip();
      setHover(-1); unpin(); setOutline(-1);
    }
  };
  setHov(HOVER_ON);
  const scope = ctx.resources.getScope('hud-panels');
  scope.trackListener(hb, 'click', () => setHov(!HOVER_ON));
  scope.trackListener(window, 'keydown', e => {
    if (_isTxtIn(e.target) || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'h' || e.key === 'H') setHov(!HOVER_ON);
  });
}
function unpin(keepTiltLock = false) {
  if (!keepTiltLock) clearFocusLock();
  if (ctx.state.pinnedF < 0 && !_pinnedEntity) return;
  ctx.state.pinnedF = -1;
  _pinnedEntity = null;
  _activeEntity = null;
  _activeEntityAlert = false;
  ctx.state.inspectedEntity = null;
  if (_hoverEntity) { showEntityTip(_hoverEntity, false); return; }
  ctx.state.tipF = -2; showTip(ctx.state.hoverF);
}

/* ---------- LABEL KAWASAN: flat map text saat zoom out saja (NOL tooltip/chip kotak saat zoom in!) ----------
   Zoom jauh (viewH ≳ 1,0 km, z < 0.95): nama KAWASAN MAKRO, teks peta rata tanpa wadah/kotak.
   Zoom dekat (z >= 0.95): bersih tanpa tooltip regional mengambang, orientasi dipegang breadcrumb #here di header.
   Rentang zoom 0.18 – 36, viewH = frustumH / zoom (900 m @ zoom 1). */
const MACRO_AREAS = [
  /* key, nama, lon, lat, prioritas */
  ['gambir', 'Gambir', 106.82720, -6.17540, 5],
  ['pasarbaru', 'Pasar Baru', 106.83100, -6.16860, 3],
  ['tanahabang', 'Tanah Abang', 106.81330, -6.18680, 4],
  ['cideng', 'Petojo · Cideng', 106.80880, -6.17320, 2],
  ['grogol', 'Grogol', 106.79410, -6.17440, 3],
  ['menteng', 'Menteng', 106.83270, -6.19070, 4],
  ['thamrin', 'Thamrin · Sudirman', 106.82180, -6.20150, 4],
  ['palmerah', 'Slipi · Palmerah', 106.79930, -6.19950, 2],
  ['senayan', 'Senayan', 106.80100, -6.22100, 4],
  ['scbd', 'SCBD · Semanggi', 106.81080, -6.22710, 4],
  ['blokm', 'Blok M', 106.79860, -6.24180, 3],
];
/* Sub-kawasan: judul, subjudul, lon, lat, tinggi jangkar (m), kawasan makro induk, prioritas */
const AREA_LABELS = [
  ['Monas · Gambir', 'Medan Merdeka', 106.82715, -6.17539, 138, 'gambir', 3],
  ['Petojo Selatan', 'Petojo Melintang', 106.81680, -6.17220, 28, 'cideng', 1],
  ['Tanah Abang', 'Tanah Abang I–III', 106.81780, -6.17650, 24, 'tanahabang', 2],
  ['Cideng · Tarakan', 'RSUD Tarakan', 106.81000, -6.17190, 74, 'cideng', 2],
  ['Tomang · S. Parman', 'Simpang Tomang', 106.79950, -6.17550, 32, 'cideng', 1],
  ['Central Park · CP 2', 'Podomoro City', 106.79050, -6.17680, 185, 'grogol', 3],
  ['Taman Anggrek', 'Grogol Petamburan', 106.79240, -6.17950, 42, 'grogol', 2],
  ['Slipi · Harapan Kita', 'Jl. Letjen S. Parman', 106.79850, -6.18850, 58, 'palmerah', 2],
  ['Roxy · Trisakti', 'Kyai Tapa', 106.79950, -6.16700, 38, 'grogol', 1],
  ['Pecenongan · Harmoni', 'Gambir Utara', 106.82350, -6.16780, 26, 'pasarbaru', 1],
  ['Pasar Baru', 'Sawah Besar', 106.83420, -6.16720, 24, 'pasarbaru', 3],
  ['Lapangan Banteng', 'Istiqlal · Katedral', 106.83480, -6.17080, 42, 'pasarbaru', 2],
  ['Kebon Sirih', 'Menteng Utara', 106.82680, -6.18350, 32, 'menteng', 1],
  // Limit this local neighbourhood crumb to its block, not the nearby Thamrin corridor.
  ['Gondangdia · Santa Theresia', 'Gereja Theresia', 106.82594, -6.18976, 14, 'menteng', 1, 155],
  ['Thamrin · Bundaran HI', 'Koridor CBD', 106.82300, -6.19496, 65, 'thamrin', 3],
  ['Kebon Kacang', 'Tanah Abang Timur', 106.81850, -6.19120, 34, 'tanahabang', 1],
  ['Menteng', 'Taman Suropati', 106.83260, -6.19920, 22, 'menteng', 3],
  ['Cikini · Gondangdia', 'TIM · Cikini Raya', 106.83850, -6.18950, 26, 'menteng', 2],
  /* Jakarta Selatan: poros Palmerah · DPR -> GBK · Senayan -> Semanggi · SCBD -> CSW · M Bloc · Blok M */
  ['DPR/MPR RI · Palmerah', 'Gedung Nusantara', 106.80010, -6.21045, 72, 'palmerah', 2],
  ['Senayan · GBK', 'Stadion Utama GBK', 106.80263, -6.21831, 40, 'senayan', 3],
  ['Senayan · GBK Softball', 'GBK Softball', 106.80486, -6.22341, 12, 'senayan', 2],
  ['Senayan · GBK Plaza Selatan', 'GBK Plaza Selatan', 106.80518, -6.22200, 7, 'senayan', 2],
  ['Simpang Semanggi', 'Jl. Jend. Sudirman', 106.81300, -6.22060, 24, 'scbd', 2],
  ['SCBD · District 8', 'Treasury · Pacific Place · BEI', 106.80780, -6.22620, 165, 'scbd', 3],
  ['Plaza Senayan · Sency', 'Jl. Asia Afrika', 106.79840, -6.22640, 48, 'senayan', 2],
  ['Bundaran Senayan', 'Patung Pemuda', 106.79942, -6.22932, 26, 'senayan', 1],
  ['Senopati · Gunawarman', 'Kebayoran Baru', 106.81150, -6.23450, 24, 'scbd', 1],
  ['CSW · ASEAN · Kejagung', 'MRT ASEAN · Koridor 13', 106.79842, -6.24000, 36, 'blokm', 2],
  ['M Bloc · Blok M', 'Taman Literasi · Melawai', 106.79880, -6.24350, 32, 'blokm', 3],
];
/* Ambang fade-out label teks kawasan makro saat mulai zoom in */
const LBL_TIER = { macroOut0: 0.62, macroOut1: 0.95 };
const MACRO_BY_KEY = new Map();
const MACROS = MACRO_AREAS.map(([key, name, lon, lat, prio], i) => {
  const [cx, cz] = toXZ(lon, lat);
  const el = document.createElement('div'); el.className = 'macro';
  el.textContent = name;
  el.addEventListener('click', () => { ctx.audio?.playUiTick?.('seg'); CAM.goal.x = cx; CAM.goal.z = cz; CAM.goal.zoom = Math.max(CAM.goal.zoom, 1.25); });
  $('#labels').appendChild(el);
  /* Anchor region labels to actual district terrain elevation (never y=0 underground -> eliminates vertical parallax drift on zoom/orbit!). */
  const gy = ctx.getGroundY ? Math.max(0, ctx.getGroundY(cx, cz)) : 0;
  const M = { key, name, cx, cz, el, y: gy, prio, i, w: 0, h: 0, shown: false, ox: 0, oy: 0 };
  MACRO_BY_KEY.set(key, M);
  return M;
});
/* Data koordinat sub-kawasan HANYA dipakai untuk breadcrumb header #hereT (NOL elemen chip/tooltip regional di peta!) */
const LABELS = AREA_LABELS.map(([t, d, lon, lat, h, macro, prio, radius = 1100], i) => {
  const [cx, cz] = toXZ(lon, lat);
  return { t, d, macro, cx, cz, y: h, prio, i, radius2: radius * radius };
});
/* breadcrumb header: "Menteng › Taman Suropati". Jika judul chip sudah memuat nama makro, pakai subjudul agar tidak dobel */
const hereEl = $('#hereT');
let _hereTxt = '', _hereStatus;
function crumbOf(L) { const M = MACRO_BY_KEY.get(L.macro); if (!M) return L.t; const second = L.t.toLowerCase().includes(M.name.toLowerCase()) ? L.d : L.t; return `${M.name} › ${second}`; }
function updateHere(status) {
  if (!hereEl) return;
  const c = CAM.cur; let best = null, bd = Infinity;
  for (const L of LABELS) { const d = (L.cx - c.x) ** 2 + (L.cz - c.z) ** 2; if (d < bd && d < L.radius2) { bd = d; best = L; } }
  let txt;
  const compound = queryRestrictedCompound(c.x, c.z);
  if (compound) txt = compound.name;
  else if (best) txt = crumbOf(best);
  else {
    const dk = resolveJakartaDistrict(c.x, c.z, ctx.state.ZONEAT ? ctx.state.ZONEAT(c.x, c.z) : 'mixed');
    const dl = DISTRICT_DISPLAY_NAME[dk];
    if (dl && dk !== 'general_urban') txt = dl;
    else { let bm = null, bmd = Infinity; for (const M of MACROS) { const d = (M.cx - c.x) ** 2 + (M.cz - c.z) ** 2; if (d < bmd) { bmd = d; bm = M; } } txt = bm ? bm.name : 'Jakarta'; }
  }
  if (status === 'failed') txt += ' · Load failed';
  else if (status && status !== 'resident') txt += ' · Loading…';
  if (txt === _hereTxt) return;
  _hereTxt = txt; hereEl.textContent = txt;
  if (!REDUCED) hereEl?.animate?.([{ opacity: 0.55 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
}
let LABELS_ON = true;
let _lOn = -1, _lPx = 0, _lPy = 0, _lPz = 0, _lQx = 0, _lQy = 0, _lQz = 0, _lZm = 0, _lPr = 0, _lW = -1, _lH = -1;
let _mX = 0, _mZ = 0, _mZm = 0, _mYw = 0, _mPr = 0, _mW = -1, _mH = -1;
let _hX = 0, _hZ = 0, _hZm = 0, _hYw = 0, _hPr = 0, _hIn = -1, _hMx = 0, _hMy = 0, _hW = -1, _hH = -1;
const _lblAccepted = [];
const _cmpLbl = (a, b) => (b.prio - a.prio) || ((b.shown ? 1 : 0) - (a.shown ? 1 : 0)) || (a.i - b.i);
/* Tata letak satu tier: proyeksi -> buang yang di luar layar/HUD -> greedy collision (prioritas, lalu yang sudah tampil menang = histeresis anti-kedip) */
function layoutTier(list, vis, vpW, vpH, isMacro) {
  _lblAccepted.length = 0;
  const cands = [];
  let needMeasure = false;
  for (const L of list) {
    if (vis <= 0.01) { if (L.el.style.display !== 'none') L.el.style.display = 'none'; L.shown = false; continue; }
    const [x, y, d] = project(L.cx, L.y + (isMacro ? 0 : 8), L.cz);
    const inHud = (x < 330 && y < 140) || (x < 435 && y > vpH - 270) || (x > vpW - 190 && y > vpH - 220);
    const onScreen = d < 1 && (REV_Z ? d > 0 : d > -1) && !inHud && x > 12 && x < vpW - (isMacro ? 12 : 120) && y > 60 && y < vpH - 20;
    if (!onScreen) { if (L.el.style.display !== 'none') L.el.style.display = 'none'; L.shown = false; continue; }
    if (L.el.style.display === 'none') L.el.style.display = 'flex';
    if (!L.w) needMeasure = true;
    L._sx = x; L._sy = y; cands.push(L);
  }
  if (needMeasure) {
    for (let i = 0; i < cands.length; i++) {
      const L = cands[i];
      if (!L.w) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; }
    }
  }
  for (let i = 0; i < cands.length; i++) {
    const L = cands[i];
    L._x = isMacro ? L._sx - L.w / 2 : L._sx + L.ox;
    L._y = isMacro ? L._sy - L.h / 2 : L._sy + L.oy;
  }
  cands.sort(_cmpLbl);
  const pad = isMacro ? 14 : 6;
  for (const L of cands) {
    let hit = false;
    for (const A of _lblAccepted) { if (L._x < A._x + A.w + pad && L._x + L.w + pad > A._x && L._y < A._y + A.h + pad && L._y + L.h + pad > A._y) { hit = true; break; } }
    L.shown = !hit;
    if (!hit) _lblAccepted.push(L);
    /* Sub-pixel GPU-locked world anchor: zero 1px snap jitter or vertical drift while panning/scrolling. */
    L.el.style.transform = isMacro ? `translate3d(${L._sx.toFixed(2)}px,${L._sy.toFixed(2)}px,0) translate(-50%,-50%)` : `translate3d(${L._x.toFixed(2)}px,${L._y.toFixed(2)}px,0)`;
    L.el.style.opacity = hit ? '0' : vis.toFixed(2);
    L.el.style.pointerEvents = hit || vis < 0.4 ? 'none' : 'auto';
  }
}
function updateLabels() {
  const c = CAM.cur, cam = ctx.state.cam, vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight);
  const p = cam.position, q = cam.quaternion, on = LABELS_ON ? 1 : 0;
  const status = ctx.worldStreamer?.statusAt?.(c.x, c.z);
  if (status === _hereStatus && on === _lOn && vpW === _lW && vpH === _lH
      && Math.abs(p.x - _lPx) < 0.01 && Math.abs(p.y - _lPy) < 0.01 && Math.abs(p.z - _lPz) < 0.01
      && Math.abs(q.x - _lQx) < 1e-4 && Math.abs(q.y - _lQy) < 1e-4 && Math.abs(q.z - _lQz) < 1e-4
      && Math.abs(c.zoom - _lZm) < 1e-5 && Math.abs(c.proj - _lPr) < 1e-4) return;
  _lOn = on; _lPx = p.x; _lPy = p.y; _lPz = p.z; _lQx = q.x; _lQy = q.y; _lQz = q.z; _lZm = c.zoom; _lPr = c.proj; _lW = vpW; _lH = vpH;
  _hereStatus = status;
  updateHere(status);
  const z = c.zoom, T = LBL_TIER, ss = THREE.MathUtils.smoothstep;
  const vMacro = LABELS_ON ? 1 - ss(z, T.macroOut0, T.macroOut1) : 0;
  layoutTier(MACROS, vMacro, vpW, vpH, true);
}
addEventListener('resize', () => {
  for (const M of MACROS) M.w = 0;
  _lW = -1; _mW = -1; _hW = -1;
  const rw = Math.max(1, innerWidth), rh = Math.max(1, innerHeight);
  _entRing.front.material.resolution.set(rw, rh);
  _entRing.back.material.resolution.set(rw, rh);
});

/* ---------- minimap ---------- */
/* Tinggi minimap disamakan presisi dengan tinggi menu dock kiri (expanded) agar sejajar rapi di dasar layar */
const mm = $('#mm');
{
  const dockEl = $('#dock');
  const miniEl = $('#mini');
  const dockH = dockEl ? dockEl.getBoundingClientRect().height : 0;
  const targetOuterH = dockH > 120 ? dockH : 194;
  const lblH = miniEl?.querySelector('.lbl')?.getBoundingClientRect().height || 17;
  const chromeH = Math.round(lblH + 14); /* padding 6px*2 + border 1px*2 + label */
  const cssMaxH = Math.max(120, Math.min(170, Math.round(targetOuterH - chromeH)));
  const cssMaxW = 132;
  const cssScale = Math.min(cssMaxW / SW, cssMaxH / SD);
  const cssW = Math.max(88, Math.round(SW * cssScale));
  const cssH = Math.max(88, Math.round(SD * cssScale));
  mm.style.width = cssW + 'px';
  mm.style.height = cssH + 'px';
  mm.width = Math.round(cssW * 2);
  mm.height = Math.round(cssH * 2);
}
const mx = mm.getContext('2d'), MMW = mm.width, MMH = mm.height;
const mmS = Math.min(MMW / SW, MMH / SD), mmOX = (MMW - SW * mmS) / 2, mmOY = (MMH - SD * mmS) / 2, mmP = (x, z) => [mmOX + (x - SX0) * mmS, mmOY + (z - SZ0) * mmS];
const mmBase = document.createElement('canvas'); mmBase.width = MMW; mmBase.height = MMH;
/* kotak navigasi: peta ringkas asli (UI/UX tetap bersih dan konsisten di kedua dunia) */
{ const c = mmBase.getContext('2d'), [a, b] = mmP(SX0, SZ0); c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(a, b, SW * mmS, SD * mmS);
  c.fillStyle = 'rgba(120,160,90,.55)'; for (const g of GREEN) c.fill(pathOf(g, mmP), 'evenodd'); c.fillStyle = 'rgba(80,140,160,.7)'; for (const g of WATERP) c.fill(pathOf(g, mmP));
  c.lineCap = 'round'; for (const { pl, r } of ROADS) { const cls = (ROADCLS[r.c] || [0, 0])[1]; if (cls < 4 && r.c !== 'busway') continue; c.beginPath(); pl.p.forEach((q, i) => { const [x, y] = mmP(q[0], q[1]); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.strokeStyle = r.c === 'busway' ? 'rgba(220,120,90,.8)' : 'rgba(235,232,222,.6)'; c.lineWidth = cls >= 5 ? 1.4 : 0.8; c.stroke(); }
  for (const { pl } of RAILPL) { c.beginPath(); pl.p.forEach((q, i) => { const [x, yy] = mmP(q[0], q[1]); i ? c.lineTo(x, yy) : c.moveTo(x, yy); }); c.strokeStyle = 'rgba(201,242,59,.7)'; c.lineWidth = 1; c.stroke(); } }
function drawMini() {
  const c = CAM.cur, vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight);
  if (vpW === _mW && vpH === _mH
      && Math.abs(c.x - _mX) < 0.1 && Math.abs(c.z - _mZ) < 0.1
      && Math.abs(c.zoom - _mZm) < 1e-3 && Math.abs(c.yaw - _mYw) < 1e-3 && Math.abs(c.proj - _mPr) < 1e-3) return;
  _mX = c.x; _mZ = c.z; _mZm = c.zoom; _mYw = c.yaw; _mPr = c.proj; _mW = vpW; _mH = vpH;
  mx.clearRect(0, 0, MMW, MMH); mx.drawImage(mmBase, 0, 0);
  const cs = [[0, 0], [vpW, 0], [vpW, vpH], [0, vpH]].map(([a, b]) => groundAt(a, b)).filter(Boolean);
  if (cs.length === 4) { mx.beginPath(); cs.forEach((p, i) => { const [x, y] = mmP(p.x, p.z); i ? mx.lineTo(x, y) : mx.moveTo(x, y); }); mx.closePath(); mx.fillStyle = 'rgba(201,242,59,.12)'; mx.fill(); mx.strokeStyle = '#c9f23b'; mx.lineWidth = 2; mx.stroke(); } }
mm.addEventListener('click', e => { ctx.audio?.playUiTick?.('btn'); const r = mm.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * MMW, y = (e.clientY - r.top) / r.height * MMH; CAM.goal.x = (x - mmOX) / mmS + SX0; CAM.goal.z = (y - mmOY) / mmS + SZ0; clampT(); });

/* ---------- kompas, skala, koordinat ---------- */
const needle = $('#needle'), sbar = $('#sbar'), sval = $('#sval'), llEl = $('#ll');
function updateHUD() {
  const c = CAM.cur, vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight);
  const mIn = MOUSE.in ? 1 : 0, mxR = mIn ? Math.round(MOUSE.x) : 0, myR = mIn ? Math.round(MOUSE.y) : 0;
  if (vpW === _hW && vpH === _hH && mIn === _hIn && mxR === _hMx && myR === _hMy
      && Math.abs(c.x - _hX) < 0.1 && Math.abs(c.z - _hZ) < 0.1
      && Math.abs(c.zoom - _hZm) < 1e-3 && Math.abs(c.yaw - _hYw) < 1e-3 && Math.abs(c.proj - _hPr) < 1e-3) return;
  _hX = c.x; _hZ = c.z; _hZm = c.zoom; _hYw = c.yaw; _hPr = c.proj; _hIn = mIn; _hMx = mxR; _hMy = myR; _hW = vpW; _hH = vpH;
  const [ax, ay] = project(c.x, 0, c.z), [bx, by] = project(c.x, 0, c.z - 100);
  needle.setAttribute('transform', `rotate(${(Math.atan2(bx - ax, -(by - ay)) * 180 / Math.PI).toFixed(1)} 22 22)`);
  const pOp = 1 - c.proj;
  if (pOp > 0.15) { const ppm = vpH / viewH(c.zoom), nice = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find(v => v * ppm > 70) || 2000; sbar.style.width = (nice * ppm).toFixed(1) + 'px'; sval.textContent = nice >= 1000 ? nice / 1000 + ' km' : nice + ' m'; sbar.style.opacity = Math.max(0.2, pOp).toFixed(2); }
  else { sval.textContent = '축척 없음'; sbar.style.opacity = 0.2; }
  if (MOUSE.in) { const g = groundAt(MOUSE.x, MOUSE.y, _hudG); if (g) { if (U.uPush.value.z < 0.02) { MOUSE.gx = g.x; MOUSE.gz = g.z; } const [lo, la] = toLL(g.x, g.z); llEl.textContent = `${la.toFixed(5)}°, ${lo.toFixed(5)}°`; } }
}
$('#compass').addEventListener('click', () => { ctx.audio?.playUiTick?.('rot'); CAM.goal.yaw = Math.round((CAM.goal.yaw - Math.PI / 4) / (Math.PI * 2)) * Math.PI * 2 + Math.PI / 4; });

/* ---------- dok kontrol ---------- */
bindWeatherHorizon(ctx, v => setWxMode(v));
function setDayMode(v) {
  v = +v; CITY_SCHED.dayMode = v;
  /* Otomatis geser jam ke momen ikonik jika user memilih Weekday (07:00) / Jumat / CFD agar langsung terlihat hidup! */
  if (v === 0) { ENV.realtime = false; $('#live')?.setAttribute('aria-pressed', 'false'); ENV.hour = 7.0; timeEl.value = ENV.hour; }
  else if (v === 1 && (ENV.hour < 10.7 || ENV.hour > 13.6)) { ENV.realtime = false; $('#live')?.setAttribute('aria-pressed', 'false'); ENV.hour = 11.85; timeEl.value = ENV.hour; }
  else if (v === 2 && (ENV.hour < 5.8 || ENV.hour > 10.2)) { ENV.realtime = false; $('#live')?.setAttribute('aria-pressed', 'false'); ENV.hour = 7.45; timeEl.value = ENV.hour; }
  CITY_SCHED.update(ENV.hour);
}
if ($('#daym')) bindSegments(ctx, '#daym', setDayMode);
function setEventMode(v) {
  CITY_SCHED.eventMode = String(v || 'none');
  if (CITY_SCHED.eventMode === 'ramadan') { ENV.realtime = false; $('#live')?.setAttribute('aria-pressed', 'false'); ENV.hour = 17.0; timeEl.value = ENV.hour; }
  else if (CITY_SCHED.eventMode === 'lebaran' && (ENV.hour < 6.0 || ENV.hour > 9.0)) { ENV.realtime = false; $('#live')?.setAttribute('aria-pressed', 'false'); ENV.hour = 7.25; timeEl.value = ENV.hour; }
  else if (CITY_SCHED.eventMode === 'gbk_match' || CITY_SCHED.eventMode === 'gbk_concert') { ENV.realtime = false; $('#live')?.setAttribute('aria-pressed', 'false'); ENV.hour = 8.5; timeEl.value = ENV.hour; }
  else if (CITY_SCHED.eventMode === 'sat_nightlife' && (ENV.hour > 3.0 && ENV.hour < 19.0)) { ENV.realtime = false; $('#live')?.setAttribute('aria-pressed', 'false'); ENV.hour = 20.5; timeEl.value = ENV.hour; }
  CITY_SCHED.update(ENV.hour);
  ctx.bldgOccGpu?.markDirty?.();
}
if ($('#evtm')) bindSegments(ctx, '#evtm', setEventMode);
/* Default rutinitas = Jumat. Set directly: setDayMode(1) would jump the clock to 11:51. */
CITY_SCHED.dayMode = 1; CITY_SCHED.eventMode = 'none'; CITY_SCHED.update(ENV.hour);
{
  const schedBtn = $('#schedBtn'), schedCurveEl = $('#schedCurve');
  const schedLbl = $('#schedLbl'), schedSub = $('#schedSub'), schedIcon = $('#schedIcon');
  const DAY_SHORT = ['평일', '금요일', 'CFD'];
  function syncSchedButton(item) {
    if (!item) return;
    if (schedLbl) schedLbl.textContent = item.label;
    if (schedSub) {
      schedSub.textContent = item.eventMode !== 'none' && item.dayMode === null
        ? (DAY_SHORT[CITY_SCHED.dayMode] || item.sub)
        : item.sub;
    }
    if (schedIcon) {
      schedIcon.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${item.svg}</svg>`;
    }
    if (schedBtn) schedBtn.title = item.title;
  }
  if (schedBtn && schedCurveEl) {
    const curve = createCurveSelector(ctx, {
      trigger: schedBtn,
      container: schedCurveEl,
      dock: $('#dock'),
      onSelect(item) {
        if (item.eventMode === 'none') {
          CITY_SCHED.eventMode = 'none';
          setDayMode(item.dayMode);
          ctx.bldgOccGpu?.markDirty?.();
        } else {
          if (item.dayMode !== null && item.dayMode !== undefined) CITY_SCHED.dayMode = item.dayMode;
          setEventMode(item.eventMode);
        }
        syncSchedButton(item);
        ctx.warmHudSheet?.($('#dock'), 'city', 120);
      },
    });
    curve.setSelection(CITY_SCHED.dayMode, CITY_SCHED.eventMode);
    syncSchedButton(curve.getActiveItem() || JAKARTA_SCHEDULE_MODES[1]);
    ctx.scheduleCurve = curve;
  }
  const cityPane = $('#dockCity');
  if (cityPane) {
    ctx.resources.getScope('hud-panels').trackListener(cityPane, 'click', e => {
      if (cityPane.hidden || e?.target?.closest?.('#disaster-btn, #wx')) return;
      ctx.warmHudSheet?.($('#dock'), 'city', 80);
    });
  }
}
function setProj(v) {
  v = v ? 1 : 0; CAM.goal.proj = v;
  const b = $('#pjb'); if (b) b.setAttribute('aria-pressed', String(!!v));
  const l = $('#pjLbl'); if (l) l.textContent = v ? '원근' : '직교';
}
$('#pjb').addEventListener('click', () => { const nv = CAM.goal.proj ? 0 : 1; ctx.audio?.playUiTick?.('proj', nv); setProj(nv); });
const timeEl = $('#time'), clockEl = $('#clock'), phaseEl = $('#phase'), phaseIconEl = $('#phaseIcon'), phaseTxtEl = $('#phaseTxt'); ctx.state.PLAY = false;
const fmt = h => { h = ((h % 24) + 24) % 24; const H = Math.floor(h), M = Math.floor((h - H) * 60); return String(H).padStart(2, '0') + ':' + String(M).padStart(2, '0'); };
const phaseOf = h => {
  if (h < 4.5) return '늦은 밤';
  if (h < 6.5) return '새벽';
  if (h < 10.5) return '아침';
  if (h < 14.5) return '한낮';
  if (h < 17.6) return '오후';
  if (h < 19.0) return '황혼';
  return '밤';
};
const phaseCondOf = h => {
  const wd = CITY_SCHED.dayMode !== 2;
  const ev = CITY_SCHED.eventMode || 'none';
  if (ev === 'ramadan' && h >= 2.5 && h < 4.8) return { key: 'jumat', title: '라마단 새벽 식사' };
  if (ev === 'ramadan' && h >= 16.2 && h < 19.5) return { key: 'jumat', title: '이프타르 대기 및 저녁 식사' };
  if (ev === 'ramadan' && h >= 19.5 && h < 21.2) return { key: 'jumat', title: '타라위 기도' };
  if (ev === 'lebaran' && h >= 6.0 && h < 8.8) return { key: 'jumat', title: '이드 알피트르 예배' };
  if (ev === 'gbk_match' && ((h >= 6.0 && h < 12.0) || (h >= 16.5 && h < 23.0))) return { key: 'rush', title: 'GBK 행사 혼잡' };
  if (ev === 'sat_nightlife' && (h >= 19.5 || h < 2.5)) return { key: 'rush', title: '자카르타의 밤' };
  if (CITY_SCHED.dayMode === 2 && h >= 6.0 && h < 10.0) return { key: 'cfd', title: '차 없는 날 (CFD)' };
  if (wd && h >= 7.0 && h < 9.25) return { key: 'rush', title: '아침 출근 시간' };
  if (CITY_SCHED.dayMode === 1 && h >= 11.2 && h < 13.4) return { key: 'jumat', title: '금요일 예배' };
  if (wd && h >= 17.0 && h < 19.5) return { key: 'rush', title: '저녁 퇴근 시간' };
  return null;
};
const PHASE_COND_SVG = {
  rush: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.2 10.6v-2l1.6-3.1A1.2 1.2 0 0 1 4.9 4.8h6.2a1.2 1.2 0 0 1 1.1.7l1.6 3.1v2"/><path d="M2.2 10.6h11.6M4.2 10.6v1.8M11.8 10.6v1.8"/><circle cx="4.8" cy="8.4" r=".7" fill="currentColor" stroke="none"/><circle cx="11.2" cy="8.4" r=".7" fill="currentColor" stroke="none"/></svg>',
  cfd: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="4" cy="11.2" r="2.3"/><circle cx="12" cy="11.2" r="2.3"/><path d="M4 11.2 7 6.6h3.2l1.8 4.6M7 6.6l1.3 4.6M6 5h2.2"/></svg>',
  jumat: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11.8 10.5A4.9 4.9 0 0 1 6.1 3.1a5.3 5.3 0 1 0 5.7 7.4Z"/></svg>',
};
let _lastPhKey = '';
const updatePhaseUI = h => {
  const ph = phaseOf(h);
  const cond = phaseCondOf(h);
  const key = ph + '|' + (cond ? cond.key + ':' + cond.title : '');
  if (key === _lastPhKey) return;
  _lastPhKey = key;
  if (phaseTxtEl) phaseTxtEl.textContent = ph;
  else if (phaseEl) phaseEl.textContent = ph;
  if (phaseIconEl) {
    if (cond) {
      phaseIconEl.hidden = false;
      phaseIconEl.dataset.cond = cond.key;
      phaseIconEl.innerHTML = PHASE_COND_SVG[cond.key] || '';
      phaseEl?.setAttribute('title', `${ph} · ${cond.title}`);
    } else {
      phaseIconEl.hidden = true;
      delete phaseIconEl.dataset.cond;
      phaseIconEl.innerHTML = '';
      phaseEl?.removeAttribute('title');
    }
  }
};
timeEl.addEventListener('input', () => { ENV.realtime = false; $('#live')?.setAttribute('aria-pressed', 'false'); const prevH = Number.isFinite(ENV.hour) ? ENV.hour : 0; const nextH = +timeEl.value; const rawDh = (((nextH - prevH) % 24) + 24) % 24; const dh = Math.min(rawDh, 24 - rawDh); ENV.hour = nextH; if (dh >= 0.15 - 1e-9) CITY_SCHED.scrubBurst = 2.5; CITY_SCHED.update(ENV.hour); ctx.audio?.playUiTick?.('time', ENV.hour); });
$('#play').addEventListener('click', e => { ctx.audio?.playUiTick?.('btn'); ctx.state.PLAY = !ctx.state.PLAY; if (ctx.state.PLAY) { ENV.realtime = false; $('#live')?.setAttribute('aria-pressed', 'false'); } e.currentTarget.setAttribute('aria-pressed', ctx.state.PLAY); });
$('#live')?.addEventListener('click', e => { ctx.audio?.playUiTick?.('btn'); const on = !ENV.realtime; ENV.realtime = on; if (on) { ctx.state.PLAY = false; $('#play')?.setAttribute('aria-pressed', 'false'); ENV.hour = getWibHour(); timeEl.value = ENV.hour; } e.currentTarget.setAttribute('aria-pressed', on); });
$('#rl').addEventListener('click', () => { ctx.audio?.playUiTick?.('rot'); rotate(-1); }); $('#rr').addEventListener('click', () => { ctx.audio?.playUiTick?.('rot'); rotate(1); });
$('#zin').addEventListener('click', () => { ctx.audio?.playUiTick?.('zoom', 1); zoomAt(1.45, Math.max(1, innerWidth) / 2, Math.max(1, innerHeight) / 2); }); $('#zout').addEventListener('click', () => { ctx.audio?.playUiTick?.('zoom', -1); zoomAt(1 / 1.45, Math.max(1, innerWidth) / 2, Math.max(1, innerHeight) / 2); });
ctx.state.SRC_GOAL = 0;
$('#lbls').addEventListener('click', e => { ctx.audio?.playUiTick?.('btn'); LABELS_ON = !LABELS_ON; e.currentTarget.setAttribute('aria-pressed', LABELS_ON); });
const toggleWind = () => { ctx.audio?.playUiTick?.('btn'); if (!ctx.WIND) return; ctx.WIND.on = !ctx.WIND.on; safeSet('dio.wind', ctx.WIND.on ? '1' : '0'); $('#windb').setAttribute('aria-pressed', ctx.WIND.on); }; $('#windb').setAttribute('aria-pressed', String(safeGet('dio.wind') !== '0')); $('#windb').addEventListener('click', toggleWind);
$('#audiob')?.addEventListener('click', () => ctx.audio?.toggle?.());
addEventListener('keydown', e => { if (_isTxtIn(e.target)) return; if (e.key === 's' || e.key === 'S') ctx.audio?.toggle?.(); });
const CEL = { on: false, cur: 0, wipe: 0, dir: 1, t15: 0, loading: false };
let _celSeq = 0;
function syncCelUI(on) {
  const b = $('#celb'); if (b) b.setAttribute('aria-pressed', String(on));
  const l = $('#celLbl'); if (l) l.textContent = CEL.loading ? '불러오는 중…' : (on ? '일러스트' : '사실적');
}
async function setCel(on, inst = false) {
  on = !!on;
  const seq = ++_celSeq;
  if (on === CEL.on && !inst && !CEL.loading) return;
  if (on && !ctx.worldB) {
    CEL.loading = true;
    syncCelUI(true);
    try {
      await ensureWorldB();
    } catch (err) {
      console.error('[World B load failed]', err);
      if (seq !== _celSeq) return;
      CEL.loading = false;
      CEL.on = false;
      syncCelUI(false);
      return;
    }
    if (seq !== _celSeq) return;
    CEL.loading = false;
  } else if (!on) {
    CEL.loading = false;
  }
  CEL.on = on;
  safeSet('dio.cel', on ? '1' : '0');
  syncCelUI(on);
  if (inst || REDUCED || !ctx.worldB) {
    CEL.cur = on && ctx.worldB ? 1 : 0;
    CEL.wipe = 0;
    U.uCel.value = CEL.cur;
    if (ctx.worldB) animeWorld.swapTreeAtlas(on);
  } else {
    CEL.dir = on ? 1 : -1;
    CEL.wipe = 0.002;
  }
}
const _initCel = /[?&]cel=1\b/.test(location.search) || safeGet('dio.cel') === '1';
syncCelUI(_initCel);
if (_initCel) setCel(true, true);
const toggleCel = () => { const nx = !(CEL.loading ? true : CEL.on); ctx.audio?.playUiTick?.('cel', nx); setCel(nx); };
$('#celb').addEventListener('click', toggleCel);
addEventListener('keydown', e => { if (_isTxtIn(e.target)) return; if (e.key === 'c' || e.key === 'C') toggleCel(); });
if (!REDUCED) {
  const btns = [...document.querySelectorAll('.ui button:not(#schedBtn)')];
  const onDown = (e) => e.currentTarget.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(0.93)' }], { duration: 90, easing: 'cubic-bezier(0.2,0.8,0.2,1)', fill: 'forwards' });
  const onUp = (e) => e.currentTarget.animate?.([{ transform: 'scale(0.93)' }, { transform: 'scale(1)' }], { duration: 150, easing: 'cubic-bezier(0.2,1.2,0.4,1)', fill: 'forwards' });
  for (const b of btns) { b.addEventListener('pointerdown', onDown); b.addEventListener('pointerup', onUp); b.addEventListener('pointercancel', onUp); b.addEventListener('pointerleave', onUp); }
  ctx.resources.getScope('hud-panels').trackCleanup(() => {
    for (const b of btns) { b.removeEventListener('pointerdown', onDown); b.removeEventListener('pointerup', onUp); b.removeEventListener('pointercancel', onUp); b.removeEventListener('pointerleave', onUp); }
  });
}
if ($('#st')) $('#st').textContent = TREES.length.toLocaleString('id-ID'); if ($('#sp')) $('#sp').textContent = PEDS.length.toLocaleString('id-ID');
window.__jaksimJump = (x, z, zoom, yaw, proj = 0, hour = null) => {
  CAM.zoomTrack = null;
  CAM.vel.x = CAM.vel.z = CAM.vel.yaw = CAM.vel.lz = 0;
  CAM.goal.x = CAM.cur.x = x;
  CAM.goal.z = CAM.cur.z = z;
  if (Number.isFinite(zoom)) CAM.goal.zoom = CAM.cur.zoom = zoom;
  if (Number.isFinite(yaw)) CAM.goal.yaw = CAM.cur.yaw = yaw;
  setProj(proj ? 1 : 0);
  CAM.cur.proj = CAM.projLin = CAM.goal.proj;
  CAM.vel.proj = 0;
  if (hour !== null && Number.isFinite(hour)) {
    ENV.realtime = false;
    ENV.hour = hour;
    timeEl.value = hour;
    CITY_SCHED.update(ENV.hour);
  }
  clampT();
  applyCamera();
  return { x: CAM.cur.x, z: CAM.cur.z, zoom: CAM.cur.zoom, yaw: CAM.cur.yaw, hour: ENV.hour };
};
let _wireMat = null;
window.__jaksimRenderMode = (mode = 'normal') => {
  if (mode === 'clay') {
    GRAY.on = true; WIRE.on = false;
  } else if (mode === 'wireframe') {
    GRAY.on = false; WIRE.on = true;
  } else if (mode === 'clay_wire') {
    GRAY.on = true; WIRE.on = true;
  } else {
    GRAY.on = false; WIRE.on = false;
  }
  _applyQaOverride();
  _syncQaHud(false);
  return mode;
};
const _applyHashCam = () => {
  const raw = (location.hash || '').replace(/^#/, '');
  if (!raw) return;
  const hp = new URLSearchParams(raw);
  const camH = hp.get('cam');
  const tH = hp.get('t');
  const modeH = hp.get('mode');
  if (modeH) window.__jaksimRenderMode(modeH);
  const hourVal = tH !== null && Number.isFinite(+tH) ? +tH : null;
  if (camH) {
    const p = camH.split(',').map(Number);
    if (Number.isFinite(p[0]) && Number.isFinite(p[1])) {
      window.__jaksimJump(p[0], p[1], Number.isFinite(p[2]) ? p[2] : CAM.cur.zoom, Number.isFinite(p[3]) ? p[3] : CAM.cur.yaw, p[4] === 1 ? 1 : 0, hourVal);
    }
  } else if (hourVal !== null) {
    window.__jaksimJump(CAM.cur.x, CAM.cur.z, CAM.cur.zoom, CAM.cur.yaw, CAM.cur.proj > 0.5 ? 1 : 0, hourVal);
  }
};
addEventListener('hashchange', _applyHashCam);
_applyHashCam();

window.__inspectCitizen = (idOrPed, opts = null) => {
  let ent = null;
  if (idOrPed && typeof idOrPed === 'object') {
    ent = { kind: 'citizen', cid: Number.isFinite(idOrPed.citizenId) ? idOrPed.citizenId : -1, pedId: Number.isFinite(idOrPed.id) ? idOrPed.id : -1, ref: idOrPed };
  } else if (Number.isFinite(idOrPed) && idOrPed >= 0) {
    const id = Math.round(idOrPed);
    const probe = typeof window !== 'undefined' && typeof window.__getPedById === 'function' ? window.__getPedById(id) : null;
    if (probe && probe.citizenId === id) ent = { kind: 'citizen', cid: id, pedId: probe.id ?? -1, ref: probe };
    else if (ctx.citizenLedger && id < ctx.citizenLedger.count) ent = { kind: 'citizen', cid: id, pedId: ctx.citizenLedger.activeSlot?.[id] ?? -1, ref: null };
    else if (probe) ent = { kind: 'citizen', cid: probe.citizenId ?? -1, pedId: probe.id ?? id, ref: probe };
    else ent = { kind: 'citizen', cid: -1, pedId: id, ref: null };
  }
  if (!ent) return false;
  const live = _resolvePedRef(ent);
  if (!live && !(ent.cid >= 0 && ctx.citizenLedger && ent.cid < ctx.citizenLedger.count)) return false;
  ctx.state.pinnedF = -1; ctx.state.hoverF = -1; ctx.state.rawHoverF = -1; setOutline(-1);
  _hoverEntity = null; _pinnedEntity = ent;
  if (opts?.focus && _resolveEntityPos(ent, _entPos)) {
    CAM.goal.x = _entPos.x; CAM.goal.z = _entPos.z;
    if (CAM.goal.zoom < 8) CAM.goal.zoom = 10;
    clampT();
  }
  showEntityTip(ent, true);
  return true;
};
window.__inspectVehicle = (uidOrVeh, opts = null) => {
  let ent = null;
  if (uidOrVeh && typeof uidOrVeh === 'object') {
    ent = {
      kind: 'vehicle',
      uid: Number.isFinite(uidOrVeh.uid) ? uidOrVeh.uid : -1,
      vid: Number.isFinite(uidOrVeh._ledgerVid) ? uidOrVeh._ledgerVid : (Number.isFinite(uidOrVeh.vid) ? uidOrVeh.vid : -1),
      ref: Number.isFinite(uidOrVeh.uid) && 'type' in uidOrVeh ? uidOrVeh : null,
    };
  } else if (Number.isFinite(uidOrVeh) && uidOrVeh >= 0) {
    ent = { kind: 'vehicle', uid: Math.round(uidOrVeh), vid: -1, ref: null };
  }
  if (!ent) return false;
  const live = _resolveVehRef(ent);
  if (!live && !(ent.vid >= 0 && ctx.vehicleLedger)) return false;
  ctx.state.pinnedF = -1; ctx.state.hoverF = -1; ctx.state.rawHoverF = -1; setOutline(-1);
  _hoverEntity = null; _pinnedEntity = ent;
  if (opts?.focus && _resolveEntityPos(ent, _entPos)) {
    CAM.goal.x = _entPos.x; CAM.goal.z = _entPos.z;
    if (CAM.goal.zoom < 6) CAM.goal.zoom = 8;
    clampT();
  }
  showEntityTip(ent, true);
  return true;
};
window.__inspectBuilding = (osmIdOrFi, opts = null) => {
  let fi = -1;
  if (typeof osmIdOrFi === 'number' && Number.isFinite(osmIdOrFi) && osmIdOrFi >= 0 && osmIdOrFi < FT.length) {
    fi = Math.round(osmIdOrFi);
  } else if (osmIdOrFi != null) {
    const target = String(osmIdOrFi);
    fi = FT.findIndex(F => F?.rec?.id != null && String(F.rec.id) === target);
  }
  if (fi < 0) return -1;
  ctx.state.pinnedF = fi; ctx.state.tipF = -2; showTip(fi);
  if (!opts || opts.focus !== false) focusOn(fi);
  return fi;
};
window.__unpinInspector = () => unpin();
window.__quarantineTools = {
  list: () => _loadQuarantineQueue(),
  add: (id, meta = {}) => {
    const key = String(id || '').trim();
    if (!key) return false;
    const cur = _loadQuarantineQueue().filter(e => (typeof e === 'string' ? e : String(e?.id || '')) !== key);
    cur.push({ id: key, ...meta, reason: meta.reason || 'manual_api' });
    _saveQuarantineQueue(cur);
    return true;
  },
  remove: (id) => {
    const key = String(id || '').trim();
    const cur = _loadQuarantineQueue();
    const next = cur.filter(e => (typeof e === 'string' ? e : String(e?.id || '')) !== key);
    _saveQuarantineQueue(next);
    return next.length !== cur.length;
  },
  clear: () => { _qClearBoxes.length = 0; _saveQuarantineQueue([]); },
  addClearBox: (id, x0, z0, x1, z1, label = '', keepNamed = true) => {
    if (![x0, z0, x1, z1].every(Number.isFinite) || x1 <= x0 || z1 <= z0) return false;
    _qClearBoxes.push({ id: String(id || `box_${_qClearBoxes.length + 1}`), label, bbox: [x0, z0, x1, z1], keepNamed, enabled: true });
    return true;
  },
  exportManifest: () => _buildMergedSuppressManifest(),
  copyJson: () => _copyManifestJson(null),
};

  Object.assign(ctx, {
    CAM, CEL, D, MOUSE, OL, PITCH, _tgtV, applyCamera, clockEl, drawMini, fmt, focus, groundAt, groundPlane, ndc, phaseEl, phaseOf, project, ptrs, ray, rebuildPickIndex, resolveHover, setCel, setOutline, setProj, showTip, stepOutline, timeEl, tip, tipwrap, toggleCel, toggleGray, toggleWireframe, unpin, updateHUD, updateLabels, updatePhaseUI, viewH
  });
}
