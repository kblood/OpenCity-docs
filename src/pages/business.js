import { chrome, $, h, getJSON, fail, ready, REPO } from '../common.js';

chrome('business');
const app = $('#app');
const GS = 'https://github.com/kblood/GameSystems';

/** The hold-up state machine as an inline SVG: states as boxes, arrows with the trigger. */
function diagram() {
  const box = (x, y, w, title, sub) => `<g><rect x="${x}" y="${y}" width="${w}" height="58" rx="9" fill="var(--panel,#1c2530)" stroke="var(--accent,#5ad0ff)"/><text x="${x + w / 2}" y="${y + 25}" text-anchor="middle" font-weight="700" fill="currentColor" font-size="15">${title}</text><text x="${x + w / 2}" y="${y + 45}" text-anchor="middle" fill="currentColor" font-size="12" opacity=".75">${sub}</text></g>`;
  const arrow = (x1, y1, x2, y2, label, ly = -8) => `<g stroke="currentColor" fill="none" stroke-width="1.6" opacity=".9"><path d="M${x1} ${y1} L${x2} ${y2}" marker-end="url(#ah)"/></g><text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 + ly}" text-anchor="middle" fill="currentColor" font-size="12">${label}</text>`;
  return `<svg viewBox="0 0 900 230" width="100%" role="img" aria-label="Hold-up states: idle, filling, robbed, then back to idle after the cooldown"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>
    ${box(10, 60, 150, 'idle', 'shop open, serving')}${box(270, 60, 190, 'filling', 'clerk fills the bag')}${box(570, 60, 220, 'robbed', 'shut, clerk gone or cowering')}
    ${arrow(160, 89, 270, 89, 'aim at clerk: alarm')}${arrow(460, 89, 570, 89, 'done, or rush (U)')}
    <path d="M680 118 C680 200 85 200 85 118" fill="none" stroke="currentColor" stroke-width="1.6" marker-end="url(#ah)" opacity=".9"/><text x="380" y="196" text-anchor="middle" fill="currentColor" font-size="12">cooldown ends: reopens, register refilled</text>
    <path d="M365 118 C365 160 600 160 650 118" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="4 4" marker-end="url(#ah)" opacity=".7"/><text x="520" y="152" text-anchor="middle" fill="currentColor" font-size="12" opacity=".85">aim lost: robbed, no payout</text></svg>`;
}

try {
  const data = await getJSON('robbery.json');
  // group the business types that share one policy
  const groups = new Map();
  for (const t of data.types) {
    const key = JSON.stringify([t.durationS, t.cooldownS, t.payout, t.alarmDelayS, t.clerkFlees, t.vault?.cash ?? 0]);
    if (!groups.has(key)) groups.set(key, { ...t, labels: [], register: [Infinity, 0] });
    const g = groups.get(key);
    g.labels.push(t.label ?? t.id);
    g.register = [Math.min(g.register[0], t.register[0]), Math.max(g.register[1], t.register[1])];
  }
  const rows = [...groups.values()].sort((a, b) => a.payout[1] - b.payout[1]);
  app.replaceChildren(
    h('h1', {}, 'Shops and robbery'),
    h('p', { class: 'lede' }, `Shops in OpenCity are real businesses: opening hours, stock, prices, staff, customers and a till with cash in it. The rules live in the GameSystems business kit; the game gives them a body (clerks, doors, prompts, police response). This page describes how a hold-up plays on OpenCity master as it is pinned for this site. ${data.total} business types exist; ${data.types.length} can be robbed.`),
    h('div', { class: 'panel' }, h('h3', {}, 'Work in progress'), h('p', {}, h('span', { class: 'pill warn' }, 'not on master'), ' A redesigned stick-up, where clerks comply, secretly call the police or play the hero, is being built in a separate lane and has not been merged. Nothing here describes that behaviour. This page will be rewritten when it lands.')),
    h('h2', {}, 'How a hold-up works today'),
    h('div', { html: diagram() }),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'The steps'), h('ol', {},
        h('li', {}, h('b', {}, 'Aim.'), ' Go into aim mode on foot with the clerk within 9 m, in line of sight and under your crosshair (within about 7 degrees). That alone starts the hold-up.'),
        h('li', {}, h('b', {}, 'Alarm.'), ' The silent alarm is triggered the moment you start. The clerk speaks a line ("Silent alarm is on. They are coming."). After a short delay (0.6 to 1.4 s) a store alarm report reaches the police system, plus any witnesses and officers who see it, and your wanted level rises.'),
        h('li', {}, h('b', {}, 'Fill the bag.'), ' The prompt reads "Clerk filling bag" with a percentage. Keep aiming. A longer wait pays more, between the minimum and the maximum payout for that shop.'),
        h('li', {}, h('b', {}, 'Rush or finish.'), ' Press U to take what is in the bag now, or let the bar fill. You get paid out of the till, never more than it holds.'),
        h('li', {}, h('b', {}, 'Lower your weapon too early'), ' and the clerk gives you nothing: the shop is still robbed and closes.'),
        h('li', {}, h('b', {}, 'Aftermath.'), ' The shop shuts ("shut after the robbery"), customers flee and the clerk runs or cowers. After the cooldown it reopens and the till is topped up.'))),
      h('div', { class: 'panel' }, h('h3', {}, 'What this does not do'), h('ul', {},
        h('li', {}, 'The clerk is not an actor with a choice: every clerk reacts the same way, and does not resist, plead differently, or call the police on their own initiative.'),
        h('li', {}, 'There is no way to tie up, threaten a customer or shoot the clerk to speed things up in this mechanic.'),
        h('li', {}, 'The bank has a vault heist state machine in the kit (alarm, drill the door for 18 s, loot up to a bag cap, a 15 minute cooldown) with mission hooks. It is not documented here as a playable feature because it is driven by missions, not by the hold-up described above.'))),
    ),
    h('h2', {}, 'Payouts by business type'),
    h('p', { class: 'muted' }, 'Read from the kit\'s own type table. The register holds a random amount inside its range and refills towards the middle after a robbery.'),
    h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Business types', 'Till ranges ($)', 'Bag fills in (s)', 'Payout ($)', 'Alarm delay (s)', 'Clerk', 'Shut for (s)'].map(t => h('th', {}, t)))),
      h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, r.labels.join(', ')), h('td', {}, `${r.register[0]} to ${r.register[1]}`), h('td', {}, r.durationS), h('td', {}, `${r.payout[0]} to ${r.payout[1]}`), h('td', {}, r.alarmDelayS), h('td', {}, r.clerkFlees ? 'flees' : 'stays, cowering'), h('td', {}, `about ${r.cooldownS}`)))))),
    h('p', { class: 'muted small' }, 'The shut-for time varies by roughly -10 % to +15 % each time. Bank branches pay the most and the clerk stays behind the counter; they also keep a vault.'),
    h('h2', {}, 'Where to read more'),
    h('p', {}, h('a', { class: 'btn', href: 'docs.html#/C8_SHOPS_NOTES' }, 'Shops notes (C8)'), ' ', h('a', { class: 'btn', href: 'docs.html#/B10_BUSINESS_NOTES' }, 'Business notes (B10)'), ' ', h('a', { class: 'btn', href: `${GS}/tree/main/extensions/business` }, 'business kit'), ' ', h('a', { class: 'btn', href: `${REPO}/tree/master/src/game/business` }, 'src/game/business')));
  ready({ types: data.types.length });
} catch (error) { fail(error, app); }
