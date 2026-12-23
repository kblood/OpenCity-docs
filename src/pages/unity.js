import { chrome, $, h, fail, ready } from '../common.js';
import { getPins, describes, fig, table, list, code } from '../versions.js';

chrome('unity');
const app = $('#app');
try {
  const { unity } = await getPins();
  const doc = path => `${unity.repo}/blob/${unity.sha}/${path}`;
  app.replaceChildren(
    h('h1', {}, 'Unity version'),
    h('p', { class: 'lede' }, 'The OpenCity desktop client in Unity 6.3 LTS with URP 17.3. The web version stays the only city generator: the city is exported from it, never ported. The first goal is parity with what works in the browser.'),
    h('p', {}, h('span', { class: 'pill warn' }, 'paused'), ' Not developed at the moment, and not dropped. The game being developed is the Bevy version; the web version gets maintenance only.'),
    describes(unity, 'OpenCityUnity'),
    h('div', { class: 'shots two' },
      fig('img/unity-walk.jpg', 'The player on a sidewalk beside pedestrians and passing cars', 'Start of a session on HIGH: pedestrians, traffic and signals. Pictures on this page are from 15 December 2026.'),
      fig('img/unity-shelter.jpg', 'The player at a parked car next to a bus shelter', 'At a car door by a bus shelter.'),
      fig('img/unity-motorcycle.jpg', 'The player riding a motorcycle along a waterfront road', 'The motorcycle on the waterfront road.'),
      fig('img/unity-mission.jpg', 'A car at a junction under a banner saying the mission Corner Courier is passed', 'The Corner Courier mission passed.')),
    h('h2', {}, 'What is on main'),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'On foot, guns and crime'), list([
        'Walk, run, jog and jump.',
        'A pistol, a shotgun and a rifle, aimed over the shoulder. People flinch, fall or die; a gunshot sends walkers running and drivers speeding off. No shooting from a car or bike.',
        'Aim at a pedestrian to mug them; cash can be picked up.',
        'Health and armour bars; at zero you wake at a hospital for a fee.'])),
      h('div', { class: 'panel' }, h('h3', {}, 'Cars and bikes'), list([
        'Get in at a door, pull a driver out of slow traffic, break into a locked car or ride as a passenger.',
        'Damage, smoke, engine fire, explosion and burst tyres.',
        'Five live radio stations in a car.',
        'A bicycle and a motorcycle with gears.'])),
      h('div', { class: 'panel' }, h('h3', {}, 'Police'), list([
        'Witnesses phone in what they see, and you can stop a call.',
        'The police only know what they see and hear. Unseen and outside the wanted area, the stars cool.',
        'Foot officers, roadblocks with spike strips from three stars, a helicopter at five.',
        'An arrest means being cuffed on foot; bail is $150.'])),
      h('div', { class: 'panel' }, h('h3', {}, 'City life and progress'), list([
        'A corner market, wardrobes and a repair and respray shop.',
        'Lock-up garages that keep your cars, towing and impound, and a used-car lot.',
        'City map with waypoint and GPS line; missions started at rings.',
        'Weather cycle of clear, overcast and rain with less grip; lamps in the gloom.',
        'Title screen, autosave and three save slots, rebindable keys and buttons.']))),
    h('p', {}, 'Not there yet: interiors. The city is a 23-tile slice of the export with a wall at its edge, and some missions and features are only partly done. The full list is in the ', h('a', { href: doc('docs/BACKLOG.md') }, 'backlog'), '.'),
    h('h2', {}, 'Written but not landed'),
    h('div', { class: 'panel' }, h('p', {}, h('span', { class: 'pill warn' }, 'not on main'), ' These exist on branches and are paused. None of them is in the game, and some have never been compiled or run.'),
      list([
        'Diving and rolling out of a car at speed.',
        'Signs on shops, garages and other places in the world.',
        'A new mission, Night Manifest.',
        'A running day and night clock.',
        'A phone for the player.',
        'More street reactions from people.',
        'Damage from traffic crashes.',
        'Melee fighting.'])),
    h('h2', {}, 'Controls'),
    h('p', {}, 'Every key and pad button can be rebound from the pause menu, and F1 shows the full sheet. The main ones:'),
    table(['Keyboard and mouse', 'Gamepad', 'Action'], [
      ['W A S D, mouse', 'left and right stick', 'Walk and look'],
      ['Shift, Space', 'L3, A', 'Sprint, jump'],
      ['1 2 3, wheel', 'd-pad left and right', 'Choose a weapon'],
      ['Right and left mouse, R', 'LT, RT, LT + X', 'Aim, fire, reload'],
      ['F, Shift+F', 'X, LB + X', 'Get in or out, ride as passenger'],
      ['W S A D, Space', 'RT, LT, stick, A', 'Drive, handbrake'],
      ['H, C, L', 'L3, R3, d-pad up', 'Horn, look back, lamps'],
      [', and .', 'd-pad left and right', 'Radio station in a car'],
      ['E', 'B', 'Use a shop, open a door, stop a witness call'],
      ['J, M, Y', 'LB + d-pad right, Back, LB + Y', 'Start a mission, map, next weather'],
      ['F5, F9, Esc', 'LB + d-pad, Start', 'Quick save, quick load, pause'],
    ]),
    h('h2', {}, 'Quality tiers'),
    h('p', {}, 'Four tiers, each with its own render pipeline asset, chosen on the pause menu and kept for the next start. MEDIUM is the default. The figures below are design targets from the plan, not measured results on the named hardware.'),
    table(['Tier', 'Target hardware', 'Resolution', 'Shadows', 'Crowd near / mid / far', 'Physics cars'], [
      ['MINIMAL', 'GTX 1060 / RX 580', '1080p at 50%', '120 m', '15 / 60 / 200', '10'],
      ['LOW', 'GTX 1660 to RTX 2060', '1080p at 67%', '200 m', '25 / 100 / 300', '15'],
      ['MEDIUM', 'RTX 3060 / RX 6600', '1440p at 67%', '400 m', '40 / 200 / 800', '25'],
      ['HIGH', 'RTX 3080 Ti', '1440p at 83%', '800 m', '60 / 300 / 1500', '35'],
    ]),
    h('h2', { id: 'build' }, 'Build it from source'),
    h('p', {}, 'There is no download. You need Unity 6000.3.27f1, Node, Git and, for IL2CPP builds, the MSVC C++ build tools. The repository does not commit the city export, the GameSystems kits or the car models; fetch them first:'),
    code('node tools/fetch-kits.mjs\nnode tools/fetch-opencity.mjs\nnode tools/fetch-vehicles.mjs\nnode tools/unity-run.mjs -- -executeMethod OpenCity.EditorTools.Ci.BuildWindows -buildTarget StandaloneWindows64 -- --out Builds/win64'),
    h('p', {}, 'The build tool runs the editor headless in a separate copy of the project; see the top of tools/unity-run.mjs and the ', h('a', { href: doc('README.md') }, 'README'), ' before the first run. The result is a zip with OpenCity.exe.'),
    h('h2', {}, 'How it is tested'),
    list([
      'EditMode and PlayMode tests in the editor, and dotnet tests for the engine-free parts (city data, crowd, traffic, smoke helpers).',
      'Player smoke runs: the built game plays scripted routes with real input and writes pictures, frame times and results. The long route is split into groups.',
      'GitHub Actions checks for the licence ledger, materials, the no-Asset-Store rule, repository size and the tool tests. It does not run Unity.',
      'Automated runs are silent.']));
  ready();
} catch (error) { fail(error, app); }
