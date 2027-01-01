import assert from 'node:assert/strict';
import test from 'node:test';
import { formatReleaseNotes } from './format-release-notes.mjs';

test('formats GitHub HTML as readable dialog text', () => {
  const html = '<h1>Elsa v2026.1230.2</h1><p>Changes since v2026.1230.1:</p>' +
    '<ul><li>feat: add type, unique and range commands (<a class="commit-link" href="https://github.com/example/repo/commit/123">123</a>)</li>' +
    '<li>fix: A &amp; B</li></ul>';
  assert.equal(formatReleaseNotes(html), 'Elsa v2026.1230.2\nChanges since v2026.1230.1:\n\n• feat: add type, unique and range commands\n• fix: A & B');
});

test('formats Markdown and updater note arrays', () => {
  assert.equal(
    formatReleaseNotes([{ note: '# Elsa\n\n- fix: `echo` ([abc](https://github.com/example/repo/commit/abc))' }, '## Changes\n- docs: [guide](https://example.com)']),
    'Elsa\n\n• fix: echo\n\nChanges\n• docs: guide',
  );
});

test('handles missing notes', () => {
  assert.equal(formatReleaseNotes(null), 'No commit messages were included with this release.');
  assert.equal(formatReleaseNotes([{ note: '' }]), 'No commit messages were included with this release.');
});
