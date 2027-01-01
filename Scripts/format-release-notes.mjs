const entities = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’',
  ldquo: '“', rdquo: '”',
};

function decodeEntities(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, value) => {
    if (value[0] !== '#') return entities[value.toLowerCase()] ?? entity;
    const hex = value[1].toLowerCase() === 'x';
    const code = Number.parseInt(value.slice(hex ? 2 : 1), hex ? 16 : 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
  });
}

function notesToPlainText(note) {
  return decodeEntities(note
    .replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, (link) => {
      // Commit links can expand into very long URLs in the updater's HTML.
      if (/commit-link|\/commit\//i.test(link)) return '';
      return link.replace(/^<a\b[^>]*>|<\/a>$/gi, '');
    })
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n• ')
    .replace(/<\/(?:p|h[1-6]|div|ul|ol)>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => /\/commit\//i.test(url) ? '' : label)
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '')
    .replace(/^[ \t]*[-*+][ \t]+/gm, '• ')
    .replace(/\*\*([^*]+)\*\*|`([^`]+)`/g, (_, bold, code) => bold ?? code)
  )
    .replace(/\(\s*\)/g, '')
    .split('\n').map((line) => line.trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function formatReleaseNotes(releaseNotes) {
  const entries = Array.isArray(releaseNotes) ? releaseNotes : [releaseNotes];
  const notes = entries
    .map((entry) => typeof entry === 'string' ? entry : entry?.note)
    .filter((note) => typeof note === 'string')
    .map(notesToPlainText)
    .filter(Boolean);
  return notes.join('\n\n') || 'No commit messages were included with this release.';
}
