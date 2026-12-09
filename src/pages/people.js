import { chrome, $, h, getJSON, fail, ready, REPO } from '../common.js';

chrome('people');
const app = $('#app');
const fig = (src, alt, caption) => h('figure', { class: 'card' }, h('img', { src, alt, style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, caption));
const table = (head, rows) => h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, head.map(t => h('th', {}, t)))), h('tbody', {}, rows.map(r => h('tr', {}, r.map(c => h('td', {}, c)))))));

const KEYS = [['7', 'Talk to the nearest person in front of you. Press again to say goodbye.'], ['1 to 6', 'Pick a choice while talking (the panel shows the numbers). These also work while riding a bus.'],
  ['Gamepad D-pad', 'Up starts a talk, up and down move the highlight, right confirms, left leaves.']];
const CHOICES = [
  ['Ask the way', 'stance; an injured player is sent to a clinic', 'A waypoint to a shop, ATM or bank, police station or pharmacy.'],
  ['Any news?', 'chattiness and rapport; police warn instead', 'A tip about a nearby business, marked on the map (a rumour).'],
  ['Small talk', 'night, rain, role', 'Builds rapport, so the next answers come out warmer.'],
  ['Compliment', 'warmth, and how often you asked', 'A clerk who likes it gives 10 percent off for 10 minutes.'],
  ['Threaten', 'boldness, and whether you are armed', 'They comply, defy or fight, and it is reported to the wanted system. A clerk gives 20 percent off; an armed threat can make a passer-by hand over cash.'],
  ['Ask for help', 'kindness, wanted level, injuries', 'Money, cover (they do not report you for 2 minutes), or a clinic.']];

try {
  const data = await getJSON('people.json');
  app.replaceChildren(
    h('h1', {}, 'People you can talk to'),
    h('p', { class: 'lede' }, 'Walk up to someone and press 7. They answer by temperament, mood and the situation, and what comes out of it feeds systems the game already has: the map, shop prices, the wallet and the wanted level. Every line they say is real speech from an original synthetic voice pack, and is captioned.'),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'Controls'), table(['Input', 'Action'], KEYS), h('p', { class: 'muted small' }, 'Letter keys were all taken, so talk went on 7. The keys are in the in-game controls sheet under People.')),
      h('div', { class: 'panel' }, h('h3', {}, 'Who you talk to'), h('ul', {},
        h('li', {}, h('b', {}, 'A clerk'), ' standing at a shop counter.'),
        h('li', {}, h('b', {}, 'A passenger'), ' while you ride a bus or train.'),
        h('li', {}, h('b', {}, 'Anyone else'), ' in front of you, or an officer.')),
        h('p', { class: 'muted small' }, 'The opening line depends on the situation: a drawn or aimed gun, a wanted level, a crime they saw in the last three minutes, night or rain, your injuries and their role. An aimed gun makes people cower or flee and report you; an officer arrests a wanted player; people with a grudge refuse.'))),
    h('div', { class: 'shots' },
      fig('img/v1-rumour.jpg', 'The player talking to a young woman outside a shop at night, with a panel listing the choices and a rumour marked on the map', 'A rumour at night (legacy city, HIGH): the answer, the choices, the tip marked on the minimap and the captions.'),
      fig('img/v1-talk-night.jpg', 'The player talking to a stranger at night with a wary opening line', 'A wary opener at night (real city, MEDIUM): "It is late. What do you want?"'),
      fig('img/v1-talk-day.jpg', 'The player talking to a stranger by day, the opening line and choices shown', 'The opener by day (real city, HIGH).')),
    h('h2', {}, 'The choices'),
    table(['Choice', 'The answer depends on', 'What it does'], CHOICES),
    h('p', { class: 'muted small' }, 'The dialogue rules live in the GameSystems social kit and are standalone; OpenCity adapts the effects. There is no reputation store and no rumour database: lasting results go through the wanted level, shop prices, the wallet and the map.'),
    h('h2', {}, 'The voice pack'),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'What it is'), h('ul', {},
        h('li', {}, `${data.voices.length} voices and ${data.lines.toLocaleString('en')} lines, about 6.7 MiB of Opus at 24 kHz mono, normalised for loudness. Usually three variants of each line.`),
        h('li', {}, 'Made with Kokoro-82M (Apache-2.0) run locally through kokoro-onnx (MIT), using Kokoro\'s own synthetic voice styles, some blended or pitch-shifted into new voices. No real person was cloned.'),
        h('li', {}, 'The line text is original, written for OpenCity. The generated audio is CC0-1.0. It is listed on the credits page.'))),
      h('div', { class: 'panel' }, h('h3', {}, 'Voices'), table(['Voice', 'Lines'], data.voices.map(v => [h('code', {}, v.id), v.lines])))),
    h('h2', {}, 'Cost and tiers'),
    h('p', {}, 'When nobody is talking the talk costs nothing: the social job idles at 0 Hz and the panel is built on first use. The smoke measured the same frame rate before and during a talk, within the usual run-to-run spread. The number of bystanders who turn to look is 3 on HIGH, 2 on MEDIUM, 1 on LOW and none on MINIMAL, and the panel drops the temperament and mood pill on MINIMAL. Captions and the panel show on every tier.'),
    h('div', { class: 'panel' }, h('h3', {}, 'Status, honestly'),
      h('p', {}, h('span', { class: 'pill good' }, 'works'), ' A player smoke with real keys passed 96 of 96 checks in both worlds on all four tiers, by day and by night, with no page errors: the talk opens, the answer depends on the situation, every choice gets an answer from the voice pack with a caption, a waypoint is set by asking the way and by a rumour, and the panel closes.'),
      h('p', {}, h('span', { class: 'pill warn' }, 'open'), ' The map note for a rumour is generic. The "E Feed" prompt overlaps the captions. Clerks and passengers are not covered by a GPU smoke yet.'),
      h('p', {}, h('a', { class: 'btn', href: 'docs.html#/V1_TALK_NOTES' }, 'Talk notes (V1)'), ' ', h('a', { class: 'btn', href: `${REPO}/tree/master/docs/evidence/v1` }, 'V1 evidence'), ' ', h('a', { class: 'btn', href: `${REPO}/tree/master/src/game/social` }, 'src/game/social'), ' ', h('a', { class: 'btn', href: 'credits.html' }, 'Credits'))));
  ready();
} catch (error) { fail(error, app); }
