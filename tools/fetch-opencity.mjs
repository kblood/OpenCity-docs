#!/usr/bin/env node
// Fetch the pinned OpenCity commit (opencity.lock.json) into ./opencity and restore its vendored kits and assets, the
// same way a fresh OpenCity clone does (tools/fetch-vendor.mjs: GameSystems, CharacterCreator and creature-kit at the
// commits OpenCity's own vendor.lock.json names). No sibling checkouts are needed.
//
//   node tools/fetch-opencity.mjs            fetch the lock's commit
//   OPENCITY_SHA=<sha> node tools/fetch-opencity.mjs   use another commit (the optional daily bump does this)
//   OPENCITY_DIR=<dir>                       skip fetching: use that synced checkout as it is
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const lock = JSON.parse(readFileSync(join(here, 'opencity.lock.json'), 'utf8'));
const sha = process.env.OPENCITY_SHA || lock.sha;
const log = message => console.log(`fetch-opencity: ${message}`);
const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

if (process.env.OPENCITY_DIR) {
  log(`using ${process.env.OPENCITY_DIR} as it is (OPENCITY_DIR); the footer will still name the pin ${sha.slice(0, 7)}`);
  process.exit(0);
}
if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error(`opencity.lock.json has no full commit sha (got "${sha}")`);
const dir = join(here, 'opencity'), stamp = join(dir, '.fetched');
mkdirSync(dir, { recursive: true });
if (existsSync(stamp) && readFileSync(stamp, 'utf8').trim() === sha) { log(`already at ${sha.slice(0, 7)}`); process.exit(0); }
if (!existsSync(join(dir, '.git'))) { git(dir, 'init', '--quiet'); git(dir, 'remote', 'add', 'origin', lock.repo); }
git(dir, 'config', 'core.autocrlf', 'false');
log(`fetching ${lock.repo} at ${sha.slice(0, 7)}`);
git(dir, 'fetch', '--quiet', '--depth', '1', 'origin', sha);
git(dir, 'checkout', '--quiet', '--force', '--detach', sha);
// the game's own restore step: GameSystems, CharacterCreator (MIT commit) and creature-kit, hash-verified
log('restoring the vendored kits and assets (tools/fetch-vendor.mjs)');
const result = spawnSync(process.execPath, ['tools/fetch-vendor.mjs'], { cwd: dir, stdio: 'inherit' });
if (result.status !== 0) throw new Error('fetch-vendor failed');
writeFileSync(stamp, `${sha}\n`);
log(`done: OpenCity ${sha.slice(0, 7)}`);
