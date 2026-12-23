#!/usr/bin/env node
// Site data and asset preparation (run by `npm run site:build` / `site:dev` before Vite).
//
// Reads the game's real data (GameSystems weapon catalog, vehicle.json files, radio stations, the city generator,
// R7 scale table, licence records, the markdown under docs/) and writes site/public/ (git-ignored): JSON for the pages,
// the markdown copies and ONLY the runtime assets the pages load (lazy-loaded in the browser).
// Needs the synced vendor folders (`npm run sync` or tools/fetch-vendor.mjs): src/vendor, public/*-assets.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// The docs repo (this one) and the pinned OpenCity checkout fetched by tools/fetch-opencity.mjs (or OPENCITY_DIR).
const here = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(process.env.OPENCITY_DIR ?? join(here, 'opencity'));
const out = join(here, 'public');
const R = (...p) => join(root, ...p);
const D = (...p) => join(here, ...p);
const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const log = message => console.log(`site-prepare: ${message}`);
const REPO = 'https://github.com/kblood/OpenCity';
const lock = JSON.parse(readFileSync(join(here, 'opencity.lock.json'), 'utf8'));
const pinned = process.env.OPENCITY_SHA || lock.sha;

function need(path, hint = 'run `npm run fetch-opencity` first (or set OPENCITY_DIR to a synced OpenCity checkout)') {
  if (!existsSync(R(path))) throw new Error(`site-prepare: ${path} is missing; ${hint}`);
}
['src/vendor/extensions/weapons/catalog.json', 'public/weapon-assets', 'public/vehicle-assets', 'public/avatar-assets',
  'public/animal-assets/manifest.json', 'public/gunshot-audio/licences.json'].forEach(path => need(path));

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'data'), { recursive: true });
let bytes = 0;
function copy(from, to) {
  mkdirSync(dirname(join(out, to)), { recursive: true });
  copyFileSync(from, join(out, to));
  bytes += statSync(from).size;
}
const writeData = (name, value) => writeFileSync(join(out, 'data', name), JSON.stringify(value));
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

// ---------------------------------------------------------------------------------------------------- weapons
{
  const catalog = readJson(R('src/vendor/extensions/weapons/catalog.json'));
  const weapons = catalog.weapons.map(w => {
    const f = w.firearm;
    const profile = f ? catalog.soundProfiles[f.sound?.kind] ?? null : null;
    const entry = {
      id: w.id, name: w.name, class: w.class, slot: catalog.classes[w.class]?.slot, handling: catalog.classes[w.class]?.handling,
      description: w.description, hands: w.hands, dimensions: w.dimensions, model: w.model.lod0,
      animClass: w.animClass, holster: w.holster, provenance: w.provenance, licence: w.licence,
    };
    if (f) {
      entry.firearm = {
        ammo: catalog.ammo[f.ammo]?.name ?? f.ammo, action: f.action, capacity: f.capacity, extendedCapacity: f.extendedCapacity, feed: f.feed,
        modes: f.modes, interval: f.interval, rpm: Math.round(60 / f.interval), reload: f.reload, damage: f.damage, pellets: f.pellets,
        range: f.range, falloff: f.falloff, vehicleDamage: f.vehicleDamage, tireDamage: f.tireDamage, impulse: f.impulse,
        spreadHip: f.spread?.hip, spreadAim: f.spread?.aim, recoil: f.recoil?.vertical, kick: f.recoil?.kick,
        aimTime: f.handling?.aimTime, swapTime: f.handling?.swapTime, moveSpeed: f.handling?.moveSpeed,
        soundKind: f.sound?.kind, loudness: f.sound?.loudness,
      };
      entry.sound = profile && { kind: f.sound.kind, ...profile };
      entry.slots = w.slots;
    }
    if (w.melee) entry.melee = w.melee;
    if (w.throwable) entry.throwable = w.throwable;
    return entry;
  });
  writeData('weapons.json', { schema: catalog.schema, conventions: catalog.conventions, weapons,
    attachments: Object.fromEntries(Object.entries(catalog.attachments ?? {}).map(([id, a]) => [id, a.name ?? id])) });
  for (const w of weapons) copy(R('public/weapon-assets', w.model), `models/weapons/${w.model}`);
  const banks = new Set(weapons.map(w => w.sound?.bank).filter(Boolean));
  const mechs = new Set(weapons.map(w => w.sound?.mechanism).filter(Boolean));
  for (const name of readdirSync(R('public/gunshot-audio'))) {
    const m = /^(crack|body|mech|tail)_(.+)_(\d+)\.ogg$/.exec(name);
    if (!m) continue;
    const [, layer, key, take] = m;
    if (take !== '01') continue;
    if ((layer === 'mech' ? mechs.has(key) : layer === 'tail' ? key === 'street' : banks.has(key))) copy(R('public/gunshot-audio', name), `audio/gunshots/${name}`);
  }
  copy(R('public/gunshot-audio/licences.json'), 'audio/gunshots/licences.json');
  log(`${weapons.length} weapons`);
}

