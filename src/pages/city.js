import { chrome, $, h, getJSON, fmt, fail, ready, REPO, PLAY } from '../common.js';
import { drawRealMap, attachPanZoom, SITE_GROUPS, groupOf } from '../real-map.js';

chrome('city');
const app = $('#app');
const STRIP_COLOR = { sidewalk: '#9aa3ad', verge: '#5d8a5b', bike: '#3fa37a', parking: '#5f6f82', lane: '#2c3440', turn: '#47566b', median: '#6f8d5a' };
const CLASS = [
  { key: 'arterial', label: 'Arterial (13.9 to 15.3 m/s)', color: '#ffb454', min: 13, width: 1.0 },
  { key: 'feeder', label: 'Feeder (11.1 m/s)', color: '#5ad0ff', min: 10.5, width: 0.9 },
  { key: 'local', label: 'Local street (8.3 m/s)', color: '#6b7a8c', min: 0, width: 0.8 },
];
const classOf = speed => CLASS.find(c => speed >= c.min);

function drawMap(canvas, city, layers, view, hover) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = canvas.clientWidth, hgt = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(hgt * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(hgt * dpr); }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#18212b'; ctx.fillRect(0, 0, w, hgt);
  const s = view.scale;
  const X = x => (x - view.cx) * s + w / 2, Y = z => (z - view.cz) * s + hgt / 2;
  const island = city.grid.pitch - city.roadWidth;
  // district ground
  if (layers.districts) {
    for (const b of city.blocks) {
      ctx.fillStyle = city.districts[b.district]?.color ?? '#333';
      ctx.fillRect(X(b.x - city.grid.pitch / 2), Y(b.z - city.grid.pitch / 2), city.grid.pitch * s, city.grid.pitch * s);
    }
  }
  // roads: band per class, drawn local first so arterials sit on top
  if (layers.roads) {
    ctx.lineCap = 'butt';
    for (const cls of [...CLASS].reverse()) {
      ctx.strokeStyle = layers.hierarchy ? cls.color : '#2b3541';
      ctx.globalAlpha = layers.hierarchy ? 0.9 : 1;
      ctx.lineWidth = Math.max(1, (layers.hierarchy ? city.roadWidth * cls.width * 0.55 : city.roadWidth) * s);
      ctx.beginPath();
      for (const [x1, z1, x2, z2, speed] of city.roads) {
        if (classOf(speed) !== cls) continue;
        ctx.moveTo(X(x1), Y(z1)); ctx.lineTo(X(x2), Y(z2));
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // blocks (islands) and buildings
  if (layers.blocks) {
    for (const b of city.blocks) {
      ctx.fillStyle = b.plaza ? '#7e8b63' : (city.districts[b.district]?.pavement ?? '#999');
      ctx.globalAlpha = layers.districts ? 0.55 : 0.85;
      ctx.fillRect(X(b.x - island / 2), Y(b.z - island / 2), island * s, island * s);
    }
    ctx.globalAlpha = 1;
  }
  // water drawn over blocks that sit in it
  ctx.fillStyle = '#245a86';
  for (const body of city.water) {
    ctx.beginPath();
    const sh = body.ellipse ?? body.shape ?? body;
    const pts = sh.points ?? sh.polygon;
    if (Array.isArray(body.rect)) { const [x0, z0, x1, z1] = body.rect; ctx.rect(X(x0), Y(z0), (x1 - x0) * s, (z1 - z0) * s); }
    else if (Array.isArray(pts)) pts.forEach(([x, z], i) => i ? ctx.lineTo(X(x), Y(z)) : ctx.moveTo(X(x), Y(z)));
    else if (sh.center && sh.radius) { const [rx, rz] = Array.isArray(sh.radius) ? sh.radius : [sh.radius, sh.radius]; ctx.ellipse(X(sh.center[0]), Y(sh.center[1]), rx * s, rz * s, 0, 0, Math.PI * 2); }
    else if (sh.min && sh.max) ctx.rect(X(sh.min[0]), Y(sh.min[1]), (sh.max[0] - sh.min[0]) * s, (sh.max[1] - sh.min[1]) * s);
    else if (sh.x0 !== undefined) ctx.rect(X(sh.x0), Y(sh.z0), (sh.x1 - sh.x0) * s, (sh.z1 - sh.z0) * s);
    ctx.fill();
  }
  if (layers.buildings) {
    for (const b of city.blocks) for (const [x, z, bw, bd, height, color] of b.buildings) {
      ctx.fillStyle = color; ctx.fillRect(X(x - bw / 2), Y(z - bd / 2), bw * s, bd * s);
    }
  }
  if (layers.highway) {
    ctx.strokeStyle = '#d9b27c'; ctx.lineWidth = Math.max(2, 9 * s); ctx.setLineDash([]);
    ctx.beginPath(); city.highway.forEach(([x, z], i) => i ? ctx.lineTo(X(x), Y(z)) : ctx.moveTo(X(x), Y(z))); ctx.closePath(); ctx.stroke();
  }
  ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  if (layers.labels) {
    for (const l of city.landmarks) {
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(X(l.x), Y(l.z), 4, 0, 7); ctx.fill();
      ctx.strokeText(l.name, X(l.x), Y(l.z) - 8); ctx.fillText(l.name, X(l.x), Y(l.z) - 8);
    }
    for (const h2 of city.hospitals) { ctx.fillStyle = '#ff6b6b'; ctx.fillRect(X(h2.x) - 4, Y(h2.z) - 4, 8, 8); }
    ctx.fillStyle = '#cfe3f5';
    const names = new Map();
    for (const b of city.blocks) { const e = names.get(b.district) ?? { x: 0, z: 0, n: 0 }; e.x += b.x; e.z += b.z; e.n++; names.set(b.district, e); }
    ctx.globalAlpha = 0.9; ctx.font = '700 13px system-ui, sans-serif';
    for (const [id, e] of names) { if (id === 'downtown') continue; const t = city.districts[id].name; ctx.strokeStyle = '#000b'; ctx.lineWidth = 4; ctx.strokeText(t, X(e.x / e.n), Y(e.z / e.n)); ctx.fillText(t, X(e.x / e.n), Y(e.z / e.n)); }
    const d = city.districts.downtown.name; ctx.strokeText(d, X(0), Y(-26)); ctx.fillText(d, X(0), Y(-26));
    ctx.globalAlpha = 1;
  }
  if (hover) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(X(hover.x - island / 2), Y(hover.z - island / 2), island * s, island * s); }
  // scale bar
  const bar = [50, 100, 200, 500].find(m => m * s > 70) ?? 500;
  ctx.fillStyle = '#e6edf3'; ctx.fillRect(14, hgt - 22, bar * s, 3); ctx.textAlign = 'left'; ctx.font = '12px system-ui'; ctx.fillText(`${bar} m`, 14, hgt - 28);
}

function crossSection(name, street, pxPerM, maxRow) {
  const height = 46, width = Math.ceil(maxRow * pxPerM) + 2;
  let x = 0;
  const parts = street.strips.map(strip => {
    const wpx = strip.width * pxPerM, rect = `<rect x="${x.toFixed(1)}" y="8" width="${wpx.toFixed(1)}" height="22" fill="${STRIP_COLOR[strip.kind]}" stroke="#0b0f14" stroke-width=".6"><title>${strip.kind} ${strip.width} m</title></rect>`;
    x += wpx; return rect;
  }).join('');
  return `<svg viewBox="0 0 ${width} ${height}" width="100%" style="max-width:${width}px" role="img" aria-label="${name} cross-section">${parts}<text x="0" y="42">${name}: ${street.row} m right of way, ${street.kerb} m kerb to kerb</text></svg>`;
}

try {
  const [city, ms, real2] = await Promise.all([getJSON('city.json'), getJSON('milestones.json'), getJSON('realcity.json')]);
  const { legacy, real } = city.scale;
  const districtCounts = {};
  for (const b of city.blocks) districtCounts[b.district] = (districtCounts[b.district] ?? 0) + 1;
  const edge = city.cityEdge;
  const streetList = Object.entries(real.streets);
  const maxRow = Math.max(...streetList.map(([, s]) => s.row));
  const legacyStreet = { strips: [{ kind: 'sidewalk', width: legacy.grid.sidewalk }, { kind: 'lane', width: legacy.grid.roadWidth / 2 }, { kind: 'lane', width: legacy.grid.roadWidth / 2 }, { kind: 'sidewalk', width: legacy.grid.sidewalk }],
    row: legacy.grid.roadWidth + 2 * legacy.grid.sidewalk, kerb: legacy.grid.roadWidth };

  const blockRects = [
    ['Today: island', legacy.grid.pitch - legacy.grid.roadWidth, legacy.grid.pitch - legacy.grid.roadWidth], ...Object.entries(real.districts).map(([k, d]) => [`Real ${k}`, d.block[0], d.block[1]]),
  ];
  const bx = 3; // px per metre
  const blockSvg = (() => {
    let x = 4, row = 0, y = 4, maxH = 0;
    const out = [];
    for (const [label, bw, bh] of blockRects) {
      if (x + bw * bx > 900) { x = 4; y += maxH + 30; maxH = 0; }
      const isOld = label.startsWith('Today');
      out.push(`<rect x="${x}" y="${y}" width="${bw * bx}" height="${bh * bx}" fill="${isOld ? '#ffb454' : '#5ad0ff'}" fill-opacity=".35" stroke="${isOld ? '#ffb454' : '#5ad0ff'}"/>
        <text x="${x + 4}" y="${y + bh * bx + 14}">${label} ${bw} x ${bh} m</text>`);
      x += bw * bx + 14; maxH = Math.max(maxH, bh * bx); row++;
    }
    return `<svg viewBox="0 0 900 ${y + maxH + 30}" width="100%" role="img" aria-label="Block sizes to scale">${out.join('')}</svg>`;
  })();

  app.replaceChildren(
    h('h1', {}, 'City design'),
    h('p', { class: 'lede' }, 'The game has two cities. The default, legacy city is a compact seeded grid (seed ' + city.seed + '); the real-scale city (?world=real) is 1.22 km across with realistic street widths, block sizes and building sizes. Both maps on this page are drawn from the game\'s own generators (src/game/city), not by hand. The legacy city comes first, the real city below it.'),
    h('h2', {}, 'Legacy city (the default)'),
    h('div', { class: 'toolbar', id: 'layers' }),
    h('div', { class: 'mapwrap' }, h('canvas', { id: 'map', style: `aspect-ratio:${edge * 2 + 360} / ${edge * 2 + 120};max-height:min(70vh,640px)`, 'aria-label': 'Top-down city map' })),
    h('div', { class: 'legend', id: 'legend' }),
    h('p', { class: 'muted small', id: 'hoverinfo' }, 'Drag to pan, scroll or pinch to zoom, hover (or tap) a block for details.'),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'Today\'s layout'), h('div', { class: 'tablewrap' }, h('table', {}, h('tbody', {},
        [['Core grid', `${legacy.grid.blocks} x ${legacy.grid.blocks} blocks (Ledger Heights), then ${legacy.expansion.west} rings of district blocks`], ['Road pitch', `${legacy.grid.pitch} m centre to centre`],
          ['Road width', `${legacy.grid.roadWidth} m kerb to kerb`], ['Island (block) size', `${legacy.grid.pitch - legacy.grid.roadWidth} m square`], ['Tile', `${legacy.grid.chunkSize * legacy.grid.pitch} m (${legacy.grid.chunkSize} x ${legacy.grid.chunkSize} blocks)`],
          ['Generated', `${city.counts.blocks} blocks, ${city.counts.buildings} core buildings, ${city.counts.laneEdges} lane edges, ${city.counts.tiles} tiles`], ['Outer extent', `${fmt(edge * 2, 0)} m across streets, ring highway at 296 m`],
        ].map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v))))))),
      h('div', { class: 'panel' }, h('h3', {}, 'Districts'), h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['District', 'Blocks', 'Crowd density'].map(t => h('th', {}, t)))),
        h('tbody', {}, Object.entries(city.districts).filter(([k]) => districtCounts[k]).map(([k, d]) => h('tr', {}, h('td', {}, h('i', { style: `display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:8px;background:${d.color}` }), d.name), h('td', {}, districtCounts[k]), h('td', {}, `${Math.round(d.people * 100)}%`))))))),
    ),
    h('h2', { id: 'real' }, 'The real-scale city (?world=real)'),
    h('p', {}, `Add ?world=real to the game's address and it builds a city of about ${fmt(real2.stats.extent[0], 0)} x ${fmt(real2.stats.extent[1], 0)} m (${real2.stats.areaKm2} km², ${real2.stats.tiles} tiles of 192 m) in four districts, laid out from the R7 street and block kit: two 30 m arterials, multi-lane roads with turn lanes, ${real2.stats.junctions} junctions and ${real2.stats.lanes} lane edges for traffic, and ${real2.stats.sites} building sites with real footprints. The legacy city is still the default and is kept byte-for-byte (a hash-pinned fixture), so the two can be compared on any change.`),
    h('div', { class: 'toolbar', id: 'rlayers' }),
    h('div', { class: 'mapwrap' }, h('canvas', { id: 'rmap', style: 'aspect-ratio:1500 / 1320;max-height:min(70vh,640px)', 'aria-label': 'Top-down map of the real-scale city' })),
    h('div', { class: 'legend', id: 'rlegend' }),
    h('p', { class: 'muted small' }, 'Drag to pan, scroll or pinch to zoom. The sea is to the east and a small lake sits at the edge of the city. Police and rescue stations are blue and red squares, bus stops white dots; yellow diamonds (switch Anchors on) are a few of the named anchors.'),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'What is in it'), h('div', { class: 'tablewrap' }, h('table', {}, h('tbody', {},
        [['Size', `${fmt(real2.stats.extent[0], 0)} x ${fmt(real2.stats.extent[1], 0)} m of tiles; sea and a far skyline beyond the quay`],
          ['Districts', real2.districts.map(d => `${d.id} (${d.blocks} blocks, ${d.lots} lots)`).join(', ')],
          ['Sites', Object.entries(real2.stats.byArchetype).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} ${k.replace(/-real$/, '').replace(/-/g, ' ')}`).join(', ')],
          ['Roads', `${real2.stats.junctions} junctions, ${real2.stats.lanes} lanes, ${real2.stats.connectors} connectors; signal plans favour the arterials`],
          ['Collision', `${fmt(real2.stats.solid, 0)} solid colliders out of ${fmt(real2.stats.structures, 0)} structures`],
        ].map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v))))))),
      h('div', { class: 'panel' }, h('h3', {}, 'Named anchors'), h('p', { class: 'muted small' }, `${real2.anchors.length} named points (spawn, every shop door and counter, ATMs, bus stops, garages, the quay, the beach, a swim spot, one per district street) resolve in both worlds, so a test or a screenshot script can say "go to shop-bank-1-door" and land in the right place in either city.`),
        h('p', { class: 'small' }, real2.anchors.filter(a => /^(spawn|plaza-centre|hospital-1|police-station|home-bay|quay|beach|swim-bay|downtown-street|midrise-street|corridor-street|suburb-street|bus-stop-1)$/.test(a.name)).map(a => h('span', { class: 'pill' }, a.name))),
        h('p', { class: 'muted small' }, h('a', { href: `${REPO}/blob/master/docs/evidence/r7-8/README.md` }, 'Anchor table and test hooks')))),
    h('div', { class: 'shots' },
      h('figure', { class: 'card' }, h('img', { src: 'img/real-high-street.jpg', alt: 'The high street in the real-scale city: a diner, a bank and shops under signs, parked cars along the kerb', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'The Ledger high street in ?world=real (HIGH tier, 14:00): shopfronts with signs, kerb parking, real-width lanes.')),
      h('figure', { class: 'card' }, h('img', { src: 'img/real-city-sheet.jpg', alt: 'Contact sheet of the real city on foot by day, by night and driving, in downtown, mid-rise and suburb', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'Contact sheet from the R7-5 evidence: rows are day on foot, night on foot, day driving; columns are downtown, mid-rise and suburb.')),
      h('figure', { class: 'card' }, h('img', { src: 'img/far-field-before-after.jpg', alt: 'Waterfront at the quay by day and night, without and with the far skyline', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'The far skyline (R4-1b). Left: far field off. Right: on. The towers across the bay, the far sea and the haze come from the far-field kit, not from playable tiles.'))),
    h('div', { class: 'shots' },
      h('figure', { class: 'card' }, h('img', { src: 'img/real-skyline-day.jpg', alt: 'The real-scale city seen from a rooftop by day, tower blocks, low-rise districts and sea to the horizon', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'From a rooftop by day (HIGH tier, ?world=real): towers downtown, low-rise districts, then the far field and the sea.')),
      h('figure', { class: 'card' }, h('img', { src: 'img/real-skyline-night.jpg', alt: 'The real-scale city seen from a rooftop at night', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'The same view at night (HIGH tier).')),
      h('figure', { class: 'card' }, h('img', { src: 'img/real-swim-bay.jpg', alt: 'The player swimming in the bay of the real city with the shore skyline on the horizon', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'Swimming in the real city (MEDIUM tier, the swim-bay anchor). R7-8b: the gate reaches swimming mode here, feet 1.3 m deep, in both worlds.'))),
    h('div', { class: 'panel' }, h('h3', {}, 'Water and haze (R4-1c)'),
      h('p', {}, 'A pass on the water and the far field, mostly in the GameSystems water and far-field kits (locked at 663d19a), plus one zone value in the game. The far sea ramps its waves in between 80 and 400 m, so the near water meets it without a stripe. Silt greys the water only in the shallows. The harbour south of the mole is greener and cloudier than the open sea. The night horizon band is halved, which takes the purple out of the sky, far windows are a little brighter at night, and street haze is lighter, with a longer range on the low tiers.'),
      h('p', {}, h('span', { class: 'pill good' }, 'better'), ' In a blind review against the previous master the pass scored 3.34 against 3.22, with no item worse. By day on the real waterfront the white fog band and the pale stripe across the water are gone. Draw cost is flat: the worst case measured on one machine is 0.3 ms more GPU time in the real city walking on HIGH, inside the budget.'),
      h('p', {}, h('span', { class: 'pill warn' }, 'open'), ' A faint dashed diagonal line is still visible on the water at night on HIGH, MEDIUM and LOW. It is a crack in the near water grid that master also has, fainter, and the new night water makes it stand out. The skyline review is still below its 3.8 bar, so R4-1 is not ticked off. Other known gaps: night sea colour and stripes with no reflections, plain box massing, no shoreline under the waterfront towers, hills missing on LOW and MINIMAL.')),
    h('div', { class: 'shots' },
      h('figure', { class: 'card' }, h('img', { src: 'img/r41c-before-after-waterfront.jpg', alt: 'Real waterfront by day and night, top row before and bottom row after the water and haze pass', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'Real waterfront on HIGH. Top row before, bottom row after (R4-1c); day left, night right.')),
      h('figure', { class: 'card' }, h('img', { src: 'img/r41c-night-seam.jpg', alt: 'Night water at twice zoom: before, a candidate and the final build, with a dashed diagonal line in the two newer ones', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'The open issue at 2x zoom, unedited. Top: before, with a bright band across the bay. Middle and bottom: the pass, with the faint dashed diagonal.'))),
    h('div', { class: 'panel' }, h('h3', {}, 'Traffic signals that react (SIG-1)'),
      h('p', {}, 'In the real-scale city, junction lights are no longer on a fixed timetable. Each signalled junction has a controller that gives green on demand: detectors on the approach lanes and under the car you drive call a stage, a green ends when the queue has cleared (or at a maximum), and there is a pedestrian phase that stops all the cars while people cross. Buses call their own stage. Signals far from the player still run while a car waits at them, which fixed a bus that sat at a red light for a minute or more. The controller is a reusable GameSystems kit (traffic-signals), and its state is saved and replayed with the game. The legacy city keeps its fixed timings.'),
      h('p', {}, 'A stop or yield junction that jammed is fixed too: an all-way stop used to wait for a car queued behind the first in line, and could block for minutes.'),
      h('p', {}, h('span', { class: 'pill good' }, 'measured'), ' Offline, cars held at downtown signals fell from 33 percent to 18 percent, which meets the target of about 20 percent. Buses stopped at a red for 20 s or more fell from 41 to 2. No red-light runs and no stuck cars in a 300 s soak.'),
      h('p', {}, h('span', { class: 'pill warn' }, 'open'), ' In the browser the downtown gate of 25 percent is not met: downtown cars are still held 24 to 46 percent of the time. The trace shows most of that is at a stop-sign junction and at start-up, not at signals. A coordinated green wave exists but is switched off by default, because it did not beat plain demand control.')),
    h('div', { class: 'shots two' },
      h('figure', { class: 'card' }, h('img', { src: 'img/sig1-cycle-00.jpg', alt: 'A downtown crossing with a green signal for the cross street and people walking', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'One junction, green stage (HIGH tier, real city).')),
      h('figure', { class: 'card' }, h('img', { src: 'img/sig1-cycle-01.jpg', alt: 'The same crossing a few seconds later with a red signal and a pedestrian phase', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'The same junction in its pedestrian phase: red for cars, people crossing.'))),
    h('div', { class: 'panel' }, h('h3', {}, 'Sky and light (LOOK-1)'),
      h('p', {}, 'The old sky was a flat colour with a hard arc across it. It is now a sky dome: clouds by day, and stars with blue-grey clouds at night. The same sky also lights the scene as an environment map, and the sun, sky and ambient light were rebalanced so shaded sides are no longer flat grey. Most of the work is in the GameSystems sky and lighting kits.'),
      h('p', {}, h('span', { class: 'pill good' }, 'better'), ' In a blind review against the previous master the new look won all 32 decided street pairs (four street spots, eight tier and time sheets), and the two car close-ups had no clear winner. Draw cost is small: about 0.05 ms more GPU time on HIGH and 0.08 ms on LOW, measured on one machine.'),
      h('p', {}, h('span', { class: 'pill warn' }, 'open'), ' Most winning scores were 3 out of 5 (2 on LOW and MINIMAL), so the target of 4 everywhere was not met; only the sky itself reaches 4, on HIGH and MEDIUM. The reviewer named these gaps, none of them in the sky code: flat plaza paving, near-white sidewalks that look overexposed, matte car paint and glass at night, no cast shadows on LOW and MINIMAL, and flat lime-green foliage at night.')),
    h('div', { class: 'shots two' },
      h('figure', { class: 'card' }, h('img', { src: 'img/look1-before-day.jpg', alt: 'A downtown street by day before the sky pass: a flat blue sky with a hard curved edge', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'Downtown street, HIGH tier, day. Before: a flat sky with a hard arc.')),
      h('figure', { class: 'card' }, h('img', { src: 'img/look1-after-day.jpg', alt: 'The same downtown street by day after the sky pass: a soft blue sky with scattered white clouds', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'The same view after LOOK-1: a cloud sky and softer light.')),
      h('figure', { class: 'card' }, h('img', { src: 'img/look1-before-night.jpg', alt: 'The same street at night before the sky pass: a dark flat sky with a hard arc', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'Night, before: a plain dark sky with the same hard arc.')),
      h('figure', { class: 'card' }, h('img', { src: 'img/look1-after-night.jpg', alt: 'The same street at night after the sky pass: stars and blue-grey clouds', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'Night, after: stars and blue-grey clouds. The foliage is still flat lime.')),
    ),
    h('div', { class: 'panel' }, h('h3', {}, 'The far skyline'), h('p', {}, 'Behind the playable area the game draws a far field out to the horizon: tower forms with setbacks and crowns, beachfront slabs, landmarks (a customs tower, a cathedral, a radio mast, lighthouses, water towers), tree clumps kept 500 m clear of the playable edge, a far sea that continues the bay\'s colour, and a haze that fades near and far alike. At night windows are lit per building, street lamps vary by neighbourhood and tall tops carry flashing red aviation lights. Draw calls are capped per tier (18 on HIGH, 14 on MEDIUM, 8 on LOW, 3 on MINIMAL).'),
      h('p', {}, h('span', { class: 'pill warn' }, 'honest'), ' The skyline did not reach its own blind-review bar: three rounds scored 3.33, 3.50 and 3.49 out of 5 against a bar of 3.8. That is a large step up from the first version (2.85) but it still reads as a stand-in.')),
    h('div', { class: 'panel' }, h('h3', {}, 'Recently added and fixed'),
      h('ul', {},
        h('li', {}, 'Missions and city activities now run in the real city too: two races, six stunt ramps, 28 collectible atlas tabs in the mid-rise alleys, 48 chained taxi fares, and the save phone at the Wren Flat.'),
        h('li', {}, 'Real-city signals show WALK again. After an earlier timing change no real junction ever gave walkers a walk interval, so they waited at corners for good.'),
        h('li', {}, 'The real plaza has its pigeons, and people and birds are no longer blocked across the plaza by an oversized obstacle.'),
        h('li', {}, 'A rented lock-up garage now opens its rent page until you rent it. Before, it was offered as a free purchase.'),
        h('li', {}, 'Police roadblocks no longer close the street you are on, which in the real city could leave the units driving past without reaching you.'),
        h('li', {}, 'In both cities a kerb step no longer stops a walking player from knocking over a bin or other prop. In the real city bins and benches face the road, and benches stand off the walk line. Legacy plaza ATMs stand back from the sidewalk.'))),
    h('div', { class: 'panel' }, h('h3', {}, 'What works and what does not in the real city, today'),
      h('p', {}, h('span', { class: 'pill good' }, 'works'), ' Walking, driving, parking, shops, garages, water and swimming (checked in the R7-8b gate: the player reaches swimming mode in the bay, wading does not count), animals, the minimap, police and fire dispatch, a bus network and signalled traffic, street trees and street lights, night and day, all four quality tiers.'),
      h('p', {}, h('span', { class: 'pill good' }, 'boot'), ' (R4-5) The real-scale tiles are now built in a background worker and mounted a few milliseconds per frame, nearest first, so boot does not block on them. Facade shaders link in the background behind a stand-in material. Measured cold on one 5090, the first frame came at HIGH in 6.3 s against 7.6 s, and the city tiles boot stage fell from 1.5 to 1.8 s to 0.3 to 0.4 s. It did not meet its target of a 30 percent better p99 while driving: there was no tile hitch to remove, since all tiles are built at boot. Physics colliders are still built on the main thread and no tiles are unloaded. Add ?tileWorker=off to the address for the old synchronous build.'),
      h('p', {}, h('span', { class: 'pill warn' }, 'not yet'), ' The legacy city is still the default and the one in the playable milestone builds. Industrial and dock areas are left out, alleys are not drawn, corners have no radii, the low tiers have weak night street lighting, and the far skyline is below its quality bar.'),
      h('p', {}, h('a', { class: 'btn primary', href: `${PLAY}?world=real` }, 'Try ?world=real'), ' ', h('a', { class: 'btn', href: 'transit.html' }, 'Buses and stops'))),
    h('h2', {}, 'Legacy versus real scale (R7)'),
    h('p', {}, 'Research lane R7 measured today\'s city and found the human-sized parts right (player, cars, doors, a 12 m street) but everything measured in plan too small: 36 m blocks, roads and sidewalks taking 58 percent of the ground, 45 m² houses and a 124 m² supermarket. The fix is a new plan, not a scale factor: compress the distance between districts, never the size of what stands in them.'),
    h('div', { class: 'panel' }, h('h3', {}, 'Street cross-sections, to scale'), h('p', { class: 'muted small' }, 'Strips from property line to property line. Grey sidewalk, green verge, mint bike lane, slate parking, dark lanes.'),
      h('div', { html: crossSection('Today (every street)', legacyStreet, 8, maxRow) }),
      streetList.map(([name, street]) => h('div', { html: crossSection(`Real ${name}`, street, 8, maxRow) }))),
    h('div', { class: 'panel' }, h('h3', {}, 'Block sizes, to scale'), h('p', { class: 'muted small' }, 'Amber: today\'s 36 m island. Blue: the real district block faces (inside the right of way).'), h('div', { html: blockSvg })),
    h('div', { class: 'panel' }, h('h3', {}, 'Parameter comparison'), h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['', 'Legacy (built)', 'Real (R7 target)'].map(t => h('th', {}, t)))),
      h('tbody', {}, [
        ['Road spacing', `${legacy.grid.pitch} m grid everywhere`, `Arterials ${real.network.arterialSpacing} m, collectors ${real.network.collectorSpacing} m apart; block faces 75 x 230 m to 200 x 300 m`],
        ['Street width', `${legacy.grid.roadWidth} m kerb to kerb, ${legacy.grid.sidewalk} m sidewalk`, `${streetList.map(([n, s]) => `${n} ${s.row} m ROW`).join(', ')}`],
        ['Lane width', `${legacy.grid.roadWidth / 2} m`, `${real.lane.local} to ${real.lane.highway} m by class`], ['Lanes', '1 per direction', '1 to 2 per direction, turn lanes, medians'],
        ['Tile size', `${legacy.grid.chunkSize * legacy.grid.pitch} m`, `${real.tile} m (four per 768 m world-layout cell)`], ['Storey heights', `${legacy.downtown.height.base} to ${legacy.downtown.height.base + legacy.downtown.height.range + legacy.downtown.height.tall} m total, arbitrary`, `Residential ${real.storey.residential} m, office ${real.storey.office} m, retail ground ${real.storey.retailGround} m`],
        ['Doors', 'Game-scale shops', `Personal ${real.doors.personal.join(' x ')} m, storefront pair ${real.doors.storefrontPair.join(' x ')} m`], ['Typical lots', 'Four 13 m plots per island', `House ${real.lots.house.join(' x ')} m, gas station ${real.lots.gasStation.join(' x ')} m`],
        ['Footprints', 'Convenience store 38 m², supermarket 124 m²', `Convenience ${real.footprint.convenience} m², supermarket ${real.footprint.supermarket} m²`],
      ].map(([k, a, b]) => h('tr', {}, h('th', {}, k), h('td', {}, a), h('td', {}, b))))))),
    h('div', { class: 'panel' }, h('h3', {}, 'Status, honestly'),
      h('p', {}, h('span', { class: 'pill good' }, 'done'), ' ', h('code', {}, 'src/game/city/scale.js'), ' holds both profiles; the street and block kit, the multi-lane graph, real-size building archetypes and the ', h('code', {}, '?world=real'), ' city (R7-1 to R7-8) are on master, and the legacy generator is unchanged, bit for bit.'),
      h('p', {}, h('span', { class: 'pill warn' }, 'planned'), ` Making the real city the default is not scheduled yet; milestone ${ms.milestones.at(-1)?.version ?? '0.4'} covers streaming and population. The comparison table above is the plan's numbers; the real map above is what the generator produces today.`),
      h('p', {}, h('a', { class: 'btn', href: 'docs.html#/research/R7_CITY_SCALE' }, 'Read the R7 report'), ' ', h('a', { class: 'btn', href: 'docs.html#/architecture/city-generation' }, 'How the city is generated'), ' ', h('a', { class: 'btn', href: `${REPO}/blob/master/src/game/city/scale.js` }, 'scale.js'))));

  // layers + interaction
  const layers = { districts: true, roads: true, hierarchy: true, blocks: true, buildings: true, highway: true, labels: true };
  const labels = { districts: 'District tint', roads: 'Roads', hierarchy: 'Road hierarchy', blocks: 'Blocks', buildings: 'Buildings', highway: 'Ring highway', labels: 'Labels' };
  const canvas = $('#map');
  const view = { cx: 80, cz: 0, scale: 1 };
  const redraw = () => drawMap(canvas, city, layers, view, hovered);
  let hovered = null;
  for (const key of Object.keys(layers)) $('#layers').append(h('button', { 'aria-pressed': 'true', onclick: e => { layers[key] = !layers[key]; e.currentTarget.setAttribute('aria-pressed', String(layers[key])); redraw(); } }, labels[key]));
  $('#legend').append(...CLASS.map(c => h('span', {}, h('i', { style: `background:${c.color}` }), c.label)),
    h('span', {}, h('i', { style: 'background:#d9b27c' }), 'Ring highway (elevated)'), h('span', {}, h('i', { style: 'background:#245a86' }), 'Water (bay, canal, pond)'), h('span', {}, h('i', { style: 'background:#ff6b6b' }), 'Hospital'));
  const fit = () => { const w = canvas.clientWidth, hh = canvas.clientHeight; view.scale = Math.min(w / (edge * 2 + 360), hh / (edge * 2 + 120)); view.cx = 60; view.cz = 0; };
  fit(); redraw();
  new ResizeObserver(() => { fit(); redraw(); }).observe(canvas);
  const pointers = new Map(); let lastDist = 0;
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); });
  canvas.addEventListener('pointerup', e => { pointers.delete(e.pointerId); lastDist = 0; });
  canvas.addEventListener('pointermove', e => {
    if (pointers.has(e.pointerId)) {
      const prev = pointers.get(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (pointers.size === 1) { view.cx -= (e.clientX - prev[0]) / view.scale; view.cz -= (e.clientY - prev[1]) / view.scale; }
      else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (lastDist) view.scale = Math.min(12, Math.max(0.25, view.scale * d / lastDist)); lastDist = d;
      }
    }
    const r = canvas.getBoundingClientRect();
    const wx = (e.clientX - r.left - r.width / 2) / view.scale + view.cx, wz = (e.clientY - r.top - r.height / 2) / view.scale + view.cz;
    const half = city.grid.pitch / 2;
    hovered = city.blocks.find(b => Math.abs(b.x - wx) <= half && Math.abs(b.z - wz) <= half) ?? null;
    $('#hoverinfo').textContent = hovered ? `${city.districts[hovered.district].name}${hovered.plaza ? ' (plaza)' : ''}: block at ${fmt(hovered.x, 0)}, ${fmt(hovered.z, 0)}, ${hovered.buildings.length} buildings, tallest ${Math.max(0, ...hovered.buildings.map(b => b[4]))} m` : 'Open ground, water or road.';
    redraw();
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); view.scale = Math.min(12, Math.max(0.25, view.scale * Math.exp(-e.deltaY * 0.0015))); redraw(); }, { passive: false });
  // real-city map
  {
    const rl = { blocks: true, districts: true, roads: true, buildings: true, routes: true, stops: true, stations: true, anchors: false, labels: true };
    const rlabels = { blocks: 'Blocks', districts: 'District tint', roads: 'Roads', buildings: 'Buildings', routes: 'Bus routes', stops: 'Bus stops', stations: 'Police and fire', anchors: 'Anchors', labels: 'District names' };
    const rc = $('#rmap'); const rv = { cx: 0, cz: 0, scale: 0.5 };
    const rredraw = () => drawRealMap(rc, real2, rl, rv);
    for (const key of Object.keys(rl)) $('#rlayers').append(h('button', { 'aria-pressed': String(rl[key]), onclick: e => { rl[key] = !rl[key]; e.currentTarget.setAttribute('aria-pressed', String(rl[key])); rredraw(); } }, rlabels[key]));
    $('#rlegend').append(...Object.values(SITE_GROUPS).map(g => h('span', {}, h('i', { style: `background:${g.color}` }), g.label)), h('span', {}, h('i', { style: 'background:#245a86' }), 'Sea and lake'));
    const rfit = () => { rv.scale = Math.min(rc.clientWidth / 1500, rc.clientHeight / 1320); rv.cx = 120; rv.cz = 0; };
    rfit(); rredraw(); new ResizeObserver(() => { rfit(); rredraw(); }).observe(rc); attachPanZoom(rc, rv, rredraw);
    window.__realCity = { view: rv, redraw: rredraw, layers: rl, groupOf };
  }
  ready({ blocks: city.blocks.length, realSites: real2.sites.length });
  window.__city = { view, redraw, layers };
} catch (error) { fail(error, app); }
