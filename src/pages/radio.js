import { chrome, $, h, getJSON, url, mmss, fail, ready } from '../common.js';
import { createRadio } from '@repo/src/game/sound/radio.js';

chrome('radio');
const app = $('#app');

try {
  const data = await getJSON('radio.json');
  const real = data.stations.filter(s => !s.placeholder), test = data.stations.filter(s => s.placeholder);
  let playingAudio = null;
  const player = (item, station) => {
    const audio = h('audio', { controls: true, preload: 'none', src: url(`audio/radio/${item.file}`) });
    audio.addEventListener('play', () => { if (playingAudio && playingAudio !== audio) playingAudio.pause(); playingAudio = audio; });
    return audio;
  };
  const trackCard = (t, station) => {
    const c = t.credit ?? {};
    return h('div', { class: 'panel' },
      h('div', { class: 'toolbar', style: 'margin:0 0 6px' }, h('b', {}, t.title), h('span', { class: 'pill' }, t.kind === 'track' ? 'track' : t.kind === 'dj' ? 'station ID' : 'ad spot'),
        h('span', { class: 'muted small' }, mmss(t.duration)), h('span', { class: 'pill good' }, c.licence ?? 'unknown')),
      player(t, station),
      h('p', { class: 'muted small', style: 'margin:8px 0 0' }, c.model ? `${t.artist}. Model ${c.model} (${c.modelLicence}), seed ${c.seed}, ${c.kindOfTrack} track, ${c.lufs} LUFS.` : `${t.artist}. ${c.note ?? ''}`),
      c.prompt ? h('details', {}, h('summary', {}, 'Generation prompt and lyrics'), h('p', { class: 'small' }, h('b', {}, 'Prompt: '), c.prompt),
        c.lyrics ? h('pre', {}, c.lyrics) : null, h('p', { class: 'muted small' }, `Lyrics: ${c.lyricsOrigin ?? 'original'}.`)) : null);
  };
  const stationCard = s => h('section', { class: 'panel', id: s.id, style: `border-left:4px solid ${s.color}` },
    h('div', { class: 'toolbar', style: 'margin:0' }, h('h3', { style: 'margin:0' }, s.name), h('span', { class: 'pill' }, `${s.frequency} FM`), h('span', { class: 'pill' }, s.genre),
      h('span', { class: 'pill' }, s.mood), s.placeholder ? h('span', { class: 'pill warn' }, 'placeholder test signal') : h('span', { class: 'pill good' }, 'AI-generated music')),
    h('div', { class: 'cols', style: 'margin-top:10px' }, [...s.tracks, ...s.dj, ...s.ads].map(t => trackCard(t, s))),
    s.rotation ? h('p', { class: 'muted small' }, `Rotation: ${s.rotation.tracksPerBreak} track(s) per break, an ad every ${s.rotation.adEvery} breaks.`) : null);

  const live = buildPlayer(data);
  app.replaceChildren(
    h('h1', {}, 'Radio'),
    h('p', { class: 'lede' }, `${real.length} stations with original AI-generated music, plus ${test.length} placeholder test-signal stations that exercise the DJ and advert rotation code. The player below is the game\'s own radio. Under it every track has a plain player of its own; only one plays at a time.`),
    live,
    h('h2', {}, 'Station library'),
    h('div', { class: 'panel' }, h('h3', {}, 'Where the music comes from'),
      h('p', {}, `Every station track was generated locally with ${data.generatedWith}. Code and weights are ${data.modelLicence}; prompts are genre and mood tags only, and the lyrics are original. The licence on every track is ${data.licence}.`),
      h('p', { class: 'muted small' }, data.provenanceNote),
      h('p', { class: 'muted small' }, 'The game has no spoken DJ or news yet: only the placeholder stations carry station IDs and ads, and those are test chimes.')),
    h('div', { class: 'toolbar' }, real.map(s => h('a', { class: 'btn', href: `#${s.id}`, style: `border-color:${s.color}` }, `${s.frequency} ${s.name}`))),
    real.map(stationCard),
    h('h2', {}, 'Placeholder test stations'),
    h('p', { class: 'muted' }, 'Synthetic signals used by the radio tests and the DJ/ad scheduler. They are not music and are expected to be replaced.'),
    test.map(stationCard));
  ready({ stations: data.stations.length });
} catch (error) { fail(error, app); }

