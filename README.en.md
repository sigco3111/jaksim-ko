<div align="center">

<img src="docs/logo/jaksim-logo.png" alt="JakSim · Jakarta Open-World Urban Simulation Sandbox" width="320" />

<p>
  <strong>Jakarta Open-World Urban Simulation Sandbox</strong><br/>
  Custom Engine on WebGL2 &amp; Three.js r180 · GPU 3D Fluid · Rapier3D WASM · OSM, Overture &amp; Copernicus DEM · Vite 6 ESM
</p>

<p>
  <img src="docs/badges/status-active-deploy.svg" alt="Status: Active Deploy" height="30" />&nbsp;
  <img src="docs/badges/license-open-source.svg" alt="License: Open Source" height="30" />&nbsp;
  <img src="docs/badges/engine-three-webgl2.svg" alt="Engine: Three.js r180 WebGL2" height="30" /><br/>
  <img src="docs/badges/spatial-osm-dem.svg" alt="Spatial: OSM &amp; Copernicus DEM" height="30" />&nbsp;
  <img src="docs/badges/workflow-ai-ready.svg" alt="Workflow: Gemini &amp; Claude Ready" height="30" />
</p>

<p>
  <a href="#visual-showcase">Showcase</a> &nbsp;·&nbsp;
  <a href="#disasters">Disasters</a> &nbsp;·&nbsp;
  <a href="#simulation-architecture">Engine</a> &nbsp;·&nbsp;
  <a href="#contribute-procedural-assets">Build with AI</a> &nbsp;·&nbsp;
  <a href="#run-locally">Run Locally</a>
</p>

<br/>

<img src="docs/screenshots/jakarta-diorama-overview.jpg" alt="Jakarta Real-Time 3D Architectural Diorama Overview" width="100%"/>

<br/>

<table>
  <tr>
    <td align="center"><strong>108,369</strong><br/><sub>OSM Buildings</sub></td>
    <td align="center"><strong>23,173</strong><br/><sub>Road Segments</sub></td>
    <td align="center"><strong>2,833</strong><br/><sub>Bespoke Buildings</sub></td>
    <td align="center"><strong>718</strong><br/><sub>ES Engine Modules</sub></td>
  </tr>
</table>

</div>

<br/>

> [!NOTE]
> **Under Active Development & Deployment · Open Source**
> JakSim is evolving from an architectural diorama into a persistent, agent-based, destructible urban simulation sandbox of Jakarta. Anyone can fork this repo or submit Pull Requests for landmarks, parcels, procedural kits, simulation systems, or disaster archetypes, either by hand or paired with **Gemini**, **Claude**, **Codex**, or **Devin** via [`AGENTS.md`](AGENTS.md).

<br/>

