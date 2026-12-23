// D1: screenshots and health check of the showcase site (site/), desktop and phone width.
//   node <OpenCity>/scripts/gpu-run.mjs --lane=d1 --local -- node scripts/site-shots.mjs --base=https://www.dionysus.dk/webxr/OpenCity/docs/
//   (run from the OpenCity-docs checkout)   ... node scripts/site-shots.mjs --dir=dist          (serves a local build)
// Every page is loaded once per viewport; console errors, page errors, failed requests and HTTP >= 400 are collected and
// the exit code is 1 when there is any. Extra shots: the car-theft scene mid pull-out, a radio station playing, an animal reacting.
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

// Browser plumbing comes from the OpenCity checkout (OPENCITY_DIR, default ./opencity): puppeteer-core, the GPU Chrome flags
// and the polling floor. Run it through OpenCity's gpu-run (see content/site.md).
const oc = resolve(process.env.SHOTS_OPENCITY_DIR ?? process.env.OPENCITY_DIR ?? 'opencity');
const puppeteer = createRequire(join(oc, 'package.json'))('puppeteer-core');
await import(pathToFileURL(join(oc, 'scripts/lib/polling-floor.mjs')).href);
const { chromeArgs } = await import(pathToFileURL(join(oc, 'scripts/lib/chrome-args.mjs')).href);

