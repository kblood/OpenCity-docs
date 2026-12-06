#!/usr/bin/env node
// Move opencity.lock.json to the current OpenCity master. Commit the change to make the bump deliberate.
//   node tools/bump-opencity.mjs            update the lock
//   node tools/bump-opencity.mjs --print    only print the sha (the updater's optional daily bump uses this)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'opencity.lock.json');
const lock = JSON.parse(readFileSync(file, 'utf8'));
const sha = execFileSync('git', ['ls-remote', lock.repo, 'refs/heads/master'], { encoding: 'utf8' }).split(/\s/)[0];
if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('could not read OpenCity master');
if (process.argv.includes('--print')) { console.log(sha); process.exit(0); }
if (sha === lock.sha) console.log(`already at ${sha.slice(0, 7)}`);
else { writeFileSync(file, `${JSON.stringify({ ...lock, sha }, null, 2)}\n`); console.log(`pin ${lock.sha.slice(0, 7)} -> ${sha.slice(0, 7)}; review, then commit opencity.lock.json`); }
