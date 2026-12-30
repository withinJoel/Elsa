import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packagePath = path.join(projectRoot, 'package.json');
const lockPath = path.join(projectRoot, 'package-lock.json');
const modulesPath = path.join(projectRoot, 'Modules', 'Modules.js');

const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
const today = new Date();
const year = String(today.getUTCFullYear());
const monthDay = `${String(today.getUTCMonth() + 1).padStart(2, '0')}${String(today.getUTCDate()).padStart(2, '0')}`;
const currentVersion = /^(\d{4})\.(\d{4})\.(\d+)$/.exec(packageJson.version);
const matchingTags = spawnSync('git', ['tag', '--list', `v${year}.${monthDay}.*`], { encoding: 'utf8' });
if (matchingTags.status !== 0) {
  throw new Error(matchingTags.stderr || 'Could not read version tags from Git.');
}

const releasedPatches = matchingTags.stdout
  .split(/\r?\n/)
  .map((tag) => new RegExp(`^v${year}\\.${monthDay}\\.(\\d+)$`).exec(tag)?.[1])
  .filter(Boolean)
  .map(Number);
const latestReleasedPatch = releasedPatches.length > 0 ? Math.max(...releasedPatches) : -1;
const currentUnreleasedPatch = currentVersion?.[1] === year && currentVersion?.[2] === monthDay
  ? Number(currentVersion[3])
  : -1;
const nextPatch = Math.max(latestReleasedPatch + 1, currentUnreleasedPatch);
const nextVersion = `${year}.${monthDay}.${nextPatch}`;

packageJson.version = nextVersion;
fs.writeFileSync(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`);

const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
lock.version = nextVersion;
lock.packages[''].version = nextVersion;
fs.writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);

const modulesSource = fs.readFileSync(modulesPath, 'utf8');
const updatedModules = modulesSource.replace(
  /const currentVersion = ['"][^'"]+['"];/,
  `const currentVersion = '${nextVersion}';`,
);
if (updatedModules === modulesSource) {
  throw new Error('Could not find currentVersion in Modules/Modules.js');
}
fs.writeFileSync(modulesPath, updatedModules);

console.log(`Set Elsa version to ${nextVersion}`);
