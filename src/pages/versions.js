import { chrome, $, h, fail, ready, REPO, PLAY } from '../common.js';
import { getPins, short, commitLink, fig, compare } from '../versions.js';

chrome('versions');
const app = $('#app');
const link = (href, text) => h('a', { href }, text);
try {
  const [pins, build] = await Promise.all([getPins(), fetch('data/build.json').then(r => r.json())]);
  const { unity, bevy } = pins;
  app.replaceChildren(
    h('h1', {}, 'Versions of the game'),
    h('p', { class: 'lede' }, 'OpenCity exists as three programs. They share the city, which is made by one generator in the web version and exported for the other two. They do not share progress: what one version can do, another may not.'),
    h('div', { class: 'shots' },
      fig('img/real-high-street.jpg', 'A high street in the web version', 'Web: three.js in the browser.'),
      fig('img/unity-walk.jpg', 'The player on a sidewalk with pedestrians and traffic in the Unity version', 'Unity: desktop, rendered with URP.'),
      fig('img/bevy-downtown.png', 'A downtown street in the low-resolution pixelated Bevy version', 'Bevy: low resolution on purpose.')),
    compare(['', 'Web', 'Unity', 'Bevy'], [
      ['Purpose', 'The first version and concept lab; the only city generator.', 'The desktop client, aiming at parity with the web version first.', 'A port of the game to Rust with a retro look; began as an experiment.'],
      ['Look', 'Realistic 3D with four quality tiers.', 'Realistic 3D (Unity 6.3, URP) with four quality tiers.', 'Pixelated, 320x180 to 640x360, with day, dusk and night.'],
      ['Status', 'Maintenance only.', 'Paused while the Bevy port is made. Not dropped.', 'In progress: joined and playable on a test branch, not yet on main.'],
      ['Platforms', 'A desktop browser.', 'Windows. The project settings cover Linux, but only the Windows build is documented.', 'Windows. Linux packaging is on branches, not yet on main.'],
      ['Playable today', 'The most: missions, police, weapons, vehicles, shops, buses, radio and more.', 'A downtown slice: on foot, guns, cars and bikes, police, shops, garages, missions, weather, saves.', 'On the test branch: traffic, people, police, weapons, vehicles, missions and jobs, shops, saves, weather, radio. On main: walk and drive.'],
      ['Code', link(REPO, 'kblood/OpenCity'), link(unity.repo, 'kblood/OpenCityUnity'), link(bevy.repo, 'kblood/OpenCityBevy')],
      ['How to try', link(PLAY, 'Play it in the browser'), link('unity.html#build', 'Build it from source'), link('bevy.html#build', 'Build it from source')],
      ['Read more', link('city.html', 'The pages of this site'), link('unity.html', 'Unity version'), link('bevy.html', 'Bevy version')],
    ]),
    h('p', { class: 'muted small' }, 'The pages describe these commits: web ', h('a', { href: `${REPO}/commit/${build.opencity}` }, short(build.opencity)), ', Unity ', commitLink(unity), ` (${unity.date}), Bevy `, commitLink(bevy), ` (${bevy.date}) with its test branch at `, commitLink(pins.bevyPort), `. No downloads are offered for the Unity and Bevy versions.`));
  ready();
} catch (error) { fail(error, app); }