## Visual Showcase

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/monas-istiqlal-katedral.jpg" alt="Monas, Masjid Istiqlal & Gereja Katedral" width="100%"/>
      <p align="center"><strong>Monas · Masjid Istiqlal · Gereja Katedral</strong><br/><sub>Medan Merdeka, Lapangan Banteng, Stasiun Gambir &amp; elevated Stasiun Juanda rail corridor</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/bundaran-hi-thamrin-cbd.jpg" alt="Bundaran HI, Plaza Indonesia & Thamrin Nine" width="100%"/>
      <p align="center"><strong>Bundaran HI · Plaza Indonesia · Thamrin Nine</strong><br/><sub>7-tier Plaza Indonesia &amp; Grand Hyatt complex, Grand Indonesia, Autograph &amp; Luminary towers</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/scbd-simpang-semanggi.jpg" alt="SCBD & Simpang Susun Semanggi" width="100%"/>
      <p align="center"><strong>SCBD · Simpang Susun Semanggi</strong><br/><sub>Cloverleaf interchange, Polda Metro Jaya, District 8, Pacific Place &amp; volumetric cumulus shadows</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/senayan-gbk-complex.jpg" alt="Gelora Bung Karno & Senayan Complex" width="100%"/>
      <p align="center"><strong>Gelora Bung Karno · Senayan</strong><br/><sub>Stadion Utama GBK, Istora, Stadion Madya, Senayan Park lake, TVRI &amp; parliamentary axis</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/dpr-mpr-parlemen-senayan.jpg" alt="Kompleks Parlemen DPR/MPR RI Senayan" width="100%"/>
      <p align="center"><strong>Kompleks Parlemen DPR/MPR RI · Senayan</strong><br/><sub>Twin split-shell Nusantara dome, reflective fountain court, solar roof arrays &amp; sculpted grounds</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/stasiun-tanah-abang-jpm.jpg" alt="Stasiun Tanah Abang Baru & JPM Skybridge" width="100%"/>
      <p align="center"><strong>Stasiun Tanah Abang Baru · JPM Skybridge</strong><br/><sub>Curved concourse rotunda, commuter KRL &amp; KAI rail yards, elevated flyover &amp; drifting cumulus</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/tomang-taman-anggrek-podomoro.jpg" alt="Simpang Susun Tomang, Mall Taman Anggrek & Podomoro City" width="100%"/>
      <p align="center"><strong>Simpang Susun Tomang · Taman Anggrek · Podomoro City</strong><br/><sub>Multi-level Tol Jakarta-Merak interchange, 8-tower Taman Anggrek, Central Park &amp; jet contrails</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/jakarta-tropical-thunderstorm.jpg" alt="Localized Tropical Thunderstorm over Sudirman-SCBD" width="100%"/>
      <p align="center"><strong>Localized Tropical Thunderstorm · Sudirman-SCBD</strong><br/><sub>Isolated cumulonimbus rain cells, live lightning strikes &amp; dynamic wet PBR reflections</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/scbd-senayan-perspective.jpg" alt="SCBD to GBK Senayan Perspective View" width="100%"/>
      <p align="center"><strong>SCBD to GBK Senayan · Perspective Mode</strong><br/><sub>Wide skyline depth from District 8 &amp; Energy Tower across Simpang Semanggi to Stadion Utama GBK</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/cideng-petojo-localized-rain.jpg" alt="Cideng, RSUD Tarakan & Petojo Selatan Localized Rain" width="100%"/>
      <p align="center"><strong>RSUD Tarakan · Cideng &amp; Petojo Selatan</strong><br/><sub>District area markers, commercial aviation contrails &amp; micro-localized tropical rain shafts</sub></p>
    </td>
  </tr>
</table>

<br/>

## Disasters

Driven by a **Unified World Reactivity &amp; Destruction Engine** ([architecture](docs/world-reactivity-architecture.md), [runtime contract](docs/disaster-contract.md)): disasters emit shared hazard fields (overpressure, thermal flux, ground motion, impulse, outage) while buildings, props, vegetation, roads, rail, vehicles, and NPCs respond via shared archetypes with persistent aftermath across meteor, alien incursion, nuclear, and earthquake events.

<table>
  <tr>
    <td colspan="2" valign="top">
      <img src="docs/screenshots/disaster-nuclear-senayan.jpg" alt="Nuclear Detonation over Slipi, Palmerah and Senayan" width="100%"/>
      <p align="center"><strong>Nuclear Detonation · Slipi, Palmerah &amp; Senayan</strong><br/><sub>Luminous fireball, rising volumetric plume &amp; expanding Rankine-Hugoniot shock dome sweeping toward DPR/MPR RI and GBK</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/disaster-meteor-monas.jpg" alt="Meteor Strike over Medan Merdeka and Monas" width="100%"/>
      <p align="center"><strong>Meteor Strike · Medan Merdeka &amp; Gambir</strong><br/><sub>Incoming bolide trail, carved impact craters &amp; wind-advected smoke plumes around Monas and Stasiun Gambir</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/disaster-alien-tripod.jpg" alt="Alien Tripod Incursion at Medan Merdeka Selatan" width="100%"/>
      <p align="center"><strong>Alien Tripod Incursion · Medan Merdeka Selatan</strong><br/><sub>Articulated tripod striding past Monas South alongside an opening crimson singularity rift over Patung Kuda</sub></p>
    </td>
  </tr>
</table>

<br/>

## Simulation Architecture

JakSim is built as a custom simulation engine on top of **WebGL2 / Three.js r180** with **one authoritative world state** ([simulation architecture](docs/simulation-architecture.md), [world reactivity](docs/world-reactivity-architecture.md), [reconstruction playbook](docs/reconstruction-playbook.md), [constitution](AGENTS.md)). Three.js, GLSL, animation, and physics act strictly as the visual representation of simulation state.

### Engine &amp; Tech Stack

