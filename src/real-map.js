// Top-down drawing of the real-scale city (?world=real) from data/realcity.json, shared by the city and transit pages.
export const DISTRICT_COLOR = { downtown: '#4d5d73', midrise: '#5a5f7a', corridor: '#6f6a52', suburb: '#4f6a52', industrial: '#6a5a50', suburbs: '#4f6a52' };
export const SITE_GROUPS = {
  house: { label: 'Houses', color: '#c9b79a', match: a => a === 'house-real' },
  apartment: { label: 'Apartment blocks', color: '#dcd2bd', match: a => a === 'apartment-real' },
  tower: { label: 'Towers', color: '#8fb8e0', match: a => a === 'tower-real' },
  shop: { label: 'Shops, stations, centres', color: '#f0a64e', match: a => /storefront|supermarket|gas-station|strip-centre/.test(a) },
  garage: { label: 'Garages and lock-ups', color: '#9aa3b2', match: a => /garage|lockup/.test(a) },
  motel: { label: 'Motels', color: '#c07fb8', match: a => a === 'motel-real' },
};
export const groupOf = a => Object.entries(SITE_GROUPS).find(([, g]) => g.match(a))?.[0] ?? 'garage';

export function drawRealMap(canvas, data, layers, view, extra = {}) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = canvas.clientWidth, hgt = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(hgt * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(hgt * dpr); }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const s = view.scale;
  const X = x => (x - view.cx) * s + w / 2, Y = z => (z - view.cz) * s + hgt / 2;
  ctx.fillStyle = '#18212b'; ctx.fillRect(0, 0, w, hgt);
  // sea and lake
  ctx.fillStyle = '#245a86';
  for (const body of data.water) {
    ctx.beginPath();
    if (body.polygon) body.polygon.forEach(([x, z], i) => i ? ctx.lineTo(X(x), Y(z)) : ctx.moveTo(X(x), Y(z)));
    else if (body.ellipse) ctx.ellipse(X(body.ellipse.center[0]), Y(body.ellipse.center[1]), body.ellipse.radius[0] * s, body.ellipse.radius[1] * s, 0, 0, Math.PI * 2);
    else if (body.rect) ctx.rect(X(body.rect[0]), Y(body.rect[1]), (body.rect[2] - body.rect[0]) * s, (body.rect[3] - body.rect[1]) * s);
    ctx.fill();
  }
  // ground of the whole city
  const b = data.bounds;
  ctx.fillStyle = '#2a3340'; ctx.fillRect(X(b.minX), Y(b.minZ), (b.maxX - b.minX) * s, (b.maxZ - b.minZ) * s);
  if (layers.blocks) for (const k of data.blocks) {
    ctx.fillStyle = layers.districts ? (DISTRICT_COLOR[k.district] ?? '#445') : '#3a4452';
    ctx.fillRect(X(k.rect[0]), Y(k.rect[1]), (k.rect[2] - k.rect[0]) * s, (k.rect[3] - k.rect[1]) * s);
  }
  if (layers.roads) { ctx.fillStyle = '#566272'; for (const r of data.roads) ctx.fillRect(X(r[0]), Y(r[1]), (r[2] - r[0]) * s, (r[3] - r[1]) * s); }
  if (layers.buildings) for (const site of data.sites) {
    ctx.fillStyle = SITE_GROUPS[groupOf(site.a)].color;
    ctx.fillRect(X(site.r[0]), Y(site.r[1]), Math.max(1, (site.r[2] - site.r[0]) * s), Math.max(1, (site.r[3] - site.r[1]) * s));
  }
  ctx.textAlign = 'center';
  if (layers.routes) {
    const stop = new Map(data.transit.stops.map(p => [p.id, p]));
    for (const line of data.transit.lines) {
      ctx.strokeStyle = line.color; ctx.lineWidth = Math.max(2, 6 * s); ctx.globalAlpha = .75; ctx.beginPath();
      const seq = line.stops.map(id => stop.get(id)).filter(Boolean);
      seq.forEach((p, i) => i ? ctx.lineTo(X(p.x), Y(p.z)) : ctx.moveTo(X(p.x), Y(p.z)));
      if (line.loop) ctx.closePath();
      ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  if (layers.stops) {
    ctx.font = '600 11px system-ui, sans-serif';
    for (const p of data.transit.stops) {
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(p.x), Y(p.z), 4, 0, 7); ctx.fill(); ctx.stroke();
      if (extra.stopNames) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000b'; ctx.lineWidth = 3; ctx.strokeText(p.name, X(p.x), Y(p.z) - 8); ctx.fillText(p.name, X(p.x), Y(p.z) - 8); }
    }
  }
  if (layers.stations) for (const p of data.stations) { ctx.fillStyle = p.kind === 'police' ? '#5a8bff' : '#ff6b6b'; ctx.fillRect(X(p.x) - 4, Y(p.z) - 4, 8, 8); }
  if (layers.anchors) {
    ctx.font = '600 11px system-ui, sans-serif';
    for (const a of data.anchors) { if (!/^(spawn|plaza-centre|quay|beach|swim-bay|hospital-1|police-station|home-bay|motel-sawgrass|garage-ledger)$/.test(a.name)) continue;
      ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.moveTo(X(a.x), Y(a.z) - 6); ctx.lineTo(X(a.x) + 5, Y(a.z)); ctx.lineTo(X(a.x), Y(a.z) + 6); ctx.lineTo(X(a.x) - 5, Y(a.z)); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000b'; ctx.lineWidth = 3; ctx.strokeText(a.name, X(a.x), Y(a.z) - 9); ctx.fillText(a.name, X(a.x), Y(a.z) - 9); }
  }
  if (layers.labels) {
    ctx.font = '700 13px system-ui, sans-serif'; ctx.fillStyle = '#cfe3f5';
    for (const d of data.districts) { const [x0, z0] = d.polygon[0], [x1, z1] = d.polygon[2]; const t = d.id[0].toUpperCase() + d.id.slice(1);
      ctx.strokeStyle = '#000b'; ctx.lineWidth = 4; ctx.strokeText(t, X((x0 + x1) / 2), Y(z0 + 20)); ctx.fillText(t, X((x0 + x1) / 2), Y(z0 + 20)); }
  }
  const bar = [50, 100, 200, 500].find(m => m * s > 70) ?? 500;
  ctx.fillStyle = '#e6edf3'; ctx.fillRect(14, hgt - 22, bar * s, 3); ctx.textAlign = 'left'; ctx.font = '12px system-ui'; ctx.fillText(`${bar} m`, 14, hgt - 28);
}

/** Drag to pan, wheel and pinch to zoom. */
export function attachPanZoom(canvas, view, redraw, { min = 0.2, max = 8 } = {}) {
  const pointers = new Map(); let last = 0;
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); });
  canvas.addEventListener('pointerup', e => { pointers.delete(e.pointerId); last = 0; });
  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 1) { view.cx -= (e.clientX - prev[0]) / view.scale; view.cz -= (e.clientY - prev[1]) / view.scale; }
    else if (pointers.size === 2) { const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (last) view.scale = Math.min(max, Math.max(min, view.scale * d / last)); last = d; }
    redraw();
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); view.scale = Math.min(max, Math.max(min, view.scale * Math.exp(-e.deltaY * 0.0015))); redraw(); }, { passive: false });
}
