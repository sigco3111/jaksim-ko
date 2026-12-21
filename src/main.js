import { createRegionActivation } from './world/buildings/architecture-lod.js';
import * as THREE from 'three';
import './styles/main.css';

/* Runtime creator signature (0xNihilist) */
export const JAKSIM_META = Object.freeze({
  project: 'JakSim',
  version: '2.0.0',
  creator: '0xNihilist',
  handle: '0xnihilist',
  license: 'MIT',
  repo: 'https://github.com/alexandephilia/JakSim',
});
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const key = 'jaksim_preload_reload_at';
      const now = Date.now();
      const last = Number(sessionStorage.getItem(key) || 0);
      if (now - last < 60_000) return;
      sessionStorage.setItem(key, String(now));
      event.preventDefault();
      location.reload();
    } catch (_) {}
  });
  Object.defineProperty(window, '__jaksim', { value: JAKSIM_META, enumerable: true, configurable: false, writable: false });
  if (typeof console !== 'undefined' && console.info) {
    console.info(
      '%c JAKSIM %c Jakarta 3D Diorama · Created by 0xNihilist ',
      'background:#52a67f;color:#0e120f;font-weight:700;padding:2px 6px;border-radius:3px 0 0 3px;',
      'background:#141816;color:#8bc7aa;font-weight:500;padding:2px 8px;border-radius:0 3px 3px 0;'
    );
  }
}
import { createDistrictHydrator } from './world/landmarks/district-hydrator.js';
import { createPredictiveWorldStreamer, SPATIAL_REGIONS } from './core/world-streamer.js';
import { createBackgroundLoadingPipeline } from './core/background-loader.js';
import { initDom } from './core/dom.js';
import { beginBoot, releaseBoot, resetBootGuard, createBootLog, readBootLog, BOOT_LOG_KEY, crashGuardApplies } from './core/boot-guard.js';
import { initOsmData } from './data/osm-runtime.js';
import { assetManager } from './core/asset-manager.js';
import { disposeDerivedBakeWorker } from './core/derived-bake-runner.js';
import { initMath } from './core/math.js';
import { initRenderer } from './engine/renderer.js';
import { initBuildingMat } from './world/buildings/building-mat.js';
import { initFacadeModules } from './world/buildings/facade-modules.js';
import { loadParcelAssets } from './world/buildings/parcel-loader.js';
import { initGround } from './world/ground.js';
import { initRoads } from './world/roads.js';
import { initOsmBuildings } from './world/buildings/osm-buildings.js';
import { initLandmarkToolkit } from './world/landmarks/toolkit.js';
import { buildMahkamahAgung } from './world/landmarks/mahkamah-agung.js';
import { initIstanaMA } from './world/landmarks/istana-ma.js';
import { initKatedralIstiqlalHI } from './world/landmarks/katedral-istiqlal-hi.js';
import { initBantengWave1 } from './world/landmarks/banteng-wave1.js';
import { initSharedLandmarkPalette } from './world/landmarks/shared-palette.js';
import { initMonasHeroCore, initMonasHIPlazas } from './world/landmarks/monas-hi-plazas.js';
import { initAplJpo } from './world/streetscape/apl-jpo.js';
import { initTubunPublic } from './world/streetscape/ks-tubun-public.js';
import { initVegetationAndBakes } from './world/vegetation/trees-wind-bakes.js';
import { initTraffic } from './sim/traffic.js';
import { createWorldContext } from './sim/world-context.js';
import { initStreetFurniture } from './world/streetscape/street-furniture.js';
import { initSurfaceMaps } from './data/surf-loader.js';
import { initTransitDecor } from './world/streetscape/transit-decor.js';
import { initTrainsPedsLife } from './sim/trains-peds-life.js';
import { initCloudsAviationPrecip } from './atmosphere/clouds-aviation-precip.js';
import { initSkyWeather } from './atmosphere/sky-weather.js';
import { initPostPipeline } from './post/pipeline.js';
import { initCameraPickingHud } from './ui/camera-picking-hud.js';
import { initShadowsWindAQ } from './loop/shadows-wind-aq.js';
import { initAudio } from './audio/audio-engine.js';
import { initFrameLoop } from './loop/frame-loop.js';
import { initDisasters } from './disaster/runtime.js';
import { createTileDecodePool, loadPrebakedAssets } from './core/compiled-loader.js';
import { createResourceRegistry } from './core/resource-registry.js';
import { createTileStreamManager } from './world/tile-stream-manager.js';
import { createGeometryColdStore } from './world/geometry-cold-store.js';
import { createGiantMeshSplitter } from './world/spatial-split.js';

// css-ok: main.css sudah terpasang (import di atas dievaluasi lebih dulu); fonts-ok: font loader siap atau timeout 1,2 dtk
document.documentElement.classList.add('css-ok');
{
  const lt = window.__longTasks = {
    count: 0, totalMs: 0, maxMs: 0,
    duringBootCount: 0, duringBootMaxMs: 0,
    afterBootCount: 0, afterBootMaxMs: 0,
    bootDoneAt: 0,
  };
  try {
    if (typeof PerformanceObserver !== 'undefined') {
      const po = new PerformanceObserver(list => {
        for (const e of list.getEntries()) {
          const d = e.duration || 0;
          lt.count++;
          lt.totalMs += d;
          if (d > lt.maxMs) lt.maxMs = +d.toFixed(1);
          if (!lt.bootDoneAt || e.startTime <= lt.bootDoneAt) {
            lt.duringBootCount++;
            if (d > lt.duringBootMaxMs) lt.duringBootMaxMs = +d.toFixed(1);
          } else {
            lt.afterBootCount++;
            if (d > lt.afterBootMaxMs) lt.afterBootMaxMs = +d.toFixed(1);
          }
        }
      });
      po.observe({ type: 'longtask', buffered: true });
    }
  } catch (_) {}
}
{
  const root = document.documentElement, ok = () => root.classList.add('fonts-ok');
  const t = setTimeout(ok, 1200);
  const gate = () => {
    const f = document.fonts;
    (f && f.load ? Promise.all([f.load('400 48px "Bricolage Grotesque"'), f.load('780 48px "Bricolage Grotesque"')]) : Promise.resolve())
      .catch(() => {}).then(() => { clearTimeout(t); ok(); });
  };
  // aktifkan stylesheet Google Fonts (non-blocking, tanpa inline onload karena CSP), baru tunggu fontnya
  const g = document.getElementById('gfonts');
  if (!g) gate();
  else if (g.sheet) { g.media = 'all'; gate(); }
  else g.addEventListener('load', () => { g.media = 'all'; gate(); }, { once: true });
}