| Layer | Technology &amp; Key Techniques |
|---|---|
| **Rendering &amp; Post** | **Three.js r180**, **WebGL2**, custom **GLSL** (`31` shared `patch()` shader programs), Reverse-Z depth, PBR, **AgX** tonemapping, PCSS contact-hardening shadows (`3072×3072` static + dynamic sun maps), GTAO, Kawase bloom, **MSAA 4× + FXAA-lite** with filmic resolution scaling, dual **Realism** / **Ilustrasi (Cel)** modes, **Ortho** &amp; **Perspective** |
| **3D Fluid &amp; Volumetrics** | **GPU-stepped 3D Eulerian fluid grids** (`src/disaster/meteor-field.js`, `fluid-domain.js`, `fluid-boundaries.js`) with raymarched voxels (`src/post/meteor-field.js`: fine dust, coarse grit, and heat per voxel, self-shadowed toward the sun, depth-clipped), Rankine-Hugoniot nuclear shock dome, volumetric mushroom plumes, wake volumes, 6 procedural cloud archetypes &amp; living cirrostratus |
| **Physics &amp; Destruction** | **Rapier3D WASM** (`@dimforge/rapier3d-compat 0.21.0`, lazy-loaded on disaster launch), procedural fracture geometry &amp; support lattice (`fracture-support.js`, `fracture-lattice.js`, `fracture-geometry.js`), **FFD mesh deformation** (`ffd-mesh.js`), **granular MPM** (`granular-mpm.js`), terrain craters &amp; seismic rifts (`quake-rift.js`), governed by **Adaptive Multi-Fidelity Physics** (Full / Approximate / Logical) |
| **World Reactivity** | **Unified Hazard Field** (`hazard-field.js`: overpressure, wind/impulse, thermal flux, fire heat, ground PGA/MMI, water depth/velocity, toxic, collapse risk, outage), shared responders (`damage-gpu.js`, `structures.js`, `props.js`, `debris.js`, `vegetation.js`, `mobility.js`, `terrain.js`, `effects.js`), `archetype.js`, and sparse persistent session damage (`world-damage.js`) |
| **Living-City Simulation** | Single authoritative state (`world-context.js`, `world-state-store.js`), SoA `CitizenPopulationLedger` &amp; `PersistentVehicleLedger`, bounded GOAP (`unified-agent-kernel.js`), `CitywideAffordanceRegistry` (semantic environmental affordances), authoritative 4-zone live GPU building occupancy (`building-occupancy-gpu.js`), **256×256 RGBA16F Dual-Quaternion BAT** GPU skeletal skinning (`28` clips incl. 6-mode disaster kinematics), `86` procedural vehicle geometries, and 11-family city event director (`traffic-events.js`) |
| **Streaming, LOD &amp; Cache** | Identity-preserving atomic LOD swaps (`architecture-lod.js`, `420 m` cells, no artificial building-rise animations), offline compiled site pages &amp; parcel packs, cold-store VBO residency governor (`geometry-cold-store.js`), **7 Web Workers** (`osm`, `geo-codec`, `geo-pack`, `tile-decode`, `surf`, `derived-bake`, `nav-crowd`), and **L1 to L4 caching** (content-addressed Service Worker `public/sw.js` with MIME self-heal + persistent **OPFS / IndexedDB** binary cache) |
| **Spatial Audio** | **Web Audio API** procedural engine (`src/audio/`) with `AudioWorklet` (`noise.worklet.js`), foley synthesis, acoustic GIS propagation, Doppler pitch tracking &amp; disaster acoustics |
| **Geospatial &amp; Geometry** | **OpenStreetMap**, **Overture Maps**, **Copernicus DEM**, **RDTR DKI Jakarta** zoning priors, `martinez-polygon-clipping`, `polyclip-ts` |
| **UI, Build &amp; QA** | **Vite 6** (modular ESM), **Motion 12**, **Ajv** JSON Schema validation (`sites/site.schema.json`), Node native test runner (`465` test files, `npm run check`), and **Playwright** E2E suite |

*(Note: end-to-end 24-hour citizen causal chains, full-city unified entity registry, and cross-reload save/load recovery are documented as incremental target milestones in [`docs/simulation-architecture.md`](docs/simulation-architecture.md) and [`docs/world-reactivity-architecture.md`](docs/world-reactivity-architecture.md).)*

