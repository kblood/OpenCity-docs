#!/usr/bin/env node
// Move versions.lock.json (the Unity and Bevy commits the version pages describe) to the current branch heads.
// A bump only moves the pins: read what changed and update the pages before committing.
//   node tools/bump-versions.mjs            update the lock
//   node tools/bump-versions.mjs --print    only show old and new shas
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'versions.lock.json');
const lock = JSON.parse(readFileSync(file, 'utf8'));
const print = process.argv.includes('--print');
let moved = false;
for (const [name, pin] of Object.entries(lock)) {
  const sha = execFileSync('git', ['ls-remote', pin.repo, `refs/heads/${pin.branch}`], { encoding: 'utf8' }).split(/\s/)[0];
  if (!/^[0-9a-f]{40}$/.test(sha)) { console.log(`${name}: branch ${pin.branch} not found (merged or removed?), left at ${pin.sha.slice(0, 7)}`); continue; }
  if (sha === pin.sha) { console.log(`${name}: already at ${sha.slice(0, 7)}`); continue; }
  console.log(`${name}: ${pin.sha.slice(0, 7)} -> ${sha.slice(0, 7)}  ${pin.repo}/compare/${pin.sha.slice(0, 7)}...${sha.slice(0, 7)}`);
  Object.assign(pin, { sha, date: new Date().toISOString().slice(0, 10) });
  moved = true;
}
if (moved && !print) { writeFileSync(file, `${JSON.stringify(lock, null, 2)}\n`); console.log('review the pages, then commit versions.lock.json'); }