/** The in-car radio as a real player: the game's createRadio (src/game/sound/radio.js) over the game's station manifest. */
function buildPlayer(data) {
  const byName = new Map(data.stations.map(s => [s.name, s]));
  const REAL_CLOCK = () => Date.now() / 1000;
  let skew = 0, context = null, master = null, radio = null, timer = 0, poll = 0, power = false, tier = 'MEDIUM';
  const cam = { matrixWorld: { elements: new Array(16).fill(0) } }, drive = { id: 'site-demo', destroyed: false, position: [0, 0, 0] };
  const audio = { radioBus: () => (context ? { context, input: master } : null) };
  const stations = data.stations;
  const lo = 87.5, hi = 108.5, pos = f => `${((parseFloat(f) - lo) / (hi - lo)) * 100}%`;
  const freq = h('div', { class: 'dial-freq', 'aria-live': 'polite' }, 'OFF');
  const name = h('div', { class: 'dial-name' }, 'Radio off');
  const needle = h('div', { class: 'dial-needle', style: 'left:0;opacity:0' });
  const ticks = h('div', { class: 'dial-ticks' }, [88, 92, 96, 100, 104, 108].map(n => h('span', { style: `left:${pos(n)}` }, String(n))));
  const marks = stations.map((s, i) => h('button', { class: 'dial-mark', style: `left:${pos(s.frequency)};--c:${s.color}`, title: `${s.frequency} ${s.name}`,
    'aria-label': `Tune ${s.frequency} ${s.name}`, onclick: () => tuneTo(i) }));
  const dial = h('div', { class: 'dial-strip' }, ticks, marks, needle);
  const now = h('div', { class: 'nowplaying' }, h('p', { class: 'muted' }, 'Power the radio on, then pick a station on the dial or step with the arrows. It joins the station mid-programme, like the car radio does.'));
  const bar = h('div', { class: 'np-bar' }, h('i'));
  const status = h('p', { class: 'muted small', id: 'radio-status' }, 'Radio is off.');
  const btnPower = h('button', { class: 'primary', id: 'radio-power', onclick: () => (power ? off() : on()) }, 'Power on');
  const prev = h('button', { 'aria-label': 'Previous station', onclick: () => step(-1) }, '\u25C0');
  const next = h('button', { 'aria-label': 'Next station', onclick: () => step(1) }, '\u25B6');
  const vol = h('input', { type: 'range', min: '0', max: '1', step: '0.01', value: '0.8', 'aria-label': 'Volume', oninput: () => { if (master) master.gain.value = Number(vol.value); } });
  const tierSel = h('select', { 'aria-label': 'Radio quality tier', onchange: () => { tier = tierSel.value; radio?.setTier(tier); } },
    ['HIGH', 'MEDIUM', 'LOW', 'MINIMAL'].map(t => h('option', { value: t, selected: t === 'MEDIUM' }, t)));
  const skip = h('button', { title: 'Jump the programme clock to just before the end of what is on air, to hear the crossfade or the next break', onclick: skipAhead }, 'Skip to the next item');

  function tuneTo(i) {
    const go = () => { const r = radio; if (!r) return; if (r.stats().station) r.tune(i); else setTimeout(go, 120); };
    if (!power) on().then(go); else go();
  }
  function step(d) { if (!power) on(); else radio.step(d); }
  async function on() {
    if (power) return;
    power = true;
    context = new (window.AudioContext || window.webkitAudioContext)();
    master = context.createGain(); master.gain.value = Number(vol.value); master.connect(context.destination);
    await context.resume();
    radio = createRadio({ audio, manifestURL: () => url('audio/radio/stations.json'), clock: () => REAL_CLOCK() + skew });
    radio.setTier(tier);
    const beat = () => radio.update(performance.now() / 1000, drive, cam);
    beat(); timer = setInterval(beat, 250); poll = setInterval(refresh, 400);
    btnPower.textContent = 'Power off'; btnPower.classList.remove('primary'); status.textContent = 'Starting up...';
    window.__radio = radio;
  }
  function off() {
    power = false;
    clearInterval(timer); clearInterval(poll);
    radio?.dispose(); radio = null;
    setTimeout(() => { context?.close(); context = null; }, 120);
    btnPower.textContent = 'Power on'; btnPower.classList.add('primary');
    freq.textContent = 'OFF'; name.textContent = 'Radio off'; needle.style.opacity = '0';
    now.replaceChildren(h('p', { class: 'muted' }, 'Radio is off.')); status.textContent = 'Radio is off.';
  }
  function itemInfo(station, it) {
    const all = [...station.tracks, ...station.dj, ...station.ads];
    return all.find(t => t.title === it.title && (it.kind === t.kind || (it.kind === 'ad' && t.kind === 'ad') || (it.kind === 'dj' && t.kind === 'dj')));
  }
  function skipAhead() {
    if (!radio) return;
    const st = radio.stats(), station = byName.get(st.station), it = st.item && station && itemInfo(station, st.item);
    if (!it) return;
    skew += Math.max(0, it.duration - 6 - st.item.offset);
    radio.tune(st.index, false);
  }
  function refresh() {
    const st = radio.stats();
    if (st.loadError) { status.textContent = `Could not load the station list: ${st.loadError}`; return; }
    status.textContent = st.station ? `On air: ${st.station}. ${st.starts} programme item(s) started, ${st.slots.filter(s => !s.paused).length} audio slot(s) playing, tier ${st.tier}.` : (st.loaded ? 'Ring off: no station tuned (step on to the next).' : 'Loading the station list...');
    const station = st.station && byName.get(st.station);
    marks.forEach((m, i) => m.classList.toggle('tuned', i === st.index));
    if (!station) { freq.textContent = st.loaded ? 'OFF' : '...'; name.textContent = st.loaded ? 'Radio off' : 'Loading'; needle.style.opacity = '0'; return; }
    freq.textContent = `${station.frequency}`; name.textContent = station.name;
    freq.style.color = station.color; needle.style.left = pos(station.frequency); needle.style.opacity = '1'; needle.style.background = station.color;
    const it = st.item && itemInfo(station, st.item);
    if (!it) return;
    const c = it.credit ?? {}, key = `${station.id}|${it.title}|${it.kind}`;
    if (now.dataset.key !== key) {
      now.dataset.key = key;
      now.replaceChildren(
        h('div', { class: 'toolbar', style: 'margin:0' }, h('b', { class: 'np-title' }, it.title),
          h('span', { class: 'pill' }, it.kind === 'track' ? 'track' : it.kind === 'dj' ? 'station ID / DJ break' : 'ad spot'),
          h('span', { class: 'pill good' }, c.licence ?? 'unknown')),
        h('p', { class: 'muted small', style: 'margin:4px 0' }, `${it.artist}. ${station.genre}, ${station.mood}.`),
        bar,
        h('p', { class: 'muted small np-time' }),
        h('p', { class: 'small' }, c.model ? `Credit: generated with ${c.model} (${c.modelLicence}), seed ${c.seed}, ${c.kindOfTrack} track, ${c.lufs} LUFS; original lyrics. Track licence ${c.licence}.` : `Credit: ${c.note ?? 'procedural test signal'} (${c.licence ?? 'CC0-1.0'}).`),
        station.dj.length || station.ads.length ? h('p', { class: 'muted small' }, `This station rotates ${station.rotation?.tracksPerBreak ?? 1} track(s) per break (a station ID, with an ad every ${station.rotation?.adEvery ?? 3} breaks), with a crossfade between items on the ${st.tier} tier.`)
          : h('p', { class: 'muted small' }, 'This station is music only: the game has no spoken DJ yet. Tracks loop in a seeded shuffle and crossfade into each other.'));
    }
    bar.firstChild.style.width = `${Math.min(100, (st.item.offset / it.duration) * 100)}%`;
    now.querySelector('.np-time').textContent = `${mmss(st.item.offset)} / ${mmss(it.duration)}`;
  }
  return h('section', { class: 'panel radio-player', id: 'player' },
    h('h2', { style: 'margin-top:0' }, 'On air'),
    h('p', { class: 'muted' }, 'This is the game\'s own radio: the same code and the same station manifest, with the same programme clock, crossfades and station tuning. The dial is what you would turn in a car.'),
    h('div', { class: 'dial' }, h('div', { class: 'dial-readout' }, freq, name), dial),
    h('div', { class: 'toolbar' }, btnPower, prev, next, h('label', {}, 'Volume ', vol), h('label', {}, 'Tier ', tierSel), skip),
    status, now);
}