### Urban World &amp; Landmarks
- **OSM Urban Fabric**: `108,369` buildings and `23,173` road segments fused with Overture Maps, Copernicus DEM, and RDTR zoning priors (`world.json.gz`), plus `205` curated brand/civic logos in `public/logos/`.
- **Handcrafted Landmarks &amp; Superblocks (`2,833` bespoke buildings)**: Monas, Bundaran HI, Plaza Indonesia &amp; Grand Hyatt, Grand Indonesia, Thamrin Nine (Autograph &amp; Luminary), Sarinah, Istiqlal, Cathedral, Istana Merdeka, Stasiun Tanah Abang Baru (JPM &amp; CC206 depot), Gambir &amp; elevated Juanda, SCBD &amp; Simpang Susun Semanggi, GBK Senayan, Kompleks Parlemen DPR/MPR RI, ITC Kuningan &amp; Mall Ambasador, RSUD Tarakan, Mall Taman Anggrek (curved media skin, lobby &amp; 3D serif sign), Central Park / Podomoro City, Thamrin City &amp; Tol Jakarta-Merak.
- **Hybrid Jakarta Provenance**: Every tenant and place carries explicit provenance (`verified | named | simulated`); Tier A sites strictly use evidence-backed identities.

### Living Jakarta &amp; Weather
- **Jakarta Multi-Modal Fleet**: Cars, Bluebird / Green SM EV / Silverbird taxis, Gran Max / L300 vans, Colt Diesel / Fuso trucks, 40ft containers, TransJakarta BRT buses (busway + mixed arteries), Bajaj, Mikrolet &amp; Gojek / Grab / ShopeeFood / Maxim motorbikes on Indonesian LHT roads with `UnifiedJunctionController` (APILL).
- **Schedules &amp; Context (`Kerja` | `Jumat` | `CFD`)**: Rush-hour waves, Friday Istiqlal prayer crowds, Sunday Thamrin-Sudirman Car Free Day, orthogonal calendar modes (Ramadan, Lebaran, GBK match, Saturday nightlife), rain sheltering, localized power outages (blackout APILL yield, halted electric rail, zero window glow), and disaster evacuation.
- **Pedestrians, Transit &amp; Fauna**: Persistent GPU-skinned citizens with umbrellas in rain, TransJakarta &amp; rail door-interlock boarding (KRL, KAI, scheduled underground MRT Ratangga), commercial jets with contrails, helicopters, Ciliwung riverboats, and leashed/free urban cats &amp; dogs (`animal-ecology.js`).

<br/>

## Contribute Procedural Assets

JakSim is **procedural WebGL2-first** (selective `.glb` assets permitted only when procedural fidelity is insufficient) and builds towers, facades, props, vehicles, fluid shaders, and simulation systems in modular ES files across [`src/`](src/). Anyone can extend it rapidly using **Gemini**, **Claude**, **Codex**, or **Devin** with [`AGENTS.md`](AGENTS.md) and [`CLAUDE.md`](CLAUDE.md).

<table>
  <thead>
    <tr>
      <th align="left">Asset Track</th>
      <th align="left">Examples You Can Add</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Architectural Landmarks</strong></td>
      <td>Towers, hotels, malls, ministries, colonial heritage buildings, mosques/churches, MRT/KRL/LRT stations, TransJakarta shelters, JPO/JPM skybridges, flyovers & toll gates.</td>
    </tr>
    <tr>
      <td><strong>Facade & Rooftop Modules</strong></td>
      <td>Curtain-wall fins, louvers, balconies, ruko shophouses, Indonesian brand signboards, awnings, rooftop penthouses, helipads, cooling towers, billboards & water tanks (<em>toren</em>).</td>
    </tr>
    <tr>
      <td><strong>Street & Urban Props</strong></td>
      <td><em>Warung</em> stalls, PKL tents, <em>gerobak</em> carts, traffic lights, streetlamps, plazas, fountains, river embankments & tropical tree species.</td>
    </tr>
    <tr>
      <td><strong>Mobility & Living Systems</strong></td>
      <td>Indonesian vehicle models & liveries, train sets, riverboats, pedestrian animations, Jakarta cultural events & shader/LOD optimizations.</td>
    </tr>
  </tbody>
</table>

<details open>
<summary><strong>1. Detailing &amp; Reconstruction (building, parcel, complex, corridor, park, rooftop)</strong></summary>

