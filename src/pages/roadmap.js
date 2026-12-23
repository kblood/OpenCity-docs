import { chrome, $, h, getJSON, fail, ready } from '../common.js';
import { getPins, table, list, buildName, pinnedBuild, commitLink } from '../versions.js';

chrome('roadmap');
const app = $('#app');
try {
  const [pins, builds, road] = await Promise.all([getPins(), getJSON('builds.json'), getJSON('roadmap.json')]);
  const repo = pins.bevy.repo;
  app.replaceChildren(
    h('h1', {}, 'Plan and builds'),
    h('p', { class: 'lede' }, 'Where the Bevy version of OpenCity is going, and the builds made so far.'),
    h('p', {}, 'A version number has three parts, 0.<milestone>.<build>. The build is the number of the owner build and goes on counting when a new milestone starts. It starts at 0.5 because the web version used 0.2 and had 0.3 and 0.4 planned.'),
    h('p', {}, 'This is a plan, without dates. A milestone closes when every line under it is true, and the owner decides when that is.'),
    h('p', { class: 'muted' }, 'Milestone 0.9 names a desktop browser as a goal. A browser version of the Bevy game is only an experiment and is not published.'),
    ...road.milestones.map(m => h('div', { class: 'panel' },
      h('h3', {}, `${m.v} `, h('span', { class: m.v === road.open ? 'pill' : 'pill warn' }, m.v === road.open ? 'open' : 'planned')),
      h('p', {}, m.about), h('p', { class: 'muted small' }, 'Done when:'), list(m.done))),
    h('h2', { id: 'builds' }, 'Build history'),
    h('p', {}, `The builds up to play-27 go by their play names (the program itself says 0.1.0, in play-27 too, because the number missed its test). The first with a real number is play-28 = 0.5.28; the title page is meant to show it, which has not yet been seen in a picture. The newest is ${buildName(pinnedBuild(builds, pins.bevy))}. The list starts at play-4, the first one marked in the history of the main branch. None of them is offered as a download.`),
    h('div', { class: 'builds' }, table(['Build', 'Date', 'Commit', 'Main news'], builds.map(b => [buildName(b), b.date, commitLink({ repo, sha: b.commit }), b.news]))));
  ready();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
} catch (error) { fail(error, app); }
