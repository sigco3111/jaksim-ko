/**
 * Runtime Multi-Source Spatial & Semantic World Intelligence (`src/sim/spatial/sim-semantics-runtime.js`).
 *
 * Loads the offline-compiled multi-source semantic atlas (`public/compiled/sim-semantics.json`:
 * Overture Places + Overture Building Enrichment + Official DKI Jakarta RDTR Zoning + OSM) via
 * `assetManager` (non-blocking) with built-in deterministic Gambir verified fallback so Frame 1
 * never stalls and headless Node tests can hydrate synchronously.
 *
 * Evidence Priority Stack:
 *   1. Verified Compound / Landmark Layer 0
 *   2. Official DKI Jakarta RDTR Zoning (`rdtrGrid`)
 *   3. Overture Places & Enriched Buildings (`pois`, `buildingsById`)
 *   4. OSM tags + Jakarta regional priors
 *
 * Pure ES Module — Zero Three.js, fully deterministic, zero hot-loop allocations.
 */

const ROLE_NAMES = Object.freeze([
  'office',  // 0
  'retail',  // 1
  'dining',  // 2
  'transit', // 3
  'civic',   // 4
  'park',    // 5
  'school',  // 6
  'hotel',   // 7
  'health',  // 8
  'home',    // 9
]);

const ROLE_HOURS = Object.freeze([
  [7.5, 18.5], // 0 office
  [9.5, 22.0], // 1 retail
  [7.0, 22.5], // 2 dining
  [5.0, 23.5], // 3 transit
  [7.0, 20.5], // 4 civic
  [5.5, 21.0], // 5 park
  [6.5, 15.5], // 6 school
  [0.0, 24.0], // 7 hotel
  [0.0, 24.0], // 8 health
  [0.0, 24.0], // 9 home
]);

/* Built-in synchronous verified Gambir fallback anchors before async JSON finishes streaming */
const GAMBIR_CORE_FALLBACK_POIS = Object.freeze([
  [338.0, -977.5, 3, 5.0, 23.5, 1.8, 1.9, 'Stasiun Gambir (Pintu Utara)', 3],
  [382.0, -825.5, 3, 5.0, 23.5, 1.6, 1.8, 'Stasiun Gambir (Akses Timur)', 3],
  [335.0, -545.5, 3, 5.0, 23.5, 1.7, 1.8, 'Stasiun Gambir (Pintu Selatan)', 3],
  [312.0, -726.0, 2, 7.0, 22.5, 1.1, 1.5, 'KFC Stasiun Gambir', 3],
  [-42.0, -775.0, 5, 5.5, 21.0, 0.9, 1.5, 'Monumen Nasional (Monas)', 3],
  [92.0,  -338.0, 4, 7.5, 18.0, 1.2, 1.3, 'Balai Kota DKI Jakarta', 3],
  [425.0, -1410.0, 4, 4.5, 21.5, 1.3, 1.6, 'Masjid Istiqlal', 3],
  [590.0, -1545.0, 4, 6.0, 20.5, 1.1, 1.4, 'Gereja Katedral Jakarta', 3],
  [-185.0, -336.0, 4, 8.0, 19.0, 1.1, 1.3, 'Perpustakaan Nasional RI', 3],
]);

export function isVenueOpenAtHour(openH, closeH, hour) {
  const h = ((Number.isFinite(hour) ? hour : 12) % 24 + 24) % 24;
  if (openH <= 0 && closeH >= 24) return true;
  if (openH <= closeH) return h >= openH && h <= closeH;
  return h >= openH || h <= closeH;
}