```text
Read AGENTS.md, docs/reconstruction-playbook.md, and docs/research/_TEMPLATE.md first
(plus docs/site-reconstruction.md if touching sites/*.json).

Task: Reconstruct and detail [Target: building / parcel / mixed-use complex / ruko strip /
street corridor / park / civic anchor] at [Area / Street / OSM IDs].

Follow all requirements continuously end-to-end:
- Ownership & OSM first: run `node scripts/who-owns.mjs <query>` and `node scripts/inspect-zone.mjs`
  before editing. Never alter raw OSM data or duplicate an existing owner.
- Evidence-driven (3-pass tiered): use local OSM atlas, Google Maps satellite/3D oblique,
  Google Maps Street View (all accessible N/E/S/W sides), and Google Maps Places user photos
  (courtyards, rooftops, terraces). If blocked or outdated, fall back to Mapillary/KartaView,
  Esri/Bing/Apple imagery, Overture/RDTR, or official/architect/Wikimedia sources. Never bypass
  a CAPTCHA and never invent unseen elevations (mark them UNKNOWN).
- All 6 coupled spatial scales (never facade-only):
  1. Object: whole-assembly massing (front, sides, visible rear), architectural & facade
     articulation (recessed glazing >= 0.45 m), fifth-facade roof (occupied terrace/pool/garden
     with railings & furniture vs mechanical roof with capped parapets & screened HVAC).
  2. Property / Parcel: full lot via getBuildingSiteContext() & ParcelOccupancyLedger
     (frontage orientation, setback, apron, driveway, curb cut, parking bays, gate, pos satpam).
  3. Environmental: zero-unclassified-terrain (every m^2 assigned a real surface role; open/clear
     is valid when verified on satellite, no prop dumping), 3-layer vegetation obeying
     tree-clearance.js, drainage, utilities, and complementary site elements.
  4. Complex: podium-tower relationship, floor-by-floor slabs, open-air atriums & inner
     courtyards (cut real holes, never cap), terraced galleries, skybridges, vertical circulation.
  5. Corridor & Network: street cross-section, sidewalks, kanstin, junction/JPO/halte/rail links.
  6. District: regional Jakarta grammar; prefer upgrading shared kits over throwaway meshes.
- Authentic signage & tenants: verified tenants only on Tier A (no simulated fill). Use
  3d_sculpted_emblem, 3d_channel_letters (text-3d.js), or framed official_lightbox via
  realworld-registry.js and public/logos/ (never lazy flat PNG stickers).
- Simulation-ready: keep real pedestrian entrances, drop-offs, parking bays, and outdoor zones
  aligned with semantic affordances, and keep meshes disaster-coverage compliant.
- Document & verify: record OSM IDs, sources, viewpoints, dates, and the 6-scale sign-off table
  in docs/research/<slug>.md. Keep 0 new literal patch() shader keys and 0 Math.random().
  Run `npm run check` (and a per-site test if Tier A), inspect all angles with
  window.__setArchDebugMode & window.__inspectTarget (plan, oblique, grazingN/E/S/W, rooftop,
  courtyardUp) against references, delete temporary screenshots, and report honest status.
```

</details>

<details>
<summary><strong>2. Streetscape, Public Realm, Props &amp; Shared Procedural Grammar</strong></summary>

```text
Read AGENTS.md and docs/reconstruction-playbook.md first.

Task: Upgrade [Target: streetscape / sidewalk / park / ruko typology / retail kit / civic kit /
shared prop or vegetation species] for [District / Corridor / Citywide].

- Sample representative locations via OSM + Street View/Mapillary/satellite (Pass 1-2; do not
  browse every individual house) and check scripts/who-owns.mjs & scripts/inspect-zone.mjs.
- Put reusable assets into the single-source libraries (arch-primitives.js, parcel-composer.js,
  regional-grammars/, jakarta-retail-kits.js, jakarta-civic-kits.js, jakarta-urban-props.js,
  street-furniture.js, trees-wind-bakes.js, tree-clearance.js) so all matching parcels and
  future map expansions inherit the upgrade automatically.
- Enforce zero-unclassified-terrain, no prop dumping, PLINTH_EMBED_Y = -0.15 m, tree clearance
  rules, deterministic seeding (0 Math.random()), <= 7 draw calls/cell where packed, and
  0 new literal patch() shader keys.
- Verify with `npm run check`, inspect representative blocks across day/rain/night, clean up
  temporary screenshots, and report exact metrics and honest status.
```

</details>

<details>
<summary><strong>3. Living-City Simulation, NPCs, Transit &amp; Semantic Affordances</strong></summary>