const arg = (name, fallback) => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const out = resolve(arg('out', 'test-results/d1-site'));
const only = arg('only', '').split(',').filter(Boolean);
// --viewports=phone takes one width only, for a quick look on a busy machine
const sizes = arg('viewports', '').split(',').filter(Boolean);
const chromePath = process.env.CHROME_PATH ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome');
mkdirSync(out, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg', '.md': 'text/markdown', '.svg': 'image/svg+xml', '.png': 'image/png' };
let server, base = arg('base', '');
const dir = arg('dir', '');
if (dir) {
  const rootDir = resolve(dir);
  server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[/\\]+/, '');
    let file = join(rootDir, path || 'index.html');
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!file.startsWith(rootDir) || !existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'accept-ranges': 'bytes' });
    createReadStream(file).pipe(res);
  }).listen(0, '127.0.0.1');
  await new Promise(r => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/`;
}
if (!base) throw new Error('give --base=<url> or --dir=<dist-site>');
if (!base.endsWith('/')) base += '/';

const VIEWPORTS = [['desktop', { width: 1440, height: 900, deviceScaleFactor: 1 }], ['laptop', { width: 1280, height: 800, deviceScaleFactor: 1 }], ['phone', { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]];
const PAGES = ['index', 'versions', 'unity', 'bevy', 'roadmap', 'animations', 'animation-system', 'animals', 'weapons', 'vehicles', 'transit', 'business', 'people', 'radio', 'city', 'docs', 'systems', 'credits'];
const problems = [], report = [];

const browser = await puppeteer.launch({ executablePath: chromePath, headless: true, timeout: 900000, protocolTimeout: 600000, args: chromeArgs({ extra: ['--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-sandbox'] }) });
let first = true;
try {
  for (const [vpName, viewport] of VIEWPORTS.filter(([n]) => !sizes.length || sizes.includes(n))) {
    // on a loaded machine newPage gives up after 30 s: the first width uses the tab the browser opened with
    const page = (first ? (await browser.pages())[0] : null) ?? await browser.newPage();
    first = false;
    page.setDefaultTimeout(600000);
    await page.setViewport(viewport);
    let tag = '';
    const note = (kind, text) => { if (problems.length > 60) return; problems.push({ vp: vpName, page: tag, kind, text }); console.log(`PROBLEM [${vpName} ${tag}] ${kind}: ${text}`); };
    page.on('console', m => { if (m.type() === 'error') note('console', m.text()); });
    page.on('pageerror', e => note('pageerror', (e.stack ?? e.message).split(String.fromCharCode(10)).slice(0, 3).join(' | ')));
    page.on('requestfailed', r => { if (!/ERR_ABORTED/.test(r.failure()?.errorText ?? '')) note('requestfailed', `${r.url()} ${r.failure()?.errorText}`); });
    page.on('response', r => { if (r.status() >= 400) note('http', `${r.status()} ${r.url()}`); });
    const shot = async name => { await page.screenshot({ path: join(out, `${vpName}-${name}.png`) }); report.push(`${vpName}-${name}.png`); };
    const open = async (name, hash = '') => {
      tag = name + hash;
      const go = () => page.goto(`${base}${name}.html${hash}`, { waitUntil: 'load', timeout: 900000 });
      await go().catch(e => { if (!/ERR_ABORTED/.test(e.message)) throw e; return go(); }); // the first tab of a starved browser can drop its first load
      await page.waitForFunction(() => document.body.dataset.ready, { timeout: 900000, polling: 100 });
      if (await page.evaluate(() => document.body.dataset.ready) === 'error') note('page', `${name} reported a load error`);
    };
    const overflow = async () => {
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (wide > 2) note('layout', `horizontal overflow of ${wide}px`);
      // every navigation link must be inside the viewport (the nav wraps rather than clips or scrolls)
      await page.evaluate(() => window.scrollTo(0, 0));
      const hidden = await page.evaluate(() => [...document.querySelectorAll('nav.main a')].filter(a => { const r = a.getBoundingClientRect(); return r.left < -0.5 || r.right > innerWidth + 0.5 || r.width === 0 || r.top < -0.5; }).map(a => a.textContent));
      if (hidden.length) note('nav', `links outside the viewport: ${hidden.join(', ')}`);
      const count = await page.evaluate(() => document.querySelectorAll('nav.main a').length);
      if (count < 14) note('nav', `only ${count} navigation links`);
    };
    for (const name of PAGES) {
      if (only.length && !only.includes(name)) continue;
      try {
        if (name === 'animations') {
          const sv = () => page.evaluate(() => document.querySelector('#scene-vp').scrollIntoView({ block: 'center' }));
          await open('animations', '#scene:theft-driver');
          await page.waitForFunction(() => window.__scene, { timeout: 900000, polling: 100 });
          await delay(1500);
          await sv(); await shot('animations-theft-approach');
          // mid pull-out: wait for the paired 'jack' clip, let it play a moment, freeze, then look from the door
          await page.waitForFunction(() => window.__scene.state().phase === 'pull', { timeout: 60000, polling: 50 });
          await delay(vpName === 'phone' ? 700 : 900);
          await page.evaluate(() => { window.__scene.pause(true); window.__scene.setCamera('door'); });
          await delay(400);
          await sv(); await shot('animations-theft-pull-out');
          await page.evaluate(() => { window.__scene.pause(false); window.__scene.setCamera('wide'); });
          await page.waitForFunction(() => window.__scene.state().notes.includes('thief seated'), { timeout: 60000, polling: 100 });
          await delay(2500);
          await sv(); await shot('animations-theft-drive-off');
          for (const id of ['exit', 'enter', 'theft-passenger']) {
            await page.evaluate(i => window.__scene.select(i), id);
            await delay(id === 'exit' ? 4500 : 5500);
            await sv(); await shot(`animations-scene-${id}`);
          }
          await overflow();
          // single clips tab
          await page.click('#tab-clips');
          await page.waitForSelector('#picker button', { timeout: 60000 });
          await delay(1200);
          await shot('animations-clips');
        } else if (name === 'animation-system') {
          await open('animation-system');
          await shot('animsys-top');
          await page.waitForFunction(() => window.__anim, { timeout: 60000, polling: 100 });
          await page.evaluate(() => document.querySelector('#demos').scrollIntoView());
          await delay(1000);
          // locomotion: sit between walk and run so two bars are partly filled
          await page.evaluate(() => { window.__anim.selectTab('loco'); window.__anim.speedRef.v = 2.6; });
          await delay(1500);
          const w = await page.evaluate(() => [...document.querySelectorAll('#a-bars .bar .v')].map(e => Number(e.textContent)));
          console.log(`blend bars [${vpName}]`, JSON.stringify(w));
          if (w.filter(v => v > 0.05 && v < 0.95).length < 2) note('anim', `blend bars not mid-blend: ${w}`);
          await shot('animsys-loco-mid-blend');
          await page.evaluate(() => window.__anim.selectTab('layer'));
          await page.evaluate(() => { document.querySelector('#layer-on').click(); });
          await delay(1500);
          await shot('animsys-upper-layer');
          await page.evaluate(() => window.__anim.selectTab('add'));
          await page.evaluate(() => document.querySelector('#add-recoil').click());
          await delay(120);
          await shot('animsys-additive-recoil');
          await page.evaluate(() => window.__anim.selectTab('trans'));
          await page.evaluate(() => { const s = document.querySelector('#tr-blend'); s.value = '2'; s.dispatchEvent(new Event('input')); document.querySelector('#go-jog').click(); });
          await delay(900);
          await shot('animsys-transition-mid');
          await page.evaluate(() => window.__anim.selectTab('ik'));
          await page.evaluate(() => { document.querySelector('#ik-reach').click(); const s = document.querySelector('#gr-l'); s.value = '0.15'; s.dispatchEvent(new Event('input')); });
          await delay(1000);
          await shot('animsys-ik');
          await overflow();
        } else if (name === 'radio') {
          await open('radio');
          await shot('radio-off');
          // tune a placeholder station (short clips: DJ break and ad in the rotation) and a real one
          await page.click('.dial-mark[title*="Chrome Hours"]');
          await page.waitForFunction(() => window.__radio && window.__radio.stats().slots.some(s => !s.paused && s.time > 0.5), { timeout: 60000, polling: 100 });
          await delay(1200);
          const stats = await page.evaluate(() => { const s = window.__radio.stats(); return { station: s.station, item: s.item, level: s.level, slots: s.slots }; });
          console.log(`radio [${vpName}]`, JSON.stringify(stats));
          if (!(stats.level > 0.5)) note('radio', `fader level ${stats.level}`);
          await shot('radio-playing');
          await page.click('.dial-mark[title*="Pulse"]');
          await page.waitForFunction(() => window.__radio.stats().station?.toLowerCase().includes('pulse'), { timeout: 20000, polling: 100 });
          await delay(1500);
          await shot('radio-placeholder');
          await overflow();
        } else if (name === 'animals') {
          await open('animals');
          const sva = () => page.evaluate(() => document.querySelector('.viewport').scrollIntoView({ block: 'center' }));
          await page.waitForFunction(() => window.__animals && document.querySelector('#species'), { timeout: 900000, polling: 100 });
          await delay(1500);
          await sva(); await shot('animals-idle');
          await sva();
          await page.click('#a-run');
          await sva(); // on a narrow screen the click scrolls the view away, and the sandbox stands still while unseen
          await page.waitForFunction(() => window.__animals.sim.agent.state === 'flee', { timeout: 30000, polling: 50 }).catch(async () => note('animals', `the cat did not flee from a runner ${await page.evaluate(() => { const { sim, px, mode } = window.__animals, c = sim.agent, v = document.querySelector('.viewport').getBoundingClientRect(); return JSON.stringify({ t: +sim.t.toFixed(2), mode: sim.mode, state: c.state, d: +Math.hypot(c.x - px.x, c.z - px.z).toFixed(2), viewTop: Math.round(v.top), viewBottom: Math.round(v.bottom), innerHeight, hidden: document.hidden }); })}`));
          await delay(700);
          await sva(); await shot('animals-flee');
          await page.select('#species', 'dog');
          await delay(2500);
          await page.click('#a-kneel');
          await sva();
          await delay(5000);
          await sva(); await shot('animals-dog');
          // the Bevy section: every picture must load; shot from its top, then the whole page
          await page.evaluate(() => document.querySelector('#bevy')?.scrollIntoView());
          await delay(500);
          await shot('animals-bevy');
          await page.evaluate(() => Promise.all([...document.images].map(i => { i.loading = 'eager'; return i.decode().catch(() => {}); })));
          const gone = await page.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => i.getAttribute('src')));
          if (gone.length) note('image', `not loaded: ${gone.join(', ')}`);
          await page.setViewport({ ...viewport, deviceScaleFactor: 1 });
          await delay(600);
          const high = await page.evaluate(() => document.documentElement.scrollHeight);
          for (let k = 0; k * 16000 < high; k++) {
            const file = `${vpName}-animals-full${k ? `-${k + 1}` : ''}.png`;
            await page.screenshot({ path: join(out, file), captureBeyondViewport: true, clip: { x: 0, y: k * 16000, width: viewport.width, height: Math.min(16000, high - k * 16000) } }); report.push(file);
          }
          await page.setViewport(viewport);
          await overflow();
        } else if (name === 'weapons') {
          await open('weapons');
          await delay(1500);
          await shot('weapons');
          await overflow();
          // usage demos: a pistol, a rifle, a blade, a blunt weapon and the grenade, each caught mid-action
          const demos = (arg('demos', 'kestrel,tern,dagger,bat,pip')).split(',');
          for (const id of demos) {
            tag = `weapons demo ${id}`;
            await page.goto(`${base}weapons.html?demo#${id}`, { waitUntil: 'load', timeout: 900000 });
            await page.reload({ waitUntil: 'load' });
            await page.waitForFunction(i => window.__wdemo && document.body.dataset.demo === i, { timeout: 900000, polling: 100 }, id);
            const focus = () => page.evaluate(() => document.querySelector('#wd-vp').scrollIntoView({ block: 'center' }));
            const w = fn => page.waitForFunction(fn, { timeout: 45000, polling: 40 }).catch(async e => { console.log('wait failed', id, JSON.stringify(await page.evaluate(() => ({ s: window.__wdemo.state(), phase: window.__wdemo.phase, d: Object.keys(window.__wdemo.descriptor ?? {}) })))); throw e; });
            await focus();
            const cls = await page.evaluate(() => window.__wdemo.descriptor.cls ?? window.__wdemo.descriptor.class ?? '?');
            if (['kestrel', 'tern'].includes(id)) {
              await page.evaluate(() => window.__wdemo.setRate(0.12));
              await w(() => window.__wdemo.state().counters.shots >= 2);
              await page.evaluate(() => window.__wdemo.setPaused(true)); await delay(300); await shot(`weapons-${id}-fire`);
              await page.evaluate(() => { window.__wdemo.setRate(1); window.__wdemo.setPaused(false); window.__wdemo.setCamera('shoulder'); });
              await w(() => window.__wdemo.phase === 'reload' && window.__wdemo.state().out.reloadProgress > 0.45);
              await page.evaluate(() => { window.__wdemo.setPaused(true); window.__wdemo.setCamera('close'); }); await delay(300); await shot(`weapons-${id}-reload`);
              await page.evaluate(() => window.__wdemo.setPaused(false));
            } else if (id === 'pip') {
              await w(() => window.__wdemo.phase === 'flight' && window.__wdemo.state().grenade);
              await delay(400); await shot(`weapons-${id}-throw`);
              await w(() => { const g = window.__wdemo.state().grenade; return g && g.t > 3.6; });
              await page.evaluate(() => window.__wdemo.setPaused(true)); await delay(300); await shot(`weapons-${id}-blast`);
            } else {
              await page.evaluate(() => window.__wdemo.setRate(0.2));
              await w(() => window.__wdemo.state().out.swing.contact);
              await page.evaluate(() => window.__wdemo.setPaused(true)); await delay(300); await shot(`weapons-${id}-contact`);
              await page.evaluate(() => { window.__wdemo.setRate(1); window.__wdemo.setPaused(false); window.__wdemo.setCamera('side'); });
              await delay(1500); await shot(`weapons-${id}-swing`);
            }
            console.log(`weapon demo ${id} [${vpName}] class ${cls}`, JSON.stringify(await page.evaluate(() => window.__wdemo.state())));
            await overflow();
          }
        } else {
          await open(name);
          await delay(name === 'weapons' || name === 'vehicles' || name === 'city' ? 2500 : 600);
          await shot(name);
          // every image on the page must have loaded; a full-page shot for the pages that carry pictures
          await page.evaluate(() => Promise.all([...document.images].map(i => { i.loading = 'eager'; return i.decode().catch(() => {}); })));
          const broken = await page.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => i.getAttribute('src')));
          if (broken.length) note('image', `not loaded: ${broken.join(', ')}`);
          if (['index', 'roadmap', 'versions', 'unity', 'bevy', 'transit', 'business', 'people', 'city', 'vehicles'].includes(name)) {
            // at scale 1: a tall phone page at scale 2 is past Chrome's texture limit and the capture repeats itself
            await page.setViewport({ ...viewport, deviceScaleFactor: 1 });
            await delay(600);
            // past 16384 px the same happens at scale 1, so a taller page is shot in parts: -full.png, -full-2.png
            const tall = await page.evaluate(() => document.documentElement.scrollHeight), PART = 16000;
            for (let k = 0; k * PART < tall; k++) {
              const file = `${vpName}-${name}-full${k ? `-${k + 1}` : ''}.png`;
              await page.screenshot({ path: join(out, file), captureBeyondViewport: true, clip: { x: 0, y: k * PART, width: viewport.width, height: Math.min(PART, tall - k * PART) } }); report.push(file);
            }
            await page.setViewport(viewport);
          }
          // canvases and the 3D viewer are shot as plain viewport captures (a full-page capture can blank a WebGL canvas)
          for (const [sel, label] of name === 'city' ? [['#map', 'map'], ['#rmap', 'rmap']] : name === 'vehicles' ? [['#vp', 'viewer']] : name === 'transit' ? [['#tmap', 'map']] : []) {
            await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel);
            await delay(1500);
            await page.screenshot({ path: join(out, `${vpName}-${name}-${label}.png`) }); report.push(`${vpName}-${name}-${label}.png`);
            const blank = await page.evaluate(q => { const c = document.querySelector(q); if (!c) return 'missing'; const r = c.getBoundingClientRect(); return r.width < 50 || r.height < 50 ? 'tiny' : ''; }, sel);
            if (blank) note('canvas', `${sel} is ${blank}`);
          }
          if (name === 'vehicles') {
            // the Bevy fleet's viewer loads only when a card asks for it: open a boat and an aircraft
            for (const id of ['tern_sloop', 'kestrel_heli']) {
              await page.evaluate(n => document.querySelector(`#bevy-${n} button`)?.click(), id);
              await page.waitForFunction(n => document.querySelector('#bevy-vp')?.dataset.shown === n, { timeout: 900000, polling: 200 }, id);
              await page.evaluate(() => document.querySelector('#bevy-vp').scrollIntoView({ block: 'center' }));
              await delay(1500);
              await page.screenshot({ path: join(out, `${vpName}-vehicles-bevy-${id}.png`) }); report.push(`${vpName}-vehicles-bevy-${id}.png`);
            }
            // every car in the picker gets its own viewer shot
            const count = await page.evaluate(() => document.querySelectorAll('#picker button').length);
            for (let i = 0; i < count; i++) {
              const label = await page.evaluate(n => { const b = document.querySelectorAll('#picker button')[n]; b.click(); return b.firstChild.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-'); }, i);
              await page.evaluate(() => document.querySelector('#vp')?.scrollIntoView({ block: 'center' }));
              await delay(3000);
              await page.evaluate(() => document.querySelector('#vp')?.scrollIntoView({ block: 'center' }));
              await delay(500);
              await page.screenshot({ path: join(out, `${vpName}-vehicles-car-${label}.png`) }); report.push(`${vpName}-vehicles-car-${label}.png`);
            }
          }
          await overflow();
        }
      } catch (error) { note('script', `${name}: ${error.message}`); try { await shot(`${name}-FAILED`); } catch { /* page gone */ } }
    }
    await page.close();
  }
} finally {
  await browser.close();
  server?.close();
}
writeFileSync(join(out, 'report.json'), JSON.stringify({ base, shots: report, problems }, null, 1));
console.log(`${report.length} screenshots in ${out}; ${problems.length} problem(s)`);
process.exit(problems.length ? 1 : 0);
