import { t } from './languagechange.js';

// Lightweight PGN main-line parser used by the local chess.js build.
// Supports tag pairs, comments, NAGs, move numbers, results and nested variations.
export function parse(pgn) {
  if (typeof pgn !== 'string' || !pgn.trim()) {
    throw new Error(t('import.error.required'));
  }

  const headers = {};
  const lines = pgn.replace(/^\uFEFF/, '').split(/\r?\n/);
  let bodyStart = 0;
  const headerPattern = /^\s*\[([A-Za-z][A-Za-z0-9_]*)\s+"((?:\\.|[^"\\])*)"\s*\]\s*$/;

  for (; bodyStart < lines.length; bodyStart++) {
    const line = lines[bodyStart];
    const trimmed = line.trim();
    if (!trimmed) continue;
    const match = line.match(headerPattern);
    if (!match) break;
    headers[match[1]] = match[2].replace(/\\([\\"])/g, '$1');
  }

  const body = lines.slice(bodyStart).join('\n');
  const root = { variations: [] };
  let current = root;
  let variationDepth = 0;
  let result = '';

  const addMove = (rawToken) => {
    let token = rawToken;
    // Move numbers may be attached to SAN (for example: 12...Nf6).
    while (/^\d+\.(?:\.\.)?/.test(token)) {
      token = token.replace(/^\d+\.(?:\.\.)?/, '');
    }
    token = token.replace(/\$\d+$/, '').replace(/[!?]+$/, '');
    if (!token || /^(?:e\.?p\.?|\.\.\.)$/i.test(token)) return;
    if (/^(?:1-0|0-1|1\/2-1\/2|\*)$/.test(token)) {
      result = token;
      return;
    }
    if (/^[!?]+$/.test(token) || /^\d+\.+$/.test(token)) return;

    const node = { move: token, variations: [] };
    current.variations.push(node);
    current = node;
  };

  let index = 0;
  while (index < body.length) {
    const char = body[index];
    if (/\s/.test(char)) { index++; continue; }
    if (char === ';') {
      while (index < body.length && body[index] !== '\n') index++;
      continue;
    }
    if (char === '{') {
      index++;
      let comment = '';
      while (index < body.length && body[index] !== '}') comment += body[index++];
      if (index < body.length) index++;
      if (variationDepth === 0 && current !== root) current.comment = comment.trim();
      else if (variationDepth === 0 && current === root && comment.trim()) root.comment = comment.trim();
      continue;
    }
    if (char === '(') { variationDepth++; index++; continue; }
    if (char === ')') { if (variationDepth > 0) variationDepth--; index++; continue; }
    if (char === '%' && (index === 0 || body[index - 1] === '\n')) {
      while (index < body.length && body[index] !== '\n') index++;
      continue;
    }
    if (variationDepth > 0) { index++; continue; }

    const start = index;
    while (index < body.length && !/\s|[{}();]/.test(body[index])) index++;
    if (start === index) { index++; continue; }
    let token = body.slice(start, index);

    // Separate move number prefixes from a SAN token when there is no whitespace.
    const prefix = token.match(/^(\d+\.(?:\.\.)?)(?!\.)(.+)$/);
    if (prefix) token = prefix[2];
    if (token.startsWith('$')) continue;
    addMove(token);
  }

  return { headers, root: root.variations[0] || (root.comment ? root : null), result };
}