```text
Read AGENTS.md and docs/simulation-architecture.md first.

Task: Implement or fix [Target: citizen lifecycle / activity / affordance / traffic / parking /
ride-hail / TransJakarta / rail / occupancy / weather or outage reaction] in src/sim/.

- Single authoritative world state: read/mutate world-context.js, world-state-store.js, and the
  shared ledgers (citizen-ledger.js, vehicle-ledger.js, building-occupancy-gpu.js). Never create
  a parallel world copy or decorative NPC pool.
- Zero decorative movement: satisfy the 6-field activity contract (purpose, valid affordance/
  location, capacity/reservation, duration, prerequisites, consequences). Preserve vehicle
  ownership, off-camera macro/meso/micro continuity, and portal-only spawn/despawn.
- Zero hot-loop allocations (use scratch *Into helpers & SoA typed arrays), deterministic
  isolated seeded PRNGs (0 Math.random()), and scrub-safe reconvergence across time/weather.
- Add or update regression tests in tests/, run `npm run check`, and verify relevant runtime
  audits (window.__tollTrafficAudit, __npcAudit, __railAudit). Clearly separate verified runtime
  behavior from target spec.
```

</details>

<details>
<summary><strong>4. World Reactivity, Destruction, Archetypes &amp; Disasters</strong></summary>

```text
Read AGENTS.md, docs/world-reactivity-architecture.md, and docs/disaster-contract.md first.

Task: Evolve [Target: entity registry / physical archetype / hazard channel / responder /
new disaster / systemic aftermath] incrementally (no from-scratch rewrite).

- Field emitters emit hazards through src/disaster/hazard-field.js only; shared responders and
  archetype.js resolve entity-specific reactions. Preserve existing Jakarta architectural meshes
  as visual representations of simulation entities.
- Enforce Adaptive Multi-Fidelity Physics (Full / Approximate / Logical), lazy-loaded Rapier
  WASM (never preloaded before launch), sleeping/deactivated bodies, fixed timestep, sparse
  persistent state in world-damage.js (survives LOD swaps & streaming), and 0 new patch() keys.
- Ensure every opaque world mesh stays owned/spatial/own-system in damageView.coverage(), and
  wire systemic aftermath (evacuation, surfaceRevision rerouting, outage blackout, occupancy)
  through the same authoritative world state.
- Add or update tests/disaster-*.test.mjs, run `npm run check`, and run the relevant disaster
  E2E check if applicable.
```

</details>

<br/>

## Run Locally

Requires Node.js 18+. Install dependencies and launch the Vite dev server:

```bash
npm install
npm run dev
```

Open **[http://127.0.0.1:8098/](http://127.0.0.1:8098/)** in a WebGL2-capable browser.

For the [experimental WebGPU backends](docs/hybrid-webgpu.md), append `?backend=webgpu-native` (live 50/50 WebGL2 vs zero-bridge Native WebGPU split), `?backend=webgpu-native&split=1` (100% exclusive Native WebGPU render graph with single-encoder GPU compute and indirect draw), or `?backend=webgpu` (legacy mote-pass bridge baseline). Use `window.__dio.setNativeSplit(0..1)` and `window.__dio.backendAudit()` to control and inspect the backend. WebGL2 remains the default with zero WebGPU bytes downloaded.

For a production build, local preview, and full verification (`npm test` + `audit:perf` + `audit:geo` + `build`):

```bash
npm run build
npm run preview
npm run check
npm run e2e:architecture
```

<details>
<summary><strong>Controls & Shortcuts</strong></summary>

<br/>

| Action | Input |
|---|---|
| **Pan** | Left-drag / `W` `A` `S` `D` / Arrow keys |
| **Zoom** | Mouse wheel / `+` `-` buttons |
| **Rotate 90°** | `Q` / `E` or dock rotate buttons |
| **Time of Day** | Bottom dock slider, Play, or `LIVE` (WIB) |
| **Weather & Schedule** | `Auto` / `Cerah` / `Hujan` / `Badai` · `Kerja` / `Jumat` / `CFD` |
| **Projection & Style** | `Ortho` / `Persp` · `Realism` / `Ilustrasi` (`C`) |

</details>

<br/>

<div align="center">
  <sub>Map geometry &amp; building footprints derived from <a href="https://www.openstreetmap.org/">OpenStreetMap</a> contributors · Open Source Jakarta Urban Simulation Sandbox</sub>
</div>