function _bootGuardGate() {
  const qs = new URLSearchParams(location.search);
  let store = null;
  try { store = window.localStorage; } catch (_) {}
  if (!store) return true;
  if (qs.has('diag')) {
    document.getElementById('loader')?.remove();
    const el = document.getElementById('err');
    if (el) {
      el.style.display = 'block';
      el.style.whiteSpace = 'pre-wrap';
      el.style.top = 'calc(16px + env(safe-area-inset-top,0px))';
      el.style.overflow = 'auto';
      const now = Date.now();
      const rows = readBootLog(store).map(e => `${Math.round((now - e.t) / 60000)} min lalu  ${e.q || '/'}  ${e.action}\n  profil ${e.prof}  step terakhir: ${e.step} @${Math.round((e.ms || 0) / 1000)}s\n  ${e.maxHeapMiB ? 'JS heap terakhir ' + e.heapMiB + ' MiB, sampel tertinggi ' + e.maxHeapMiB + ' MiB (' + e.maxHeapStep + ')\n  ' : ''}${(e.ev || []).join(' ') || '(tanpa event: tab mati tanpa pagehide)'}`);
      el.textContent = 'JakSim diag (screenshot ini)\n' + navigator.userAgent + '\nguard: ' + (store.getItem('jaksim_boot_guard') || '-') + '\n\n' + (rows.join('\n\n') || 'belum ada log boot');
    }
    if (qs.get('diag') === 'clear') { try { store.removeItem(BOOT_LOG_KEY); resetBootGuard(store); } catch (_) {} }
    return false;
  }
  if (qs.has('bootguard')) {
    resetBootGuard(store);
    const u = new URL(location.href); u.searchParams.delete('bootguard');
    history.replaceState(null, '', u);
  }
  const guarded = crashGuardApplies({ ua: navigator.userAgent, platform: navigator.platform, maxTouchPoints: navigator.maxTouchPoints });
  if (!guarded) resetBootGuard(store);
  const g = guarded ? beginBoot(store, Date.now(), { alreadyLite: (qs.get('mobile') || '').toLowerCase() === 'lite' }) : { action: 'boot', crashes: 0 };
  if (g.action === 'lite') {
    const u = new URL(location.href); u.searchParams.set('mobile', 'lite');
    location.replace(u.toString());
    return false;
  }
  if (g.action === 'stop') {
    document.getElementById('loader')?.remove();
    const el = document.getElementById('err');
    if (el) {
      el.style.display = 'block';
      el.textContent = '메모리가 부족해 브라우저가 이 탭을 ' + g.crashes + '번 연속 닫았습니다. 자동 재실행을 중단했습니다. ';
      const a = document.createElement('a');
      const u = new URL(location.href); u.searchParams.set('bootguard', 'reset'); u.searchParams.set('mobile', 'lite');
      a.href = u.toString(); a.textContent = '다시 시도 (가벼운 모드)'; a.style.color = 'inherit';
      el.appendChild(a);
    }
    return false;
  }
  const t0 = performance.now();
  const log = createBootLog(store, { t: Date.now(), q: location.search, action: g.action + (g.crashes ? ` (crash sebelumnya ${g.crashes})` : ''), prof: '' });
  window.__bootLog = log;
  /* Leaving the page (reload, navigation, closing) is never a crash, before or after hydration. A jetsam/OOM kill
     fires no pagehide, so this listener stays for the whole session without hiding real crashes. */
  const onHide = () => { log.event('pagehide', performance.now() - t0); if (guarded) releaseBoot(store, Date.now()); };
  addEventListener('pagehide', onHide);
  document.addEventListener('webglcontextlost', () => log.event('ctxlost', performance.now() - t0), true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) log.event('hidden', performance.now() - t0); }, true);
  window.__bootGuardDone = () => {
    log.event('hydrated', performance.now() - t0);
    /* Crashes shortly after hydration (lazy regions, first frames) still count; only a stable session clears them. */
    if (guarded) setTimeout(() => resetBootGuard(store), 60000);
  };
  window.__bootGuardFail = () => { removeEventListener('pagehide', onHide); if (guarded) releaseBoot(store, Date.now()); };
  return true;
}

