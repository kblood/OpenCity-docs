import { chrome, $, h, fail, ready } from '../common.js';
import { getPins, describes, commitLink, fig, table, list, code } from '../versions.js';

chrome('versions');
const app = $('#app');
try {
  const { bevy, bevyPort } = await getPins();
  app.replaceChildren(
    h('h1', {}, 'Bevy version'),
    h('p', { class: 'lede' }, 'The OpenCity game in Rust with the Bevy 0.20.1 engine, drawn in a pixelated low-resolution 3D style. It started as an experiment and is now being ported in full.'),
    h('p', {}, h('span', { class: 'pill warn' }, 'in progress'), ' The joined game is playable on the branch ', h('b', {}, bevyPort.branch), ', the third test version. It has been built and started on Windows; the full automated test run has not finished. It is not on main yet, where only walking and driving are.'),
    describes(bevy, 'OpenCityBevy'),
    h('p', { class: 'muted small' }, 'The joined game is described at ', commitLink(bevyPort), ` on ${bevyPort.branch} (${bevyPort.date}).`),
    h('h2', {}, 'The look'),
    h('p', {}, 'The picture is rendered at 320x180, 480x270 or 640x360 and scaled up, with vertex wobble and dithering that can be switched off. Surface textures, clouds, water, the walking figure, lamps and trees are drawn by code, the cars are low-poly conversions, and the HUD uses its own 5x7 bitmap font.'),
    h('div', { class: 'shots two' },
      fig('img/bevy-driving.png', 'Driving a car down a wide street in the pixelated style, with the speed shown bottom right', 'Driving, day, 320x180.'),
      fig('img/bevy-downtown.png', 'The player figure on a downtown street with low-poly trees', 'On foot downtown, 320x180.'),
      fig('img/bevy-dusk.png', 'A pink dusk sky over low houses', 'Dusk, 320x180.'),
      fig('img/bevy-night.png', 'A night street with lit windows and stars', 'Night, 480x270.')),
    h('p', { class: 'muted small' }, 'The pictures are from the small prototype on main. The joined game has new figures and a fuller screen.'),
    h('h2', {}, `What you get on ${bevyPort.branch}`),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'The street'), list([
        'AI traffic with signals, walk lights and horns.',
        'Walkers and benches, with new drawn figures.',
        'Take a parked car, or pull a driver out of one; dive out at speed.',
        'Damage, breakable lamps and street furniture, explosions and flat tyres.'])),
      h('div', { class: 'panel' }, h('h3', {}, 'Weapons and police'), list([
        'Knife, bat, pistol, SMG, shotgun and rifle; punch, block, crouch and take cover.',
        'Shooting from cars.',
        'Witnesses who call, wanted stars, patrol cars and officers, arrest.',
        'Roadblocks with spike strips from four stars, and a simple helicopter with a searchlight at five.'])),
      h('div', { class: 'panel' }, h('h3', {}, 'Work and money'), list([
        'Missions started at rings, and a phone with contacts, jobs and messages.',
        'Taxi shifts, street races, ambulance and fire runs, and a cab to ride.',
        'Shops, till robbery, mugging, lock-up garages, a used-car dealer, a tow lot and a respray shop.',
        'Autosave and three save slots, quick save and quick load.'])),
      h('div', { class: 'panel' }, h('h3', {}, 'Screen, sky and sound'), list([
        'Title and pause menus, city map with a route, settings, rebindable controls, gamepad and subtitles.',
        'Day and night with changing weather: clear, cloudy, overcast, rain, storm and fog.',
        'Engines, guns, footsteps and street ambience, and five radio stations in cars.']))),
    h('h3', {}, 'Known limits'),
    list([
      'Nobody has judged the sound by ear yet.',
      'Police sometimes arrive late.',
      'Taxi pay is high.',
      'Traffic cars now and then touch a wall.']),
    h('h3', {}, 'Being worked on, not in this version'),
    list(['Motorbikes.', 'A full police helicopter that follows, warns and can be shot down.', 'Hideouts.', 'The army at five stars.', 'Swimming and boats.', 'Aircraft.', 'The story.']),
    h('h2', {}, 'What the current main can do'),
    list([
      'Walk, run and jump around the city, with collision.',
      'Take a parked car and drive it.',
      'Day, dusk and night, and three picture sizes.',
      'Keyboard, mouse and gamepad, pause screen and fullscreen.']),
    h('p', {}, 'Traffic, police, missions, saves and sound are not on main.'),
    h('h2', {}, 'Controls'),
    h('p', {}, `These are the default keys on ${bevyPort.branch}; most can be changed in the Controls menu.`),
    table(['Keyboard and mouse', 'Gamepad', 'Action'], [
      ['WASD or arrows, mouse', 'Sticks', 'Walk or drive, look around'],
      ['Shift, Space', 'LB, A', 'Run; jump, or handbrake in a car'],
      ['C, Q', 'L3, d-pad down', 'Crouch, take cover'],
      ['F', 'Y', 'Get in or out, pull a driver out'],
      ['E', 'B', 'Use, talk'],
      ['Right and left mouse, R', 'LT, RT, X', 'Aim, fire, reload (in a car: LB aims, RB fires)'],
      ['V, B', 'R3, RB', 'Punch or swing, block'],
      ['Mouse wheel', 'd-pad left and right', 'Change weapon'],
      ['H, L, .', 'L3, d-pad down, d-pad right', 'Horn, headlights, next radio station'],
      ['T, M', 'd-pad up, Back', 'Phone, map'],
      ['P or Esc', 'Start', 'Pause and menus'],
      ['F5, F9, F11', '', 'Quick save, quick load, full screen'],
      ['N, U', '', 'Jump to day, dusk or night; put the player or car back on the street'],
    ]),
    h('p', { class: 'muted small' }, 'Main has fewer keys and some differ: there P changes the picture size, R puts you back on free ground and Esc pauses.'),
    h('h2', { id: 'build' }, 'Build and package'),
    h('p', {}, 'There is no download. You need Rust (the version in rust-toolchain.toml is chosen automatically), Node 20 or newer, Git, and on Windows the MSVC build tools. On Linux you also need a C compiler, pkg-config and libudev-dev.'),
    code(`git clone ${bevy.repo}\ncd OpenCityBevy\ngit switch ${bevyPort.branch}     # leave this out for main\nnode tools/fetch-assets.mjs     # city and cars, every file checked\ncargo run --release`),
    h('p', {}, `The first fetch makes the city with the exporter of the web version at a pinned commit and takes a few minutes. To make a folder that runs by double-click (on ${bevyPort.branch}):`),
    code('node tools/build-release.mjs\nnode tools/package.mjs --out <folder>'),
    h('p', {}, 'On Linux the same commands make the Linux version, started with ./OpenCityBevy; main does not have Linux packaging yet. On main, build with cargo build --release, and add --remap-path-prefix before sharing the result.'),
    h('h2', {}, 'How it is tested'),
    list([
      'cargo fmt, clippy with warnings as errors, and cargo test for each crate.',
      'A smoke run without a window that sends real key messages and writes pictures and a JSON report.',
      'A headless run with a scripted player that walks, takes cars, drives and shoots, and fails on errors or broken states. It needs no graphics card.',
      'A separate check of the real window.']),
    h('h2', {}, 'How the code is split'),
    h('p', {}, `Main is one package with plain engine-free files for the car and the walker. ${bevyPort.branch} is a workspace with one crate per system:`),
    list([
      'oc-contract: the components, resources and messages that systems use to talk to each other.',
      'oc-city: reads the city export and does collision.',
      'One crate per system: the rules as plain code without the engine, and a Bevy plugin behind the game feature.',
      'The main package: adds the plugins, joins them, and owns the game loop, camera and drawing.']),
    table(['Crate', 'What it gives'], [
      ['oc-traffic', 'AI cars and drivers, signals'],
      ['oc-people', 'Walkers, witnesses, robbery and dropped cash'],
      ['oc-police', 'Wanted level, pursuit, arrest, roadblocks, helicopter'],
      ['oc-combat', 'Weapons, fighting, cover, damage, shooting from cars'],
      ['oc-vehicles', 'Handling, damage, breakable props, explosions, tyres'],
      ['oc-missions', 'Missions, phone, taxi, races, ambulance and fire runs'],
      ['oc-economy', 'Money, shops, garages, dealer, saves'],
      ['oc-hud', 'Menus, map, settings, controls, gamepad'],
      ['oc-sky', 'Time of day, weather, light, signs'],
      ['oc-sound', 'Effects, ambience and radio'],
      ['oc-figures', 'The drawn people and their movements'],
    ]));
  ready();
} catch (error) { fail(error, app); }
