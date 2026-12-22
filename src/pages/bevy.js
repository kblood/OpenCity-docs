import { chrome, $, h, fail, ready } from '../common.js';
import { getPins, describes, commitLink, fig, table, list, code } from '../versions.js';

chrome('versions');
const app = $('#app');
try {
  const { bevy, bevyPort } = await getPins();
  app.replaceChildren(
    h('h1', {}, 'Bevy version'),
    h('p', { class: 'lede' }, 'An experiment: the OpenCity city in Rust with the Bevy 0.20.1 engine, drawn in a pixelated low-resolution 3D style.'),
    h('p', {}, h('span', { class: 'pill warn' }, 'in progress'), ' The main branch is a small prototype. A full port of the game is being written on branches and has not been played as one game yet.'),
    describes(bevy, 'OpenCityBevy'),
    h('h2', {}, 'The look'),
    h('p', {}, 'The picture is rendered at 320x180, 480x270 or 640x360 and scaled up, with vertex wobble and dithering that can be switched off. Surface textures, clouds, water, the walking figure, lamps and trees are drawn by code, the cars are low-poly conversions, and the HUD uses its own 5x7 bitmap font.'),
    h('div', { class: 'shots two' },
      fig('img/bevy-driving.png', 'Driving a car down a wide street in the pixelated style, with the speed shown bottom right', 'Driving, day, 320x180.'),
      fig('img/bevy-downtown.png', 'The player figure on a downtown street with low-poly trees', 'On foot downtown, 320x180.'),
      fig('img/bevy-dusk.png', 'A pink dusk sky over low houses', 'Dusk, 320x180.'),
      fig('img/bevy-night.png', 'A night street with lit windows and stars', 'Night, 480x270.')),
    h('h2', {}, 'What the current main can do'),
    list([
      'Walk, run and jump around the city, with collision.',
      'Take a parked car and drive it.',
      'Day, dusk and night, and three picture sizes.',
      'Keyboard, mouse and gamepad, pause screen and fullscreen.']),
    h('p', {}, 'Traffic, police, missions, saves and sound are not on main.'),
    h('h2', {}, 'Controls'),
    table(['Key', 'Action'], [
      ['WASD or arrows', 'Walk or drive'], ['Mouse', 'Look around'], ['Shift', 'Run'], ['Space', 'Jump; handbrake in a car'],
      ['F or Enter', 'Get in or out of a car'], ['P', 'Picture size'], ['N', 'Day, dusk, night'], ['V / B', 'Vertex wobble / dithering'],
      ['R', 'Put the player or car back on free ground'], ['H', 'Hide the text'], ['F11', 'Borderless fullscreen'], ['Esc', 'Pause, free the mouse, quit'],
    ]),
    h('p', { class: 'muted small' }, 'A gamepad works too: sticks to move and look, triggers to drive. The port branches change some keys.'),
    h('h2', { id: 'build' }, 'Build and package'),
    h('p', {}, 'There is no download. You need Rust (the version in rust-toolchain.toml is chosen automatically), Node 20 or newer, Git, and on Windows the MSVC build tools.'),
    code('node tools/fetch-assets.mjs     # city and cars, every file checked\ncargo run --release'),
    h('p', {}, 'The first fetch makes the city with the exporter of the web version at a pinned commit and takes a few minutes. To make a folder that runs by double-click:'),
    code('cargo build --release\nnode tools/package.mjs --out <folder>'),
    h('p', {}, 'The program holds folder names from the PC that built it; build with --remap-path-prefix before sharing one.'),
    h('p', {}, h('b', {}, 'Linux: '), h('span', { class: 'pill warn' }, 'not on main'), ' The branch ', h('a', { href: `${bevy.repo}/tree/lane/linux-build` }, 'lane/linux-build'), ' and the port branches add Linux packaging. There you also need a C compiler, pkg-config and libudev-dev, and the packaged game starts with ./OpenCityBevy.'),
    h('h2', {}, 'How it is tested'),
    list([
      'cargo fmt, clippy with warnings as errors, and cargo test for the export reader, collisions, car, walking, HUD and shader.',
      'A smoke run without a window: it sends real key messages, walks, takes a car, drives, brakes and gets out, and writes pictures and a JSON report.',
      'A separate check of the real window.']),
    h('h2', {}, 'How the code is split'),
    h('p', {}, 'Main is one package with plain engine-free files for the car and the walker. The port branches (described here at ', commitLink(bevyPort), ` on ${bevyPort.branch}) turn it into a workspace with one crate per system:`),
    list([
      'oc-contract: the components, resources and messages that systems use to talk to each other. A system does not call another system directly.',
      'oc-city: reads the city export and does collision.',
      'One crate per system (crates/oc-*): the rules as plain code without the engine, and a Bevy plugin behind the game feature.',
      'The main package: joins the plugins and owns the game loop, camera and drawing.']),
    h('p', {}, 'Because the rules need no engine or graphics card, they can be tested on their own.'),
    h('h2', {}, 'State of the port'),
    h('div', { class: 'panel' }, h('p', {}, h('span', { class: 'pill warn' }, 'not on main'), ' Nothing here has been played as one game. Passing its own tests does not mean a feature works in the game.')),
    table(['Crate', 'What it is meant to give', 'State'], [
      ['oc-combat', 'Weapons, damage, health and armour, cover, down and busted', 'Passes its own tests'],
      ['oc-people', 'Walkers, witnesses, calls, robbery, dropped cash, benches', 'Passes its own tests'],
      ['oc-economy', 'Wallet, shop, garage and cash machine prompts, saves, outfits', 'Passes its own tests'],
      ['oc-police', 'Wanted stars, pursuit, arrest, helicopter, spike strips, roadblocks', 'Passes its own tests'],
      ['oc-traffic', 'AI cars and drivers, signals with walk lights, horns, frightened drivers', 'Passes its own tests'],
      ['oc-vehicles', 'Handling, damage, breakable props, explosions, bikes, flat tyres', 'Passes its own tests'],
      ['oc-hud', 'HUD, title and pause menus, map, settings, save slots, gamepad', 'Passes its own tests'],
      ['oc-missions', 'Missions and their markers', 'Written, being fixed and joined'],
      ['oc-sound', 'Sound', 'Written, being fixed and joined'],
      ['oc-figures', 'The drawn people', 'Written, being fixed and joined'],
      ['oc-sky', 'Sky, weather and light', 'Written, being fixed and joined'],
    ]));
  ready();
} catch (error) { fail(error, app); }
