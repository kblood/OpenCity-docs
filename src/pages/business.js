import { chrome, $, h, getJSON, fail, ready, REPO } from '../common.js';

chrome('business');
const app = $('#app');
const GS = 'https://github.com/kblood/GameSystems';

/** The hold-up state machine as an inline SVG: states as boxes, arrows with the trigger. */
function diagram() {
  const box = (x, y, w, title, sub) => `<g><rect x="${x}" y="${y}" width="${w}" height="58" rx="9" fill="var(--panel,#1c2530)" stroke="var(--accent,#5ad0ff)"/><text x="${x + w / 2}" y="${y + 25}" text-anchor="middle" font-weight="700" fill="currentColor" font-size="15">${title}</text><text x="${x + w / 2}" y="${y + 45}" text-anchor="middle" fill="currentColor" font-size="12" opacity=".75">${sub}</text></g>`;
  const arrow = (x1, y1, x2, y2, label, ly = -8) => `<g stroke="currentColor" fill="none" stroke-width="1.6" opacity=".9"><path d="M${x1} ${y1} L${x2} ${y2}" marker-end="url(#ah)"/></g><text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 + ly}" text-anchor="middle" fill="currentColor" font-size="12">${label}</text>`;
  return `<svg viewBox="0 0 900 290" width="100%" role="img" aria-label="Hold-up states: idle, filling, robbed, then back to idle after the cooldown"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>
    ${box(10, 60, 150, 'idle', 'shop open, serving')}${box(270, 60, 190, 'filling', 'clerk fills the bag')}${box(570, 60, 220, 'robbed', 'shut, clerk gone or cowering')}
    ${arrow(160, 89, 270, 89, 'aim held: alarm')}${arrow(460, 89, 570, 89, 'done, or rush (U)')}
    <path d="M680 118 C680 250 85 250 85 118" fill="none" stroke="currentColor" stroke-width="1.6" marker-end="url(#ah)" opacity=".9"/><text x="380" y="248" text-anchor="middle" fill="currentColor" font-size="12">cooldown ends: reopens, register refilled</text>
    <path d="M365 118 C365 160 600 160 650 118" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="4 4" marker-end="url(#ah)" opacity=".7"/><text x="520" y="174" text-anchor="middle" fill="currentColor" font-size="12" opacity=".85">hero shot or robber stopped: no payout</text></svg>`;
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
    h('p', { class: 'lede' }, `Shops in OpenCity are real businesses: opening hours, stock, prices, staff, customers and a till with cash in it. The rules live in the GameSystems business kit; the game gives them a body (clerks, doors, prompts, police response). This page describes how a hold-up plays on OpenCity master as it is pinned for this site, including the stick-up redesign (R7-8b). ${data.total} business types exist; ${data.types.length} can be robbed.`),
    h('h2', {}, 'How a hold-up works'),
    h('div', { html: diagram() }),
    h('p', { class: 'muted small' }, 'At the walk-in market there is now one clerk, one bag and one police report. Before, the older kiosk hold-up ran at the same till as well.'),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'The steps'), h('ol', {},
        h('li', {}, h('b', {}, 'Aim.'), ' Go into aim mode on foot with the clerk within 9 m, in line of sight and under your crosshair (within about 7 degrees) for about a third of a second. A glance across the clerk while raising the weapon no longer starts it by accident.'),
        h('li', {}, h('b', {}, 'Police.'), ' Nothing is reported automatically. Only the clerk calls the police (see the three kinds below), and that call puts a store robbery on the wanted system and raises your level.'),
        h('li', {}, h('b', {}, 'The clerk complies.'), ' Once it has started the clerk assumes they will be shot if they stop, so the bag keeps filling even if you lower the weapon. The prompt reads "Clerk filling bag" with a percentage; U takes what is in the bag now.'),
        h('li', {}, h('b', {}, 'It ends early only if'), ' you are knocked out or killed, you are arrested, or you run more than 16 m from the clerk (the clerk stops filling and calls it in). Otherwise you get the payout, scaled by how full the bag was, never more than the till holds.'),
        h('li', {}, h('b', {}, 'Aftermath.'), ' The shop shuts ("shut after the robbery"), customers flee and the clerk runs or cowers. After the cooldown it reopens and the till is topped up.'))),
      h('div', { class: 'panel' }, h('h3', {}, 'Three kinds of clerk'), h('p', { class: 'muted small' }, 'Each clerk has a temperament that is rolled for every robbery of that shop and is the same every time for the same shop and robbery number.'),
        h('ul', {},
          h('li', {}, h('b', {}, 'Complies (about 80 %).'), ' Hands over the money. Four to nine seconds after you have gone, they call the police.'),
          h('li', {}, h('b', {}, 'Calls the police in secret (about 14 %).'), ' While the bag is filling, 1.2 to 3.4 seconds in, they raise the alarm to the police without you seeing.'),
          h('li', {}, h('b', {}, 'Plays hero (about 6 %).'), ' 1.6 to 3.2 seconds in they pull a weapon and fire one shot at you if you are within 14 m. It does 22 damage, the hold-up is cancelled with no payout, and the police are called.')),
        h('p', { class: 'muted small' }, 'Not covered: clerks do not move around, take cover or chase you, and there is no way to tie up or threaten customers. The bank has a vault heist state machine in the kit (alarm, drill the door for 18 s, loot up to a bag cap) driven by missions, not by this hold-up, so it is not described as a playable feature here.'))),
    h('h2', {}, 'Payouts by business type'),
    h('p', { class: 'muted' }, 'Read from the kit\'s own type table. The register holds a random amount inside its range and refills towards the middle after a robbery.'),
    h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Business types', 'Till ranges ($)', 'Bag fills in (s)', 'Payout ($)', 'Alarm delay (s)', 'Clerk', 'Shut for (s)'].map(t => h('th', {}, t)))),
      h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, r.labels.join(', ')), h('td', {}, `${r.register[0]} to ${r.register[1]}`), h('td', {}, r.durationS), h('td', {}, `${r.payout[0]} to ${r.payout[1]}`), h('td', {}, r.alarmDelayS), h('td', {}, r.clerkFlees ? 'flees' : 'stays, cowering'), h('td', {}, `about ${r.cooldownS}`)))))),
    h('p', { class: 'muted small' }, 'The shut-for time varies by roughly -10 % to +15 % each time. Bank branches pay the most and the clerk stays behind the counter; they also keep a vault.'),
    h('h2', {}, 'Where to read more'),
    h('p', {}, h('a', { class: 'btn', href: 'docs.html#/C8_SHOPS_NOTES' }, 'Shops notes (C8)'), ' ', h('a', { class: 'btn', href: 'docs.html#/B10_BUSINESS_NOTES' }, 'Business notes (B10)'), ' ', h('a', { class: 'btn', href: `${GS}/tree/main/extensions/business` }, 'business kit'), ' ', h('a', { class: 'btn', href: `${REPO}/tree/master/src/game/business` }, 'src/game/business')));
  ready({ types: data.types.length });
} catch (error) { fail(error, app); }
