import fs from 'node:fs';

const tag = process.env.RELEASE_TAG || process.env.GITHUB_REF_NAME;
if (!tag?.startsWith('v')) {
  throw new Error('Release tags must start with v, for example v2026.1230.0.');
}

const version = tag.slice(1);
const match = /^(\d{4})\.(\d{4})\.(\d+)$/.exec(version);
if (!match) {
  throw new Error(`Release tag ${tag} must use vYYYY.MMDD.N format.`);
}

const [, yearText, monthDay] = match;
const month = Number(monthDay.slice(0, 2));
const day = Number(monthDay.slice(2, 4));
const date = new Date(Date.UTC(Number(yearText), month - 1, day));
if (date.getUTCFullYear() !== Number(yearText)
  || date.getUTCMonth() !== month - 1
  || date.getUTCDate() !== day) {
  throw new Error(`Release tag ${tag} contains an invalid calendar date.`);
}

const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'));
const modules = fs.readFileSync('Modules/Modules.js', 'utf8');
const rendererVersion = /const currentVersion = ['"]([^'"]+)['"]/.exec(modules)?.[1];
const versions = {
  tag: version,
  packageJson: packageJson.version,
  packageLock: lock.version,
  lockRoot: lock.packages?.['']?.version,
  renderer: rendererVersion,
};

for (const [source, sourceVersion] of Object.entries(versions)) {
  if (sourceVersion !== version) {
    throw new Error(`${source} version is ${sourceVersion ?? 'missing'}; tag is ${version}.`);
  }
}

console.log(`Release versions are aligned at ${version}.`);