export function createSimSemanticsRuntime(initialData = null) {
  let cellSize = 256;
  let rdtrGrid = null;
  let buildingsById = null;
  let pois = [];
  const poiGrid = new Map();
  let hydratedFromCompiled = false;
  let loadStarted = false;

  const _queryTmp = {
    role: 'office',
    roleCode: 0,
    openH: 7.5,
    closeH: 18.5,
    isOpen: true,
    name: '',
    subzona: '',
    provenance: 'prior',
  };

  function _indexPois(list) {
    poiGrid.clear();
    pois = list;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const gx = Math.floor(p[0] / cellSize);
      const gz = Math.floor(p[1] / cellSize);
      const ck = ((gx + 2048) << 12) | (gz + 2048);
      let bucket = poiGrid.get(ck);
      if (!bucket) { bucket = []; poiGrid.set(ck, bucket); }
      bucket.push(p);
    }
  }

  function hydrate(data) {
    if (!data || typeof data !== 'object') return false;
    cellSize = data.meta?.cellSizeM || 256;
    rdtrGrid = data.rdtrGrid || null;
    buildingsById = data.buildingsById || null;
    const merged = Array.isArray(data.pois) ? data.pois.concat(GAMBIR_CORE_FALLBACK_POIS) : GAMBIR_CORE_FALLBACK_POIS.slice();
    _indexPois(merged);
    hydratedFromCompiled = Boolean(data.pois && data.pois.length > 0);
    return true;
  }

  // Always seed with verified Gambir fallback immediately (zero blank cold start)
  _indexPois(GAMBIR_CORE_FALLBACK_POIS.slice());
  if (initialData) hydrate(initialData);

  /** Non-blocking browser loader routed through `assetManager` content-addressed manifest URLs. */
  function loadAsync(ctx = null, logicalPath = 'compiled/sim-semantics.json') {
    if (loadStarted || hydratedFromCompiled || typeof fetch !== 'function') return null;
    loadStarted = true;
    const am = ctx?.assetManager;
    const ready = (am && am.manifestPromise && typeof am.manifestPromise.then === 'function')
      ? am.manifestPromise.catch(() => null)
      : Promise.resolve();
    return ready.then(() => {
      const url = (am && typeof am.resolveUrl === 'function')
        ? am.resolveUrl(logicalPath)
        : `${import.meta.env?.BASE_URL || '/'}${logicalPath.replace(/^\/+/, '')}`;
      return fetch(url).then((r) => (r && r.ok ? r.json() : null)).catch(() => null);
    }).then((json) => {
      if (json) hydrate(json);
      return hydratedFromCompiled;
    });
  }

  function queryRdtrCell(x, z) {
    if (!rdtrGrid) return null;
    const gx = Math.floor(x / cellSize);
    const gz = Math.floor(z / cellSize);
    return rdtrGrid[`${gx},${gz}`] || null;
  }

  function findNearestPoi(x, z, maxDistM = 48, roleFilter = -1) {
    const radCells = Math.max(1, Math.ceil(maxDistM / cellSize));
    const gx0 = Math.floor(x / cellSize);
    const gz0 = Math.floor(z / cellSize);
    let best = null, bestD2 = maxDistM * maxDistM;
    for (let dx = -radCells; dx <= radCells; dx++) {
      for (let dz = -radCells; dz <= radCells; dz++) {
        const bucket = poiGrid.get(((gx0 + dx + 2048) << 12) | (gz0 + dz + 2048));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const p = bucket[i];
          if (roleFilter >= 0 && p[2] !== roleFilter) continue;
          const ddx = p[0] - x, ddz = p[1] - z;
          const d2 = ddx * ddx + ddz * ddz;
          if (d2 < bestD2) { bestD2 = d2; best = p; }
        }
      }
    }
    return best;
  }

  /**
   * Resolve fused building semantics following strict evidence priority:
   *   Overture building ID -> nearest Overture POI (`<= 34 m`) -> Official DKI RDTR subzona -> null.
   */
  function queryBuildingSemantics(x, z, osmId = null, hour = 12, out = null) {
    const res = out || _queryTmp;
    if (osmId && buildingsById && buildingsById[osmId]) {
      const b = buildingsById[osmId];
      const rc = b[0] | 0;
      res.roleCode = rc;
      res.role = ROLE_NAMES[rc] || 'office';
      res.openH = b[1];
      res.closeH = b[2];
      res.isOpen = isVenueOpenAtHour(b[1], b[2], hour);
      res.name = b[3] || '';
      res.subzona = '';
      res.provenance = 'overture_verified';
      return res;
    }
    const poi = findNearestPoi(x, z, 34, -1);
    if (poi) {
      const rc = poi[2] | 0;
      res.roleCode = rc;
      res.role = ROLE_NAMES[rc] || 'retail';
      res.openH = poi[3];
      res.closeH = poi[4];
      res.isOpen = isVenueOpenAtHour(poi[3], poi[4], hour);
      res.name = poi[7] || '';
      res.subzona = '';
      res.provenance = poi[8] === 3 ? 'compound_verified' : 'overture_verified';
      return res;
    }
    const rd = queryRdtrCell(x, z);
    if (rd) {
      const rc = rd[0] | 0;
      const hrs = ROLE_HOURS[rc] || ROLE_HOURS[0];
      res.roleCode = rc;
      res.role = ROLE_NAMES[rc] || 'office';
      res.openH = hrs[0];
      res.closeH = hrs[1];
      res.isOpen = isVenueOpenAtHour(hrs[0], hrs[1], hour);
      res.name = '';
      res.subzona = rd[2] || '';
      res.provenance = 'rdtr_zoned';
      return res;
    }
    return null;
  }

  /**
   * Pick a real currently-open Overture/Compound parking attractor near `(x, z)` for arriving vehicles.
   */
  function findParkingTargetForArea(x, z, vehType, hour = 12, seed = 0) {
    const gx0 = Math.floor(x / cellSize);
    const gz0 = Math.floor(z / cellSize);
    let best = null;
    let bestScore = -1;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const bucket = poiGrid.get(((gx0 + dx + 2048) << 12) | (gz0 + dz + 2048));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const p = bucket[i];
          if (!isVenueOpenAtHour(p[3], p[4], hour)) continue;
          const d = Math.hypot(p[0] - x, p[1] - z);
          if (d < 20 || d > 360) continue;
          // Deterministic per-vehicle variety so cars distribute across open venues & gates
          const jitter = 0.75 + ((((seed * 2654435761 + i * 374761393) >>> 0) % 100) / 200);
          const score = (p[5] * jitter) / (1 + d * 0.006);
          if (score > bestScore) { bestScore = score; best = p; }
        }
      }
    }
    return best ? { x: best[0], z: best[1], role: ROLE_NAMES[best[2]] || 'retail', name: best[7], provenance: best[8] === 3 ? 'compound_verified' : 'overture_verified' } : null;
  }

  return {
    hydrate,
    loadAsync,
    queryRdtrCell,
    findNearestPoi,
    queryBuildingSemantics,
    findParkingTargetForArea,
    getStats: () => ({
      hydratedFromCompiled,
      poiCount: pois.length,
      rdtrCells: rdtrGrid ? Object.keys(rdtrGrid).length : 0,
      buildingsEnriched: buildingsById ? Object.keys(buildingsById).length : 0,
    }),
  };
}
