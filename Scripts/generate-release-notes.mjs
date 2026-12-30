import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const tag = process.env.RELEASE_TAG || process.env.GITHUB_REF_NAME;
const commit = process.env.GITHUB_SHA;
if (!tag || !commit) {
  throw new Error('GITHUB_REF_NAME and GITHUB_SHA are required to generate release notes.');
}

const previous = spawnSync(
  'git',
  ['describe', '--tags', '--match', 'v[0-9]*', '--abbrev=0', `${commit}^`],
  { encoding: 'utf8' },
);
const previousTag = previous.status === 0 ? previous.stdout.trim() : null;
const range = previousTag ? `${previousTag}..${commit}` : commit;
const log = spawnSync('git', ['log', '--format=%s (%h)', range], { encoding: 'utf8' });
if (log.status !== 0) {
  throw new Error(log.stderr || 'Could not read commit messages for this release.');
}

const commits = log.stdout.trim().split('\n').filter(Boolean);
const heading = previousTag ? `Changes since ${previousTag}` : 'Commits in this repository';
const body = commits.length > 0
  ? commits.map((message) => `- ${message}`).join('\n')
  : '- No commits were found since the previous release tag.';

fs.writeFileSync('release-notes.md', `# Elsa ${tag}\n\n${heading}:\n\n${body}\n`);
console.log(`Wrote ${commits.length} commit message(s) to release-notes.md.`);