async function boot() {
  if (!_bootGuardGate()) return;
  const _tBoot0 = performance.now();
  const _prof = [];
  const _heapDeltas = [];
  const step = async (name, fn) => {
    const h0 = performance.memory?.usedJSHeapSize || 0;
    const t0 = performance.now();
    const res = await fn();
    const h1 = performance.memory?.usedJSHeapSize || 0;
    _prof.push([name, Math.round(performance.now() - t0)]);
    window.__bootLog?.step(name, performance.now() - _tBoot0, h1);
    if (h0 && h1) _heapDeltas.push([name, +((h1 - h0) / 1048576).toFixed(1), +(h1 / 1048576).toFixed(1)]);
    return res;
  };
  const ctx = {
    state: { hydrationDone: false, presentationReady: false, _loopFaultCount: 0 },
    worldContext: createWorldContext({ hour: 9.0, dayMode: 'work' }),
    resources: createResourceRegistry(),
    assetManager,
    _bootCleanups: [],
    /* Boot scratch no deferred (west/south) region reads: mobile frees it at hydration instead of waiting for both regions. */
    _bootCleanupsEarly: [],
    worldB: null,
    worldBPromise: null,
    // volCloudMat uses analytic C1 _vn3() and never samples uNoise3D — skip wasted 1M-hash CPU 3D texture build at boot
    cloudNoise3D: null,
    WORLD_ANCHORS: { seats: [], crosswalks: [], sidewalks: [], halteDecks: [], pklSpots: [] },
    _pedY: new THREE.Vector3(0, 1, 0),
    VEH: [], PEDS: [], EDGES: [], TRAINS: [], STOPS: [], VMESH: {}, TRAIN_MESHES: [],
    AVIATION_MESHES: [], REAL_JETS: [],
  };

  await step('dom', () => initDom(ctx));
  const _baseUrl = import.meta.env?.BASE_URL || './';
  await step('assetManifest', () => assetManager.init(_baseUrl));
  if (typeof window !== 'undefined') {
    window.__openAssetDiagnostics = () => import('./ui/asset-diagnostics.js').then(m => m.mountAssetDiagnostics(ctx));
    if (new URLSearchParams(location.search).has('assetDebug')) {
      import('./ui/asset-diagnostics.js').then(m => m.mountAssetDiagnostics(ctx)).catch(() => {});
    }
  }
  const loaderPipeline = createBackgroundLoadingPipeline({
    onProgress: (label, progress) => ctx.applyLoaderDom?.(label, progress),
    isPointerBusy: () => !!(ctx.ptrs && ctx.ptrs.size > 0),
    isCameraMoving: () => {
      const cam = ctx.CAM;
      return !!(cam && (Math.hypot(cam.vel.x, cam.vel.z) > 12 || Math.abs(cam.vel.lz) > 0.08));
    },
  });
  ctx.loaderPipeline = loaderPipeline;
  window.__loadTelemetry = () => loaderPipeline.getTelemetry();
  ctx.resources.createScope('bg-loader').trackCleanup(() => loaderPipeline.dispose());

  const mLite = !!ctx.CFG?.mobileLite;
  { const C = ctx.CFG || {}; window.__bootLog?.event(`cfg:${C.profile || '?'} ${C.memLean ? 'lean' : 'std'} dpr${(C.dpr || 0).toFixed(2)} msaa${C.msaa}`, performance.now() - _tBoot0); }
  const onAssetMetric = (url, m) => {
    loaderPipeline.recordAsset(url, m);
    if (m) {
      assetManager.recordTransfer(url, {
        bytes: m.bytes || 0,
        source: m.cacheHit ? 'l3' : 'network',
        deduped: !!m.deduped,
        corruptEvicted: !!m.corruptEvicted,
      });
    }
  };
  ctx.tileDecodePool = createTileDecodePool(mLite ? 1 : 2, { onMetric: onAssetMetric });
  ctx.resources.createScope('core').trackCleanup(() => {
    ctx.tileDecodePool?.dispose?.();
    disposeDerivedBakeWorker();
  });
  const prebakedOpts = {
    mobileLite: mLite,
    mobileShader: !!ctx.CFG?.mobileShader,
    bakeDownsample: ctx.CFG?.bakeDownsample || 1,
    onMetric: onAssetMetric,
  };
  if (mLite) {
    // Sequential mobile boot: never overlap 16MB jakpus.json decode with 37MB core-bakes gunzip!
    loaderPipeline.beginStage('osm_fetch_decode');
    await step('osmData', () => initOsmData(ctx));
    loaderPipeline.completeStage('osm_fetch_decode');

    loaderPipeline.beginStage('prebaked_assets');
    ctx.PREBAKED = await step('prebaked', () => loadPrebakedAssets(import.meta.env?.BASE_URL || './', ctx.tileDecodePool, prebakedOpts));
    loaderPipeline.completeStage('prebaked_assets');

    loaderPipeline.beginStage('parcel_assets');
    ctx.PARCEL_ASSETS_PROMISE = loadParcelAssets(import.meta.env?.BASE_URL || './', ctx.tileDecodePool);
  } else {
    const baseUrl = import.meta.env?.BASE_URL || './';
    loaderPipeline.beginStage('osm_fetch_decode');
    const prebakedPromise = loadPrebakedAssets(baseUrl, ctx.tileDecodePool, prebakedOpts).then(res => {
      loaderPipeline.completeStage('prebaked_assets');
      return res;
    });
    ctx.PARCEL_ASSETS_PROMISE = loadParcelAssets(baseUrl, ctx.tileDecodePool).then(res => {
      loaderPipeline.completeStage('parcel_assets');
      return res;
    });
    await step('osmData', () => initOsmData(ctx));
    loaderPipeline.completeStage('osm_fetch_decode');
    loaderPipeline.beginStage('prebaked_assets');
    ctx.PREBAKED = await prebakedPromise;
  }
  await step('math', () => initMath(ctx));
  await step('renderer', () => initRenderer(ctx));
  ctx.tileStream = createTileStreamManager(ctx);
  {
    // Bounded residency for static merged geometry (`?cold=0` keeps everything resident, for comparison).
    if (new URLSearchParams(location.search).get('cold') !== '0') {
      ctx.coldStore = createGeometryColdStore(ctx, { gpuBudgetBytes: (ctx.CFG.memLean ? 96 : ctx.CFG.mobileLite ? 140 : 896) * 1048576 });
      if (ctx.coldStore) { ctx.resources.createScope('cold-store').trackCleanup(() => ctx.coldStore.dispose()); window.__coldStore = ctx.coldStore; }
    }
  }
  await step('buildingMat', () => initBuildingMat(ctx));
  await step('facadeModules', () => initFacadeModules(ctx));
  loaderPipeline.beginStage('ground_terrain');
  await step('ground', () => initGround(ctx));
  loaderPipeline.completeStage('ground_terrain');

  loaderPipeline.beginStage('roads_rail');
  await step('roads', () => initRoads(ctx));
  loaderPipeline.completeStage('roads_rail');

  await step('parcelStore', async () => {
    const pa = await ctx.PARCEL_ASSETS_PROMISE;
    if (pa?.store) ctx.PARCEL_STORE = pa.store;
    ctx.PARCEL_ASSETS = pa || null;
    loaderPipeline.completeStage('parcel_assets');
  });

  loaderPipeline.beginStage('osm_buildings');
  await step('osmBuildings', () => initOsmBuildings(ctx));
  loaderPipeline.completeStage('osm_buildings');

  loaderPipeline.beginStage('landmarks_core');
  await step('landmarkToolkit', () => initLandmarkToolkit(ctx));
  await step('coreLandmarks', () => {
    /* Build 100% of Monas Hero Core + Istana + Katedral + Istiqlal + Banteng + Bundaran HI Plaza in Stage 0
       so Tugu Monas 132m, Silang Monas, Reflecting Pools, Istiqlal Minaret/Dome & HI appear INSTANTLY on Frame 1! */
    initIstanaMA(ctx);
    initBantengWave1(ctx);
    buildMahkamahAgung(ctx); // uses the shared architectural glass initialized above
    initSharedLandmarkPalette(ctx);
    initKatedralIstiqlalHI(ctx);
    initMonasHeroCore(ctx);
    if (ctx.LMK?.bins?.size) ctx.LMK.flush();
    ctx.flushSignAtlas?.();
  });
  loaderPipeline.completeStage('landmarks_core');

  loaderPipeline.beginStage('vegetation_bakes');
  await step('vegAndBakes', () => initVegetationAndBakes(ctx));
  if (ctx.renderBackend.native) {
    ctx.renderBackend.captureSurface({
      env: ctx.U.uEnvSdfTex?.value?.image,
      lu: ctx.U.uLUTex?.value?.image,
    });
  }
  loaderPipeline.completeStage('vegetation_bakes');
  if (ctx.PREBAKED) {
    ctx.PREBAKED.cityBakes = null;
    ctx.PREBAKED.pbr = null;
    ctx.PREBAKED.wind = null;
  }
  loaderPipeline.beginStage('traffic_graph');
  await step('traffic', () => initTraffic(ctx));
  loaderPipeline.completeStage('traffic_graph');

  loaderPipeline.beginStage('surface_maps');
  await step('surfaceMaps', () => initSurfaceMaps(ctx));
  loaderPipeline.completeStage('surface_maps');
  ctx.PREBAKED = null;

  loaderPipeline.beginStage('atmosphere_sky_post');
  await step('cloudsAviation', () => initCloudsAviationPrecip(ctx));
  await step('skyWeather', () => initSkyWeather(ctx));
  await step('postPipeline', () => initPostPipeline(ctx));
  await step('cameraHud', () => initCameraPickingHud(ctx));
  await step('audio', () => initAudio(ctx));
  await step('shadowsWindAQ', () => initShadowsWindAQ(ctx));
  loaderPipeline.completeStage('atmosphere_sky_post');

  loaderPipeline.beginStage('scene_setup_cold');
  // Split city-spanning merged meshes into cullable cells while their vertex data is still on the CPU (`?nosplit` disables).
  if (!/[?&]nosplit/.test(location.search)) ctx.giantSplitter = createGiantMeshSplitter(ctx, { cell: 1680 });
  ctx.giantSplitter?.run();
  ctx.coldStore?.scan();
  initDisasters(ctx);
  await step('frameLoop', () => initFrameLoop(ctx));

  const totalMs = Math.round(performance.now() - _tBoot0);
  window.__bootProfile = {
    totalMs,
    hydratedMs: null,
    steps: _prof,
    top: _prof.slice().sort((a, b) => b[1] - a[1]).slice(0, 12),
    heapDeltas: _heapDeltas,
    vegProf: window.__vegProf,
    flProf: window.__flProf,
  };
  const _publishBootDataset = (withTriAudit = false) => {
    try {
      const mem = performance.memory;
      const topTime = _prof.slice().sort((a, b) => b[1] - a[1]).slice(0, 10);
      const topHeap = _heapDeltas.slice().sort((a, b) => b[1] - a[1]).slice(0, 12);
      let triTop = null, cpuGeoTop = null;
      if (withTriAudit && ctx.scene) {
        const byKey = new Map();
        const byCpu = new Map();
        const seenGeo = new Set();
        let cpuGeoBytes = 0;
        ctx.scene.traverse(o => {
          if (!o.isMesh || !o.geometry) return;
          const g = o.geometry;
          const mat = Array.isArray(o.material) ? o.material[0] : o.material;
          const key = (o.userData?.unit || o.userData?.kind || mat?.userData?.patchKey || mat?.customProgramCacheKey?.() || o.name || mat?.type || 'mesh');
          if (!seenGeo.has(g.uuid)) {
            seenGeo.add(g.uuid);
            let gb = 0;
            for (const k in g.attributes) { const a = g.attributes[k]; if (a?.array?.byteLength) gb += a.array.byteLength; }
            if (g.index?.array?.byteLength) gb += g.index.array.byteLength;
            if (gb > 0) { cpuGeoBytes += gb; byCpu.set(key, (byCpu.get(key) || 0) + gb); }
          }
          if (!o.visible) return;
          const baseTris = g.index ? (g.index.count / 3) : ((g.attributes.position?.count || 0) / 3);
          const mult = o.isInstancedMesh ? (o.count || 0) : 1;
          const t = Math.round(baseTris * mult);
          if (t < 1000) return;
          byKey.set(key, (byKey.get(key) || 0) + t);
        });
        triTop = [...byKey.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
        cpuGeoTop = [...byCpu.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => [k, +(v / 1048576).toFixed(1)]);
        cpuGeoTop.push(['_uniqueCpuGeoMB', +(cpuGeoBytes / 1048576).toFixed(1)]);
      }
      document.documentElement.dataset.boot = JSON.stringify({
        totalMs,
        hydratedMs: window.__bootProfile.hydratedMs,
        heapStartMB: _heapDeltas[0] ? +(_heapDeltas[0][2] - _heapDeltas[0][1]).toFixed(1) : null,
        heapUsedMB: mem ? +(mem.usedJSHeapSize / 1048576).toFixed(1) : null,
        heapTotalMB: mem ? +(mem.totalJSHeapSize / 1048576).toFixed(1) : null,
        heapLimitMB: mem ? +(mem.jsHeapSizeLimit / 1048576).toFixed(1) : null,
        topTime,
        topHeap,
        triTop,
        cpuGeoTop,
      });
    } catch (_) {}
  };
  _publishBootDataset(false);

  // Stage 1: Background-capable, render-independent hydration.
  // While the opaque loader covers Stage-1 (`!hydrationDone`), yield via fast macrotasks instead of waiting
  // for 16-50ms rAF ticks; once live interactive streaming starts, yield to real rAF frames during pan/zoom!
  const yieldBoot = () => loaderPipeline.yieldTask({ interactive: false });
  const yieldFrame = () => (ctx.state.stage1Active ? yieldBoot() : loaderPipeline.yieldTask({ interactive: true, preferRaf: true }));
  let _sliceYieldCnt = 0;
  const yieldSlice = () => {
    if (ctx.state.stage1Active || !ctx.state.presentationReady) return yieldBoot();
    const camMoving = !document.hidden && Boolean((ctx.ptrs && ctx.ptrs.size > 0) || (ctx.JIT && (ctx.JIT.stillF || 0) < 4));
    if (camMoving) return loaderPipeline.yieldTask({ interactive: true, preferRaf: true });
    const interactive = !document.hidden && ((++_sliceYieldCnt & 3) === 0);
    return loaderPipeline.yieldTask({ interactive });
  };
  ctx.yieldStreamSlice = yieldSlice;
  const flushChunk = (withShadows = false) => async () => {
    const liveStream = !!ctx.state.presentationReady;
    if (ctx.LMK?.bins?.size) {
      const camMoving = liveStream && !document.hidden && Boolean((ctx.ptrs && ctx.ptrs.size > 0) || (ctx.JIT && (ctx.JIT.stillF || 0) < 4));
      if (ctx.LMK.flushAsync) await ctx.LMK.flushAsync(yieldSlice, liveStream ? (mLite ? 2.4 : (camMoving ? 3.2 : 6.5)) : (mLite ? 12 : 20));
      else ctx.LMK.flush();
    }
    ctx.flushSignAtlas?.();
    /* Split giant meshes & scan coldStore BEFORE any yield/render frame
       so GPU upload + dropAfterUpload cannot null a.array and coldStore reads final scale=1 boundingSpheres. */
    ctx.giantSplitter?.run(liveStream ? 6.0 : Infinity);
    ctx.coldStore?.scan();
    await (liveStream ? yieldFrame() : yieldBoot());
    if (liveStream) {
      ctx.freezeStaticMatrices?.();
      await yieldFrame();
      ctx.rebuildPickIndex?.();
      ctx.enqueueShaderWarmup?.();
    }
    window.__modKey = '';
    if (withShadows) {
      ctx.shadowRegistry?.markDirty?.();
      if (ctx.SH) ctx.SH.needStatic = true;
    }
  };

  /* Batch landmark flushes with strict wall-clock slicing so regional hydration never freezes camera pan/orbit/zoom.
     During hidden Stage-1 desktop boot (`deferFlush`), accumulate all Central tasks into ONE unified LMK flush
     so co-located 1024m cells merge cleanly instead of fragmenting into 10x duplicate draw calls! */
  const runLandmarkBatch = async (regionLabel, tasks, withShadows = false, deferFlush = false, onTaskProgress = null) => {
    const _BUDGET_MS = ctx.state.stage1Active ? (mLite ? 14 : 24) : (mLite ? 6 : 8);
    const flushEvery = ctx.state.stage1Active ? (mLite ? 14 : 64) : 2;
    let _sliceStart = performance.now();
    let sinceFlush = 0;
    for (let i = 0; i < tasks.length; i++) {
      const [name, fn] = tasks[i];
      if ((performance.now() - _sliceStart) >= _BUDGET_MS) {
        await yieldSlice();
        _sliceStart = performance.now();
      }
      try {
        await step(name, fn);
      } catch (e) {
        throw new Error(`[Stage1 ${name}]`,{cause:e});
      }
      if (onTaskProgress) onTaskProgress(i + 1, tasks.length, name);
      sinceFlush++;
      const isLast = i === tasks.length - 1;
      if (!deferFlush && (sinceFlush >= flushEvery || isLast)) {
        await yieldSlice();
        if (mLite && !ctx.state.stage1Active) await yieldFrame();
        await step(`lmkFlush_${regionLabel}_${Math.ceil((i + 1) / flushEvery)}`, flushChunk(isLast && withShadows));
        sinceFlush = 0;
        _sliceStart = performance.now();
      }
    }
  };

  let _fullBootCleaned = false;
  const _runEarlyBootCleanup = () => {
    const list = ctx._bootCleanupsEarly;
    if (!list?.length) return;
    for (const cleanup of list) {
      try { cleanup(); } catch (_) {}
    }
    list.length = 0;
  };
  const _runFullBootCleanup = () => {
    if (_fullBootCleaned) return;
    _fullBootCleaned = true;
    _runEarlyBootCleanup();
    if (ctx._bootCleanups?.length) {
      for (const cleanup of ctx._bootCleanups) {
        try { cleanup(); } catch (_) {}
      }
      ctx._bootCleanups.length = 0;
    }
    ctx.flushStage1Trees = null;
    ctx.isInOpenWater = null;
    // Keep ctx.roadIntel, ctx.obstacleIndex, ctx.inBld & ctx.roadNear alive (backed by compact TypedArrays!) for PlaceStreamer, LocalCrowdNavigator & late subzones!
    ctx.nearParallelFly3D = null;
    if (Array.isArray(ctx.HSTAND)) ctx.HSTAND.length = 0;
    if (Array.isArray(ctx.FT)) {
      /* Assign undefined, never `delete`: one delete drops a ~40-field OSM record into V8 dictionary mode (~2 KB each, ~100 MB city-wide). */
      for (let i = 0; i < ctx.FT.length; i++) {
        const r = ctx.FT[i]?.rec;
        if (r) r._rings = r._ring = r._c = undefined;
      }
    }
    if (ctx.REC) {
      if (Array.isArray(ctx.REC.b)) ctx.REC.b.length = 0;
      if (Array.isArray(ctx.REC.r)) ctx.REC.r.length = 0;
      if (Array.isArray(ctx.REC.a)) ctx.REC.a.length = 0;
      if (Array.isArray(ctx.REC.w)) ctx.REC.w.length = 0;
      if (Array.isArray(ctx.REC.p)) ctx.REC.p.length = 0;
      if (Array.isArray(ctx.REC.l)) ctx.REC.l.length = 0;
    }
    if (ctx.DX) ctx.DX = null;
    if (Array.isArray(ctx.OCC)) ctx.OCC.length = 0;
  };

  // Publish complete districts before the first interactive frame. Mesh residency
  // stays camera driven so the full city need not fit on the GPU at once.
  const activation = createRegionActivation(ctx);
  ctx.stageArchitecture = activation.stage;
  ctx.pumpRegionActivation = activation.pump;
  // Intercept raw `scene.add(...)` calls made synchronously during regional landmark tasks
  // (e.g. standalone media skins, sign totems, custom glass shells) so ZERO meshes leak before atomic activation.
  if (ctx.scene && typeof ctx.scene.add === 'function' && !ctx.scene._archStageWrapped) {
    const _origSceneAdd = ctx.scene.add.bind(ctx.scene);
    ctx.scene._archStageWrapped = true;
    ctx.scene.add = function (...objs) {
      const rid = ctx._syncEmitRegion;
      if (rid) {
        const placeRoot = ctx.placeStreamer?.root;
        for (let i = 0; i < objs.length; i++) {
          const o = objs[i];
          if (!o || o === placeRoot || o.userData?.archCell || o.userData?.unit === 'bldLod2') continue;
          activation.stage(o, rid);
        }
      }
      return _origSceneAdd(...objs);
    };
  }
  const worldStreamer = createPredictiveWorldStreamer({
    regions: SPATIAL_REGIONS,
    mobileLite: mLite,
    memLean: !!ctx.CFG?.memLean,
    idlePrefetch: !mLite && !ctx.CFG?.memLean,
    idleBuild: !mLite && !ctx.CFG?.memLean,
    hasPackPressure: () => ctx.coldStore?.hasPackPressure(),
    getDestination: () => ctx.CAM?.goal,
    isPointerBusy: () => !!(ctx.ptrs && ctx.ptrs.size > 0),
    isMotionBusy: () => Boolean((ctx.ptrs && ctx.ptrs.size > 0) || (ctx.JIT && (ctx.JIT.stillF || 0) < 4)),
    loadBundle: async (bundleKey) => {
      const mod = bundleKey === 'west'
        ? await import('./world/landmarks/stage1-west.js')
        : await import('./world/landmarks/stage1-south.js');
      return bundleKey === 'west' ? mod.getWestLandmarkTasks(ctx) : mod.getSouthLandmarkTasks(ctx);
    },
    buildTask: async (regionId, taskName, fn, isUrgent) => {
      await yieldSlice();
      ctx.emittingRegion = regionId;
      ctx._syncEmitRegion = regionId;
      ctx.state._lastStreamTask = regionId + ':' + taskName;
      try {
        await step(taskName, fn);
      } catch (e) {
        throw new Error(`[Stream ${regionId}:${taskName}] ${e.message}`, { cause: e });
      } finally {
        ctx._syncEmitRegion = null;
        ctx.state._lastStreamTask = '';
      }
      // Flush per-module across frame boundaries so LMK bins never accumulate multi-second dedup/merge stalls!
      try {
        if (ctx.LMK?.bins?.size && (ctx.state.presentationReady || mLite)) {
          await yieldSlice();
          await step(`lmkFlush_${taskName}`, flushChunk(false));
        }
      } finally {
        ctx.emittingRegion = null;
      }
    },
    flushSubzone: async (regionId, allMounted, isUrgent) => {
      await yieldSlice();
      ctx.emittingRegion = regionId;
      try {
        const regMeta = SPATIAL_REGIONS.find(rg => rg.id === regionId);
        const regBbox = regMeta?.bbox
          ? { x0: regMeta.bbox[0], z0: regMeta.bbox[1], x1: regMeta.bbox[2], z1: regMeta.bbox[3], id: regionId }
          : null;
        const prevTreeLen = ctx.state.EXTRA_TREES?.length || 0;
        const prevParkLen = ctx.WORLD_ANCHORS?.parkedVehicles?.length || 0;
        ctx._syncEmitRegion = regionId;
        try {
          await ctx.flushDeferredBuildingParts?.(regionId);
        } finally {
          ctx._syncEmitRegion = null;
        }
        // Merge once per district while hidden, never across different owners.
        if (ctx.LMK?.bins?.size) await flushChunk(false)();
        await yieldSlice();
        ctx.flushStage1Trees?.(allMounted);
        /* Bind newly streamed SPBUs, toll gates, landmark seats, halte decks & citizen ledger regions dynamically! */
        ctx.refreshDynamicRoadAnchors?.();
        ctx.refreshCityIntelligence?.(regBbox);
        await yieldSlice();
        /* Retroactively replay active impacts & quakes on newly streamed West/South buildings, trees, props & parked cars! */
        if (ctx.disaster?.replayLateRegion) {
          const newTrees = prevTreeLen < (ctx.state.EXTRA_TREES?.length || 0) ? ctx.state.EXTRA_TREES.slice(prevTreeLen) : null;
          const newParked = prevParkLen < (ctx.WORLD_ANCHORS?.parkedVehicles?.length || 0) ? ctx.WORLD_ANCHORS.parkedVehicles.slice(prevParkLen) : null;
          ctx.disaster.replayLateRegion(regBbox, newTrees, null, newParked);
          await yieldSlice();
        }
        /* Split before yielding a frame so newly flushed meshes cannot CPU-drop attribute arrays prior to spatial-split. */
        ctx.giantSplitter?.run(8.0);
        ctx.coldStore?.scan();
        await yieldSlice();
        ctx.freezeStaticMatrices?.();
        ctx.enqueueShaderWarmup?.();
        ctx.state._rescanShadows = true;
        ctx.applyWorldModeVisibility?.((ctx.CEL?.cur || 0) > 0.35, true);
        if (ctx.SH) ctx.SH.needStatic = true;
      } finally {
        ctx._syncEmitRegion = null;
        ctx.emittingRegion = null;
      }
      await activation.prepare(regionId);
      assetManager.markRegion(regionId, 'loaded');
      if (allMounted && ctx.state.hydrationDone) {
        await yieldFrame();
        _runFullBootCleanup();
      }
    },
    onAllResident: () => {
      if (ctx.state.hydrationDone) _runFullBootCleanup();
    },
    onError: (region, e) => {
      ctx._syncEmitRegion = null;
      ctx.emittingRegion = null;
      ctx.failDeferredBuildingPartRegion?.(region);
      console.error(`[Stream ${region}]`, e);
    },
  });
  ctx.worldStreamer = worldStreamer;
  ctx.openingArchitectureReady = () => {
    const { x, z } = ctx.CAM.cur;
    const openR = Math.max(450, (ctx.U?.uCullR?.value || 900) + 120);
    let reqRegions = 0, resRegions = 0;
    for (const region of SPATIAL_REGIONS) {
      const bb = region.bbox;
      if (bb) {
        const dx = x < bb[0] ? bb[0] - x : x > bb[2] ? x - bb[2] : 0;
        const dz = z < bb[1] ? bb[1] - z : z > bb[3] ? z - bb[3] : 0;
        if (dx * dx + dz * dz > openR * openR) continue;
      }
      reqRegions++;
      const status = worldStreamer.getRegionState(region.id);
      if (status === 'resident') {
        resRegions++;
      } else {
        if (status === 'failed') {
          ctx.tryPresent = null;
          showBootFailure(new Error('Architecture unavailable: '+region.id));
          return false;
        }
        worldStreamer.requestRegion(region.id,true);
      }
    }
    const psProg = ctx.placeStreamer?.openingProgress?.(x, z, ctx.U.uCullR.value) || { ready: 1, total: 1, pending: 0 };
    const lodPending = ctx.architectureLOD?.pending || 0;
    const placesOk = !ctx.placeStreamer || ctx.placeStreamer.openingReady(x, z, ctx.U.uCullR.value);
    const regionsOk = resRegions >= reqRegions;
    if (ctx.state.hydrationDone && !ctx.state.presentationReady && loaderPipeline) {
      const regFrac = reqRegions > 0 ? (resRegions / reqRegions) : 1;
      const psFrac = psProg.total > 0 ? (psProg.ready / psProg.total) : (psProg.pending > 0 ? 0.5 : 1);
      const lodFrac = lodPending > 0 ? 0.5 : 1;
      const frac = Math.min(0.99, regFrac * 0.55 + psFrac * 0.35 + lodFrac * 0.10);
      const lbl = !regionsOk
        ? `Menyiapkan kawasan (${resRegions}/${reqRegions})…`
        : !placesOk
          ? `Menyiapkan detail bangunan & parsel (${psProg.ready}/${Math.max(psProg.ready, psProg.total)})…`
          : `Menyelesaikan LOD arsitektur (${lodPending})…`;
      loaderPipeline.updateStage('opening_architecture', frac, lbl);
    }
    if (!regionsOk) return false;
    return !lodPending && placesOk;
  };
  window.__architectureAudit = () => ({ready:!!ctx.state.presentationReady, hydrated:ctx.state.hydrationDone,
    lod:ctx.architectureLOD?.stats(), places:ctx.placeStreamer?.stats(), regions:worldStreamer.getStats()});
  if (new URLSearchParams(location.search).get('e2e') === 'architecture') {
    import('./core/architecture-probe.js').then(({ startProbe }) => startProbe(ctx));
  }
  window.__worldStreamer = worldStreamer;
  window.__failDeferredBuildingPartRegion = regionOrBundleId => ctx.failDeferredBuildingPartRegion?.(regionOrBundleId);

  // Legacy hydrator adapter kept strictly for external callers/tests expecting `districts` / `ensureDistrictLandmarks`
  const districts = {
    request: (region) => worldStreamer.requestRegion(region, true),
    allDone: () => worldStreamer.allDone(),
  };

  ctx.ensureDistrictLandmarks = (camX, camZ, camZoom = 1) => {
    if (!ctx.state.hydrationDone) return;
    worldStreamer.update(camX, camZ, camZoom);
  };
  window.__ensureDistrictLandmarks = ctx.ensureDistrictLandmarks;

  const tailStage1Tasks = [
    ['monasHIPlazas', () => initMonasHIPlazas(ctx)],
    ['aplJpo', () => initAplJpo(ctx)],
    ['ksTubunPublic', () => initTubunPublic(ctx)],
    ['lmkFlushStage1', async () => {
      if (ctx.LMK?.bins?.size) {
        if (ctx.LMK.flushAsync) await ctx.LMK.flushAsync(yieldBoot, mLite ? 12 : 20);
        else ctx.LMK.flush();
      }
      ctx.flushSignAtlas?.();
      await yieldBoot();
      ctx.flushStage1Trees?.(false);
      await yieldBoot();
      ctx.rebuildPickIndex?.();
      window.__modKey = '';
      if (mLite && ctx.PREBAKED) {
        ctx.PREBAKED.pbr = null;
        ctx.PREBAKED.surfHeightPromise = null;
      }
    }],
    ['streetFurniture', async () => {
      await initStreetFurniture(ctx);
      window.__modKey = '';
      ctx.audio?.refreshDynamicAnchors?.();
    }],
    ['transitDecor', () => initTransitDecor(ctx)],
    ['trainsPedsLife', () => initTrainsPedsLife(ctx)],
  ];

  await (async () => {
    const _MESH_TASKS = new Set(['lmkFlushStage1', 'monasHIPlazas', 'aplJpo', 'streetFurniture', 'transitDecor', 'trainsPedsLife']);
    const _BUDGET_MS = mLite ? 10 : 12;
    ctx.state.stage1Active = true;
    await yieldFrame();

    // 0. Deferred APILL landmark attachment queue so Central landmarks (Monas/Patung Kuda/Bundaran HI)
    //    attach cleanly to the live GPU APILL registry once initStreetFurniture builds it (zero dark static boxes!).
    if (!ctx.apillRegistry) {
      const _pendingLandmarkApills = [];
      ctx.apillRegistry = {
        _pendingLandmarkApills,
        attachLandmarkApill(x, z, yaw, opts) {
          _pendingLandmarkApills.push({ x, z, yaw, opts });
          return true;
        },
      };
    }

    try {
      loaderPipeline.beginStage('stage1_central', 'Mengunduh arsitektur Jakarta Pusat…');
      // Speculative downloads only. The streamer owns retries and failure reporting.
      void Promise.allSettled([import('./world/landmarks/stage1-west.js'), import('./world/landmarks/stage1-south.js')]);
      const centralMod = await step('loadCentralChunk', () => import('./world/landmarks/stage1-central.js'));
      loaderPipeline.updateStage('stage1_central', 0.12, 'Membangun arsitektur Jakarta Pusat…');
      // On desktop, defer LMK flush into tailStage1Tasks' single `lmkFlushStage1` so Central + Monas/HI Plazas + APL/JPO + KS Tubun
      // merge into 1 unified spatial batch per 1024m cell (cuts ~650-900 duplicate draw calls across street & overview zooms!).
      await runLandmarkBatch('central', centralMod.getCentralLandmarkTasks(ctx), true, !mLite, (done, total) => {
        loaderPipeline.updateStage('stage1_central', 0.12 + 0.88 * (done / Math.max(1, total)), `Membangun Jakarta Pusat (${done}/${total})…`);
      });
      loaderPipeline.completeStage('stage1_central');
    } catch (e) {
      throw new Error('Central architecture failed',{cause:e});
    }

    const _TAIL_LABELS = {
      monasHIPlazas: 'Menata Monas & Bundaran HI…',
      aplJpo: 'Menyiapkan JPO & koridor…',
      ksTubunPublic: 'Menata ruang publik…',
      lmkFlushStage1: 'Menggabungkan geometri arsitektur…',
      streetFurniture: 'Menyiapkan lampu, halte & rambu…',
      transitDecor: 'Menyiapkan dekorasi transit…',
      trainsPedsLife: 'Menghidupkan kereta & warga…',
    };
    const _TAIL_WEIGHTS = {
      monasHIPlazas: 0.08,
      aplJpo: 0.06,
      ksTubunPublic: 0.05,
      lmkFlushStage1: 0.24,
      streetFurniture: 0.15,
      transitDecor: 0.08,
      trainsPedsLife: 0.34,
    };
    loaderPipeline.beginStage('stage1_world_life', _TAIL_LABELS[tailStage1Tasks[0]?.[0]] || 'Menyiapkan kota…');
    let _tailFrac = 0;
    let _sliceStart = performance.now();
    for (let ti = 0; ti < tailStage1Tasks.length; ti++) {
      const [name, fn] = tailStage1Tasks[ti];
      const isMeshEmit = _MESH_TASKS.has(name);
      loaderPipeline.updateStage('stage1_world_life', Math.min(0.98, _tailFrac + 0.02), _TAIL_LABELS[name] || 'Menyiapkan kota…');
      if (isMeshEmit || (performance.now() - _sliceStart) >= _BUDGET_MS) {
        await yieldFrame();
        if (mLite && name.startsWith('lmkFlush')) await yieldFrame();
        _sliceStart = performance.now();
      }
      try {
        await step(name, fn);
      } catch (e) {
        throw new Error(`[Stage1 ${name}]`,{cause:e});
      }
      _tailFrac += _TAIL_WEIGHTS[name] || (1 / tailStage1Tasks.length);
      loaderPipeline.updateStage('stage1_world_life', Math.min(0.99, _tailFrac), _TAIL_LABELS[name] || 'Menyiapkan kota…');
      if (name === 'lmkFlushStage1') {
        ctx.giantSplitter?.run();
        ctx.coldStore?.scan();
        await yieldFrame();
        _sliceStart = performance.now();
      }
    }
    loaderPipeline.completeStage('stage1_world_life');
    loaderPipeline.beginStage('stage1_shaders', 'Mengindeks geometri & shader detail…');
    await yieldBoot();
    ctx.giantSplitter?.run();
    await yieldBoot();
    ctx.coldStore?.scan();
    loaderPipeline.updateStage('stage1_shaders', 0.45, 'Mengompilasi shader detail kota…');
    ctx.rebuildPickIndex?.();
    ctx.enqueueShaderWarmup?.();
    await ctx.precompileStage1Shaders?.();
    loaderPipeline.completeStage('stage1_shaders');

    if (districts.allDone()) {
      _runFullBootCleanup();
    } else {
      _runEarlyBootCleanup();
      // Retain polygon rings for ALL deferred West (maxX=-762) and South (minZ=1910) buildings with safety margin
      // using FT centroid tuple f.c = [x, z], and keep ctx.REC.{a,p,l} alive until _runFullBootCleanup() fires
      // after West & South finish mounting so REC.p.find / REC.a.find never see empty arrays.
      if (Array.isArray(ctx.FT)) {
        for (let i = 0; i < ctx.FT.length; i++) {
          const f = ctx.FT[i], r = f?.rec;
          if (!r) continue;
          const cx = f.c ? f.c[0] : NaN, cz = f.c ? f.c[1] : NaN;
          const keepForDeferred = (cx < -500) || (cz > 1200);
          if (!keepForDeferred) r._rings = r._ring = r._c = undefined;
        }
      }
      const _cam0x = ctx.CAM?.cur?.x ?? 0, _cam0z = ctx.CAM?.cur?.z ?? 0;

      ctx.worldStreamer?.update(_cam0x, _cam0z, ctx.CAM?.cur?.zoom ?? 1.5);
    }
    const spEl = ctx.$?.('#sp');
    if (spEl) spEl.textContent = (ctx.populationField?.getAudit().logicalCitizens || ctx.citizenLedger?.count || ctx.PEDS?.length || 0).toLocaleString('id-ID');
    ctx.state.stage1Active = false;
    ctx.state.hydrationDone = true;
    ctx.freezeStaticMatrices?.();
    ctx.state._rescanShadows = true;
    window.__modKey = '';
    ctx.applyWorldModeVisibility?.((ctx.CEL?.cur || 0) > 0.35, true);
    if (ctx.SH) ctx.SH.needStatic = true;
    if (ctx.DYN) ctx.DYN.scanF = -999;
    window.__bootProfile.hydratedMs = Math.round(performance.now() - _tBoot0);
    loaderPipeline.markStage1Complete();
    if (!ctx.state.presentationReady) {
      loaderPipeline.beginStage('opening_architecture', 'Menyiapkan zona sekitar & parsel…');
      ctx.openingArchitectureReady?.();
    }
    window.__bootProfile.top = _prof.slice().sort((a, b) => b[1] - a[1]).slice(0, 12);
    _publishBootDataset(true);
  })();
}

function showBootFailure(err) {
  console.error('[JakSim boot failed]', err);
  window.__bootGuardFail?.();
  const el = document.getElementById('err');
  if (el) {
    el.style.display = 'block';
    el.textContent = '실행 오류: ' + (err?.message || String(err)) + (err?.cause ? ' (' + (err.cause?.message || String(err.cause)) + ')' : '');
  }
}
boot().catch(showBootFailure);