// ---------------------------------------------------------------------------------------------------- vehicles
{
  const source = readFileSync(R('src/game/vehicles/catalog.js'), 'utf8');
  const paints = /const PAINT = \[([^\]]+)\]/.exec(source)[1].match(/#[0-9a-f]{6}/gi);
  const labels = Object.fromEntries([...source.matchAll(/\[(\w+), \w+Seats, '([^']+)'\]/g)].map(m => [m[1], m[2]]));
  const files = { mote: 'mote_hatch', vireo: 'vireo_coupe', halden: 'halden_suv', tolvan: 'tolvan_box', linden: 'linden_saloon', skarv: 'skarv_gt' };
  const roles = { halden_suv: 'Also the ambulance (Quay Medical, cream paint) and police SUV', tolvan_box: 'Also the fire truck (Slate Fire & Rescue, red paint)',
    mote_hatch: 'Default player car; most civilian traffic', linden_saloon: 'Luxury saloon: downtown, the park and rich districts, parked cars, crime bosses', skarv_gt: 'Mid-engine sports coupe: rare in traffic, parked in the wealthy districts' };
  const vehicles = Object.entries(files).map(([key, id]) => {
    const v = readJson(R('src/vendor/vehicles', `${id}.vehicle.json`));
    const d = v.dynamics ?? {};
    const peak = (d.torqueCurve ?? []).reduce((best, [rpm, nm]) => Math.max(best, nm * rpm * 2 * Math.PI / 60 / 1000), 0);
    const peakTorque = (d.torqueCurve ?? []).reduce((best, [, nm]) => Math.max(best, nm), 0);
    const glb = `${id}_lod1.glb`;
    const lodStats = v.lodStats ?? {};
    return {
      id, label: labels[key] ?? id, role: roles[id] ?? 'Civilian traffic', model: glb,
      dimensionsM: v.dimensionsM, wheelbaseM: v.wheelbaseM, wheelRadiusM: v.wheelRadiusM,
      massKg: d.massKg, peakKw: round(peak, 0), peakTorqueNm: peakTorque, gears: d.ratios?.length, redlineRpm: d.torqueCurve?.at(-1)?.[0],
      maxSteerRad: d.maxSteerRad, brakeN: d.brakeN, grip: d.grip, drag: d.drag,
      fuel: v.fuel, cargoLitres: v.cargo?.capacityL, doors: Object.entries(v.parts ?? {}).filter(([, p]) => /door/i.test(p.node ?? '')).length,
      parts: Object.keys(v.parts ?? {}), triangles: Object.fromEntries(Object.entries(lodStats).map(([k, s]) => [k, s.triangles])),
      materials: v.materialNotes, licence: v.license, source: v.source,
    };
  });
  // the traffic mix tables are module constants in catalog.js; read them from the source text
  const table = name => { const key = `const ${name} = `, a = source.indexOf(key); if (a < 0) return null; return new Function(`return ${source.slice(a + key.length, source.indexOf(';', a))}`)(); };
  const mix = { traffic: table('TRAFFIC'), district: table('DISTRICT_TRAFFIC'), parking: table('PARKING_WEIGHTS') };
  writeData('vehicles.json', { paints, vehicles, mix });
  for (const v of vehicles) copy(R('public/vehicle-assets', v.model), `models/vehicles/${v.model}`);
  copy(R('public/vehicle-assets/mote_hatch.glb'), 'models/vehicles/mote_hatch.glb'); // the scenes car: full model with door clips
  log(`${vehicles.length} vehicles, ${paints.length} paints`);
}

// ---------------------------------------------------------------------------------------------------- animations
{
  const individuals = readJson(R('public/animal-assets/manifest.json'));
  const pick = ['cat-ginger-3', 'cat-tuxedo-5', 'dog-beagle-2', 'dog-border-collie-3', 'dog-husky-8', 'dog-dachshund-9'];
  const chosen = individuals.individuals.filter(i => pick.includes(i.id));
  const trimmed = { ...individuals, individuals: chosen.map(({ bounds, ...rest }) => ({ ...rest, bounds })) };
  mkdirSync(join(out, 'models/animals'), { recursive: true });
  writeFileSync(join(out, 'models/animals/manifest.json'), JSON.stringify(trimmed));
  for (const i of chosen) copy(R('public/animal-assets', i.file), `models/animals/${i.file}`);
  // Avatar: only the two preset looks the page offers (default courier, runner).
  const appearance = pathToFileURL(R('src/game/people/appearance.js')).href;
  const { PLAYER_PRESETS } = await import(appearance);
  const presets = ['default', 'runner'];
  const hair = readJson(R('public/avatar-assets/hair.json'));
  const clothing = readJson(R('public/avatar-assets/clothing.json'));
  const files = new Set(['asset_licenses.json', 'SYNCED.txt', 'base_body.glb', 'base_body.joints.json', 'hair.json', 'clothing.json']);
  for (const p of presets) {
    const cast = PLAYER_PRESETS[p];
    const style = hair.styles.find(s => s.id === cast.hair);
    if (style) files.add(style.file);
    for (const id of cast.outfit) files.add(clothing.items.find(i => i.id === id).file);
    for (const id of clothing.defaultUnderwear?.[cast.sex] ?? []) files.add(clothing.items.find(i => i.id === id).file);
  }
  for (const f of files) copy(R('public/avatar-assets', f), `models/avatar/${f}`);
  const clips = await import(pathToFileURL(R('src/vendor/extensions/avatar/clips.js')).href);
  const swim = await import(pathToFileURL(R('src/vendor/extensions/water/swim-clips.js')).href);
  const describe = (name, clip) => ({ name, loop: clip.loop !== false, duration: clip.duration ?? null });
  writeData('animations.json', {
    presets: presets.map(id => ({ id, ...PLAYER_PRESETS[id] })),
    humanoid: [...Object.entries(clips.CLIPS).map(([n, c]) => ({ ...describe(n, c), group: 'Locomotion and idles' })),
      ...Object.entries(swim.SWIM_CLIPS).map(([n, c]) => ({ ...describe(n, c), group: 'Swimming (C15)' }))],
    animals: chosen.map(i => ({ id: i.id, label: i.label, kind: i.kind, clips: i.clips, triangles: i.triangles, bones: i.bones, licence: i.licence })),
  });
  log(`animations: ${chosen.length} animals, ${files.size} avatar files`);
}

// ---------------------------------------------------------------------------------------------------- radio
{
  const stations = readJson(R('public/audio/radio/stations.json'));
  const provenance = readJson(R('public/audio/radio/provenance.json'));
  const byFile = new Map(provenance.tracks.map(t => [t.file, t]));
  const list = stations.stations.map(s => {
    const mapTrack = (t, kind) => {
      const file = t.src[0];
      const p = byFile.get(file);
      copy(R('public/audio/radio', file), `audio/radio/${file}`);
      return { kind, title: t.title, artist: t.artist, file, duration: t.duration,
        credit: p ? { licence: p.licence ?? provenance.licence, model: p.model, modelLicence: p.model_licence, seed: p.seed, prompt: p.prompt,
          lyrics: p.lyrics, lyricsOrigin: p.lyrics_origin, kindOfTrack: p.kind, lufs: p.postprocess?.measured_lufs } :
          { licence: 'CC0-1.0', note: 'Procedural placeholder test signal' } };
    };
    return { id: s.id, name: s.name, frequency: s.frequency, genre: s.genre, mood: s.mood, color: s.color, placeholder: !!s.placeholder,
      tracks: s.tracks.map(t => mapTrack(t, 'track')), dj: (s.dj ?? []).map(t => mapTrack(t, 'dj')), ads: (s.ads ?? []).map(t => mapTrack(t, 'ad')),
      rotation: s.rotation ?? null };
  });
  writeData('radio.json', { note: stations.note, licence: provenance.licence, generatedWith: provenance.generated_with,
    modelLicence: provenance.model_licence, provenanceNote: provenance.note, stations: list });
  copy(R('public/audio/radio/stations.json'), 'audio/radio/stations.json'); // the game's own manifest, played by the live radio
  log(`${list.length} radio stations`);
}

// ---------------------------------------------------------------------------------------------------- animals
{
  const imp = path => import(pathToFileURL(R(path)).href);
  const { FAUNA_SPECIES, FAUNA_CUES, FAUNA_BUDGETS } = await imp('src/vendor/extensions/fauna/species.js');
  const { HABITAT_FAUNA, cityFaunaZones } = await imp('src/game/animals/zones.js');
  const { clipFor, ANIMAL_TIERS } = await imp('src/game/animals/logic.js');
  const { C16_TIERS } = await imp('src/game/animals/sites.js');
  const { generateCity } = await imp('src/game/city/generate.js');
  const manifest = readJson(R('public/animal-assets/manifest.json'));
  const hasModel = new Set(manifest.individuals.map(i => i.kind));
  const habitats = {};
  for (const [kind, list] of Object.entries(HABITAT_FAUNA)) for (const [species, weight] of list) (habitats[species] ??= []).push({ kind, weight });
  const zoneCounts = {};
  for (const zone of cityFaunaZones(generateCity({ expanded: true }), { available: new Set(Object.keys(FAUNA_SPECIES)) })) zoneCounts[zone.kind] = (zoneCounts[zone.kind] ?? 0) + 1;
  const gaits = ['idle', 'walk', 'run', 'sit', 'lie', 'eat'];
  const clipTable = Object.fromEntries(FAUNA_CUES.map(cue => [cue, Object.fromEntries(gaits.map(gait => [gait, clipFor({ gait, cue })]))]));
  writeData('animals.json', {
    species: Object.entries(FAUNA_SPECIES).map(([id, s]) => ({ id, ...s, model: hasModel.has(id), inGame: hasModel.has(id) || id === 'pigeon', habitats: habitats[id] ?? [] })),
    cues: FAUNA_CUES, clipTable, habitats: HABITAT_FAUNA, zoneCounts, budgets: FAUNA_BUDGETS, animalTiers: ANIMAL_TIERS, birdTiers: C16_TIERS,
    individuals: manifest.individuals.map(i => ({ id: i.id, kind: i.kind, label: i.label, species: i.species, withers: i.withers, mass: i.mass, size: i.size, reference: i.reference, licence: i.licence })),
  });
  log(`animals: ${Object.keys(FAUNA_SPECIES).length} species, ${Object.values(zoneCounts).reduce((a, b) => a + b, 0)} city zones`);
}

// ---------------------------------------------------------------------------------------------------- city
{
  const { generateCity } = await import(pathToFileURL(R('src/game/city/generate.js')).href);
  const { DISTRICTS } = await import(pathToFileURL(R('src/game/city/districts.js')).href);
  const scale = await import(pathToFileURL(R('src/game/city/scale.js')).href);
  const city = generateCity({ expanded: true });
  const block = b => ({ x: round(b.x, 1), z: round(b.z, 1), district: b.district ?? 'downtown', plaza: !!b.plaza,
    buildings: (b.buildings ?? []).map(q => [round(q.x, 1), round(q.z, 1), round(q.width, 1), round(q.depth, 1), q.height, q.color]) });
  const blocks = [...city.blocks, ...city.districtBlocks].map(block);
  // one drawn centre-line segment per road section: both lanes of a section snap to the road axis and merge
  const near = (list, v) => list.reduce((best, c) => Math.abs(c - v) < Math.abs(best - v) ? c : best, list[0]);
  const nodes = new Map(city.laneGraph.nodes.map(n => [n.id, n]));
  const merged = new Map();
  // speed 5 = turn arcs inside junctions; >= 20 = the elevated highway, drawn from its own plan below
  for (const e of city.laneGraph.edges) {
    if (e.speedLimit <= 5 || e.speedLimit >= 20) continue;
    const a = nodes.get(e.from), b = nodes.get(e.to);
    const horizontal = Math.abs(a.x - b.x) > Math.abs(a.z - b.z);
    const axis = horizontal ? near(city.roadCoordinates.z, (a.z + b.z) / 2) : near(city.roadCoordinates.x, (a.x + b.x) / 2);
    const lo = Math.min(horizontal ? a.x : a.z, horizontal ? b.x : b.z), hi = Math.max(horizontal ? a.x : a.z, horizontal ? b.x : b.z);
    const key = `${horizontal ? 'h' : 'v'}${axis}:${Math.round(lo)}:${Math.round(hi)}`;
    const old = merged.get(key);
    if (!old) merged.set(key, { horizontal, axis, lo, hi, speed: e.speedLimit, district: e.district });
    else old.speed = Math.max(old.speed, e.speedLimit);
  }
  const roads = [...merged.values()].map(r => r.horizontal ? [round(r.lo, 1), r.axis, round(r.hi, 1), r.axis, r.speed] : [r.axis, round(r.lo, 1), r.axis, round(r.hi, 1), r.speed]);
  const shape = s => s.type === 'rect' ? { rect: [...s.min, ...s.max] } : s.type === 'ellipse' ? { ellipse: { center: s.center, radius: s.radius } } : { polygon: s.points };
  const water = city.water.bodies.map(b => ({ id: b.id, kind: b.kind, style: b.style, ...shape(b.shape) }));
  const highway = city.highway.stations.map(s => [round(s.x, 1), round(s.z, 1), round(s.y, 1)]);
  const real = scale.REAL_SCALE, legacy = scale.LEGACY_SCALE;
  const streets = Object.fromEntries(Object.entries(real.streets).map(([k, s]) => [k, { strips: s.strips, row: scale.rightOfWay(s),
    kerb: scale.kerbToKerb(s), lanesPerDirection: s.lanesPerDirection, speed: s.speed }]));
  writeData('city.json', {
    seed: city.seed, grid: city.grid, roadWidth: city.grid.roadWidth, cityEdge: city.cityEdge, streetEdge: city.streetEdge,
    roadCoordinates: city.roadCoordinates, blocks, roads, water, highway, landmarks: city.landmarks.map(l => ({ name: l.name, x: round(l.x, 1), z: round(l.z, 1) })),
    districts: DISTRICTS, hospitals: city.spawns.hospitals.map(h => ({ x: round(h.position[0], 1), z: round(h.position[2], 1) })),
    counts: { blocks: blocks.length, buildings: blocks.reduce((s, b) => s + b.buildings.length, 0), laneEdges: city.laneGraph.edges.length,
      tiles: city.tiles.size, intersections: city.laneGraph.intersections.length ?? null },
    scale: { legacy, real: { ...real, streets }, tile: real.tile },
  });
  log(`city: ${blocks.length} blocks, ${roads.length} road segments`);
}

// ---------------------------------------------------------------------------------------------------- real city (?world=real)
{
  const { generateRealCity, realCityStats } = await import(pathToFileURL(R('src/game/city/real-city.js')).href);
  const city = generateRealCity();
  const stats = realCityStats(city);
  const shape = s => s.type === 'ellipse' ? { ellipse: { center: s.center, radius: s.radius } } : s.type === 'rect' ? { rect: [...s.min, ...s.max] } : { polygon: s.points };
  const stops = city.transitData.stops.map(s => ({ id: s.id, name: s.name, x: round(s.at[0], 1), z: round(s.at[1], 1) }));
  writeData('realcity.json', {
    bounds: city.bounds, edge: city.cityEdge, stats,
    roads: city.roadSurfaces.map(r => r.map(v => round(v, 1))),
    blocks: city.blocks.map(b => ({ district: b.realDistrict ?? b.district, rect: b.extent.map(v => round(v, 1)) })),
    sites: city.sites.map(s => ({ a: s.archetype, name: s.name, h: round(s.height ?? 0, 1), r: [...s.bounds.min, ...s.bounds.max].map(v => round(v, 1)) })),
    water: city.water.bodies.map(b => ({ id: b.id, kind: b.kind, ...shape(b.shape) })),
    districts: city.districts.map(d => ({ id: d.id, size: d.size, blocks: d.stats.blocks, lots: d.stats.lots, streetShare: d.stats.streetShare, polygon: d.polygon.map(p => p.map(v => round(v, 1))) })),
    anchors: Object.entries(city.anchors).map(([name, a]) => ({ name, kind: a.kind, x: round(a.position[0], 1), z: round(a.position[2], 1) })),
    stations: city.policeStations.map(p => ({ name: p.name, kind: p.kind, x: round(p.x, 1), z: round(p.z, 1) })),
    transit: { stops, lines: city.transitData.lines.map(l => ({ id: l.id, name: l.name, color: l.color, loop: !!l.loop, stops: l.stops, back: l.return ?? [], capacity: l.vehicle?.capacity ?? null, service: l.service })) },
  });
  const legacy = JSON.parse(readFileSync(R('src/game/transit/data/opencity.transit.json'), 'utf8'));
  writeData('transit.json', {
    legacy: { stops: legacy.stops.length, lines: legacy.lines.map(l => ({ id: l.id, name: l.name, mode: l.mode, stops: l.stops.length })) },
    real: { stops: stops.length, lines: city.transitData.lines.map(l => ({ id: l.id, name: l.name, mode: l.mode, stops: l.stops.length + (l.return?.length ?? 0), loop: !!l.loop, service: l.service, capacity: l.vehicle?.capacity ?? null })) },
  });
  log(`real city: ${stats.sites} sites, ${stops.length} bus stops, ${Object.keys(city.anchors).length} anchors`);
}

// ---------------------------------------------------------------------------------------------------- business robbery
{
  const { typeDef, BUSINESS_TYPES } = await import(pathToFileURL(R('src/vendor/extensions/business/types.js')).href);
  const rows = BUSINESS_TYPES.map(id => typeDef(id)).filter(d => d?.robbery?.robbable).map(d => ({
    id: d.id, label: d.label, category: d.category ?? 'retail', register: d.register, durationS: d.robbery.durationS, cooldownS: d.robbery.cooldownS,
    payout: d.robbery.payout, alarmDelayS: d.robbery.alarmDelayS, clerkFlees: d.robbery.clerkFlees, vault: d.vault ? { cash: d.vault.cash, drillS: d.vault.drillS } : null }));
  writeData('robbery.json', { types: rows, total: BUSINESS_TYPES.length });
  log(`robbery: ${rows.length} robbable business types`);
}

// ---------------------------------------------------------------------------------------------------- site images
if (existsSync(D('content/img'))) for (const name of readdirSync(D('content/img'))) copy(D('content/img', name), `img/${name}`);
for (const name of readdirSync(D('content/models/bevy'))) copy(D('content/models/bevy', name), `models/bevy/${name}`);

// ---------------------------------------------------------------------------------------------------- docs
const DOC_SKIP = new Set(['evidence']);
const docs = [];
function titleOf(text, fallback) {
  const m = /^#\s+(.+)$/m.exec(text);
  return (m ? m[1] : fallback).replace(/[`*_]/g, '').trim();
}
function summaryOf(text) {
  const body = text.replace(/^#.*$/m, '').split(/\n\s*\n/).map(s => s.trim()).find(s => s && !/^[#|>\-*`[]/.test(s));
  return (body ?? '').replace(/[`*_[\]]/g, '').replace(/\(.*?\)/g, '').slice(0, 220);
}
function addDoc({ id, file, repo, group, order = 0, own = false }) {
  const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const dest = join(out, 'docs', `${id}.md`);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, text);
  docs.push({ id, repo, own, group, order, title: titleOf(text, id), summary: summaryOf(text), words: text.split(/\s+/).length,
    headings: [...text.matchAll(/^#{2,3}\s+(.+)$/gm)].map(m => m[1].replace(/[`*_]/g, '')).slice(0, 40), text });
}
function walk(dir, rel = '') {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    if (name.isDirectory()) { if (!DOC_SKIP.has(name.name) && !(rel === '' && name.name === 'evidence')) walk(join(dir, name.name), posix.join(rel, name.name)); continue; }
    if (!name.name.endsWith('.md')) continue;
    const id = posix.join(rel, name.name.replace(/\.md$/, ''));
    const group = rel === 'research' ? 'Research' : rel === 'milestones' ? 'Milestones' : rel === 't6a' ? 'Test runbooks' : rel === 'releases' ? 'Releases'
      : /TEST_REPORT|RETEST|RESULTS|SMOKE_FIXES|TEST_SCENARIOS/.test(name.name) ? 'Test reports'
        : /^(GOALS|PLAN|MILESTONES|PROJECT_REVIEW|W0_WORLD|VEHICLE_SYSTEM|GPU_FARM|CITY_LOOP)/.test(name.name) ? 'Project' : 'Lane notes';
    addDoc({ id, file: join(dir, name.name), repo: posix.join('docs', id + '.md'), group });
  }
}
walk(R('docs'));
addDoc({ id: 'README', file: R('README.md'), repo: 'README.md', group: 'Project', order: -3 });
addDoc({ id: 'LICENSE-NOTES', file: R('LICENSE-NOTES.md'), repo: 'LICENSE-NOTES.md', group: 'Project', order: -1 });
// Architecture overviews written for the site (site/content/architecture/*.md)
const archDir = D('content/architecture');
const archOrder = ['overview', 'game-loop', 'systems-and-kits', 'quality-tiers', 'streaming-lod', 'gpu-farm', 'city-generation'];
for (const name of readdirSync(archDir).filter(n => n.endsWith('.md'))) {
  const id = name.replace(/\.md$/, '');
  addDoc({ id: `architecture/${id}`, file: join(archDir, name), repo: `content/architecture/${name}`, own: true, group: 'Architecture', order: archOrder.indexOf(id) });
}
addDoc({ id: 'SITE', file: D('content/site.md'), repo: 'content/site.md', own: true, group: 'Project', order: -4 });
// docs.json has no body text (small); search.json has the lower-cased text, loaded when the first query is typed.
const unique = docs;
writeData('docs.json', unique.map(({ text, ...d }) => d));
writeData('search.json', unique.map(d => ({ id: d.id, t: d.text.toLowerCase().replace(/[`*_#|]/g, ' ').replace(/\s+/g, ' ').slice(0, 60000) })));
log(`${unique.length} documents`);

// ---------------------------------------------------------------------------------------------------- milestones and status
{
  const milestones = readdirSync(R('docs/milestones')).filter(n => /^\d+\.\d+\.md$/.test(n)).sort().map(n => {
    const text = readFileSync(R('docs/milestones', n), 'utf8').replace(/\r\n/g, '\n');
    const items = [...text.matchAll(/^- \[( |x)\] (.+)$/gm)].map(m => ({ done: m[1] === 'x', text: m[2].replace(/\*\*/g, '') }));
    return { version: n.replace(/\.md$/, ''), title: titleOf(text, n), intro: summaryOf(text), items };
  });
  const current = existsSync(R('docs/milestones/master.txt')) ? readFileSync(R('docs/milestones/master.txt'), 'utf8').trim() : null;
  writeData('milestones.json', { master: current, milestones });
}

// ---------------------------------------------------------------------------------------------------- systems and kits
{
  const lock = readJson(R('vendor.lock.json'));
  const first = text => {
    const comment = text.split('\n').filter(l => l.startsWith('//')).map(l => l.replace(/^\/\/\s?/, '')).join(' ').trim();
    if (comment) return comment;
    const para = text.replace(/^#.*$/m, '').split(/\n\s*\n/).map(s => s.trim()).find(s => s && !/^[|`]/.test(s));
    return para ?? '';
  };
  const describeDir = dir => {
    const readme = ['README.md'].map(n => join(dir, n)).find(existsSync);
    const index = join(dir, 'index.js');
    const text = readme ? readFileSync(readme, 'utf8') : existsSync(index) ? readFileSync(index, 'utf8') : '';
    const clean = first(text).replace(/\s+/g, ' ');
    const files = readdirSync(dir).filter(n => n.endsWith('.js')).length;
    return { description: clean.slice(0, 380), files };
  };
  const extDir = R('src/vendor/extensions');
  const extensions = readdirSync(extDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => ({ name: d.name, ...describeDir(join(extDir, d.name)) }));
  const own = readdirSync(R('src/systems'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => ({ name: d.name, ...describeDir(join(R('src/systems'), d.name)) }));
  const gameModules = readdirSync(R('src/game'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
  writeData('systems.json', { sources: lock.sources, extensions, own, gameModules });
  log(`${extensions.length} vendored kits, ${own.length} own systems`);
}

// ---------------------------------------------------------------------------------------------------- credits
{
  const groups = [];
  const chars = readJson(R('public/assets/characters/licences.json'));
  const countBy = (list, f) => list.reduce((m, x) => (m[f(x)] = (m[f(x)] ?? 0) + 1, m), {});
  groups.push({ id: 'characters', title: 'Characters, clothing, hair and hats', summary: 'MakeHuman system assets and CharacterCreator GLBs; every file CC0-1.0.',
    licences: countBy(chars.assets, a => a.licence), url: 'http://www.makehumancommunity.org',
    rows: chars.assets.map(a => ({ file: a.file, kind: a.kind, licence: a.licence, author: a.author, source: a.source })) });
  const gun = readJson(R('public/gunshot-audio/licences.json'));
  groups.push({ id: 'gunshots', title: 'Gunshot audio', summary: gun.note, licences: countBy(gun.files, f => f.licence),
    rows: gun.files.map(f => ({ file: f.file, kind: f.layer, licence: f.licence, author: f.author, source: f.source })) });
  const radio = readJson(R('public/audio/radio/provenance.json'));
  groups.push({ id: 'radio', title: 'Radio music', summary: `${radio.generated_with}. ${radio.note}`, licences: { [radio.licence]: radio.tracks.length },
    rows: radio.tracks.map(t => ({ file: t.file, kind: t.kind, licence: t.licence ?? radio.licence, author: `${t.model} (seed ${t.seed}); original lyrics`, source: t.station_name })) });
  const audio = readJson(R('public/audio/manifest.json'));
  const sp = audio.sampleProvenance;
  if (sp) groups.push({ id: 'sfx', title: 'Impact, footstep and glass samples', summary: `GameSystems ${sp.repository}; ${sp.license}`,
    licences: { [sp.license]: sp.samples.length }, rows: sp.samples.map(s => ({ file: s.file, kind: 'sample', licence: sp.license, author: 'GameSystems', source: s.source })) });
  const wcat = readJson(R('src/vendor/extensions/weapons/catalog.json'));
  groups.push({ id: 'weapons', title: 'Weapon models', summary: 'Original fictional designs built in Blender by scripts; no real makes, logos or silhouettes.',
    licences: countBy(wcat.weapons, w => w.licence), rows: wcat.weapons.map(w => ({ file: w.model.lod0, kind: w.class, licence: w.licence, author: w.provenance?.author, source: w.provenance?.source })) });
  const veh = readJson(join(out, 'data/vehicles.json')).vehicles;
  groups.push({ id: 'vehicles', title: 'Vehicle models', summary: 'Original geometry and materials generated by Blender scripts (GameSystems).',
    licences: countBy(veh, v => String(v.licence).split(' ')[0]), rows: veh.map(v => ({ file: v.model, kind: 'vehicle', licence: String(v.licence).split(' - ')[0], author: 'OpenCity / GameSystems', source: v.source })) });
  const animals = readJson(R('public/animal-assets/manifest.json'));
  groups.push({ id: 'animals', title: 'Cats and dogs', summary: 'Baked from creature-kit (MIT code); the generated animals are CC0-1.0. No third-party meshes or scans.',
    licences: countBy(animals.individuals, a => a.licence), rows: animals.individuals.map(a => ({ file: a.file, kind: a.kind, licence: a.licence, author: 'creature-kit (procedural)', source: a.reference })) });
  const voiceDir = R('public/audio/voices');
  const voicePack = readdirSync(voiceDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => ({ id: d.name, lines: readdirSync(join(voiceDir, d.name), { recursive: true }).filter(f => /\.(ogg|opus|mp3|wav)$/.test(f)).length })).sort((a, b) => a.id.localeCompare(b.id));
  const voiceTotal = voicePack.reduce((n, v) => n + v.lines, 0);
  writeData('people.json', { voices: voicePack, lines: voiceTotal });
  groups.push({ id: 'voices', title: 'NPC voice pack', summary: 'Synthetic speech from Kokoro-82M by hexgrad (Apache-2.0 weights and stock voice styles) run through kokoro-onnx (MIT). No real person was cloned. The line text is original; the generated audio is CC0-1.0 (see public/audio/voices/LICENSE.txt in the game repository).',
    licences: { 'CC0-1.0': voiceTotal }, url: 'https://huggingface.co/hexgrad/Kokoro-82M', rows: voicePack.map(v => ({ file: `audio/voices/${v.id}/ (${v.lines} lines)`, kind: 'voice', licence: 'CC0-1.0 audio; Apache-2.0 model', author: 'Kokoro-82M (hexgrad)', source: 'tools/voices/generate.py' })) });
  const facade = readJson(R('public/facade-assets/licences.json'));
  groups.push({ id: 'facades', title: 'Building facade materials', summary: facade.note, licences: countBy(facade.files, f => f.licence),
    rows: facade.files.map(f => ({ file: f.file, kind: f.kind, licence: f.licence, author: f.author, source: (f.sources ?? []).slice(0, 2).join(', ') })) });
  groups.push({ id: 'trees', title: 'Street trees', summary: 'Oak and conifer LOD1 models. Branch and leaf geometry generated with EZ-Tree (MIT, Copyright (c) 2024 Daniel Greenheck); bark and foliage textures are original to this project. The EZ-Tree notice ships with the files.',
    licences: { MIT: 2 }, url: 'https://github.com/dgreenheck/ez-tree', rows: ['oak-lod1.glb', 'conifer-lod1.glb'].map(f => ({ file: f, kind: 'tree', licence: 'MIT', author: 'EZ-Tree (Daniel Greenheck); atlas forest family', source: 'https://github.com/dgreenheck/ez-tree' })) });
  const versionShots = (id, title, pin, summary, files) => groups.push({ id, title, summary, licences: { MIT: files.length }, url: pin.repo,
    rows: files.map(file => ({ file: `img/${file}`, kind: 'screenshot', licence: 'MIT', author: 'OpenCity', source: pin.repo })) });
  const otherPins = JSON.parse(readFileSync(join(here, 'versions.lock.json'), 'utf8'));
  versionShots('unity-shots', 'Pictures of the Unity version', otherPins.unity, 'Screenshots from the test runs kept in the OpenCityUnity repository. No Unity Asset Store content.', ['unity-walk.jpg', 'unity-shelter.jpg', 'unity-motorcycle.jpg', 'unity-mission.jpg']);
  versionShots('bevy-shots', 'Pictures of the Bevy version', otherPins.bevy, 'Screenshots of the Bevy version. The city and car models are MIT, textures and lettering are drawn by its own code.', ['bevy-driving.png', 'bevy-motorbike.png', 'bevy-helicopter.png', 'bevy-hideout.png', 'bevy-downtown.png', 'bevy-sloop.png', 'bevy-pontoon.png', 'bevy-diving.png', 'bevy-airboat.png', 'bevy-over-city.png', 'bevy-seaplane.png', 'bevy-parachute.png', 'bevy-tower-roof.png', 'bevy-army.png', 'bevy-depot.png', 'bevy-police-boat.png', 'bevy-police-boat-taken.png', 'bevy-jetski.png', 'bevy-fireworks.png', 'bevy-concert.png', 'bevy-market.png', 'bevy-fishing.png', 'bevy-ranger.png', 'bevy-snake.png', 'bevy-ponies.png', 'bevy-lake-floor.png', 'bevy-farm.png', 'bevy-farm-field.png', 'bevy-horses-race.png', 'bevy-zoo.png', 'bevy-hunting.png', 'bevy-gators.png', 'bevy-dog.png', 'bevy-taxi.png', 'bevy-intro.png', 'bevy-breeds.png', 'bevy-bicycle.png', 'bevy-bus-shift.png', 'bevy-shadows.png', 'bevy-first-person.png', 'bevy-street-groups.png', 'bevy-crash-replay.png', 'bevy-traffic-stop.png', 'bevy-snow.png', 'bevy-snow-tracks.png', 'bevy-snow-clothes.png', 'bevy-city-park.png', 'bevy-car-park.png', 'bevy-football.png', 'bevy-hoop.png', 'bevy-cockpit.png', 'bevy-heli-boat.png', 'bevy-ambulance.png', 'bevy-title.png', 'bevy-tow.png', 'bevy-gamepad.png', 'bevy-map.png']);
  const bevyModels = readdirSync(join(here, 'content/models/bevy')).filter(f => f !== 'LICENSE.txt');
  groups.push({ id: 'bevy-vehicles', title: 'Vehicle models and pictures of the Bevy version', summary: 'Meshes and skins from OpenCityBevy (made there from numbers by its own scripts, no outside model or texture; MIT), stored here with the paint colour applied. The pictures on the vehicles page are drawn from them.',
    licences: { MIT: bevyModels.length }, url: otherPins.bevy.repo, rows: bevyModels.map(file => ({ file: `models/bevy/${file}`, kind: 'vehicle', licence: 'MIT', author: 'OpenCity', source: otherPins.bevy.repo })) });
  const animalShots = readdirSync(join(here, 'content/img')).filter(f => f.startsWith('bevy-a-'));
  versionShots('bevy-animal-pictures', 'Animal pictures of the Bevy version', otherPins.bevy, 'Drawn from the model code of the animals in OpenCityBevy, or cut from the picture sheets kept in its repository. All shapes are made by the project\'s own code; no outside model or texture.', animalShots);
  const assetLic = readJson(R('public/avatar-assets/asset_licenses.json'));
  writeData('credits.json', { groups, avatarAssets: { count: assetLic.length, licences: countBy(assetLic, a => a.license) },
    code: 'OpenCity and GameSystems code: MIT. CharacterCreator: MIT snapshot (see LICENSE-NOTES).' });
  log(`credits: ${groups.length} groups`);
}

let commit = '';
try { commit = execFileSync('git', ['-C', here, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* not a git checkout */ }
const pins = JSON.parse(readFileSync(join(here, 'versions.lock.json'), 'utf8'));
writeData('versions.json', pins);
{ // Bevy build history and plan. Every owner build gets one new entry in content/builds.json; the pinned build must be there.
  const builds = JSON.parse(readFileSync(join(here, 'content/builds.json'), 'utf8'));
  if (!builds.some(b => pins.bevy.sha.startsWith(b.commit))) throw new Error(`content/builds.json has no entry for the Bevy pin ${pins.bevy.sha.slice(0, 8)}`);
  writeData('builds.json', builds);
  writeData('roadmap.json', JSON.parse(readFileSync(join(here, 'content/roadmap.json'), 'utf8')));
}
writeData('build.json', { builtAt: new Date().toISOString().slice(0, 10), repo: REPO, docsRepo: 'https://github.com/kblood/OpenCity-docs', commit, opencity: pinned });
log(`done: ${(bytes / 1048576).toFixed(1)} MB of assets copied into site/public (relative to ${relative(here, out)})`);
