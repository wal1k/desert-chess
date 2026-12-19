const MOVE_MARK_COLORS = Object.freeze({
  book: '#d2b18a',
  brilliant: '#72dfd3',
  great: '#176db2',
  best: '#83ce68',
  excellent: '#83ce68',
  good: '#d0e978',
  inaccuracy: '#f3d45c',
  tricky: '#9B51E0',
  mistake: '#c4440b',
  blunder: '#df2028',
});

const SQUARE_PATTERN = /^[a-h][1-8]$/;

/**
 * Highlights only the origin and destination squares of the last move.
 * When its classification is available, both squares receive the marker's
 * exact color through a translucent CSS overlay.
 */
export function updateLastMoveSquares(boardElement, move, mark = null) {
  if (!boardElement) return;

  for (const cell of boardElement.querySelectorAll('.square.last')) {
    cell.classList.remove('last', 'classified-square');
    cell.style.removeProperty('--last-move-color');
  }

  if (!move?.from || !move?.to) return;

  const color = MOVE_MARK_COLORS[String(mark?.key || '').toLowerCase()];
  for (const square of new Set([move.from, move.to])) {
    if (!SQUARE_PATTERN.test(square)) continue;
    const cell = boardElement.querySelector(`[data-square="${square}"]`);
    if (!cell) continue;

    cell.classList.add('last');
    if (color) {
      cell.classList.add('classified-square');
      cell.style.setProperty('--last-move-color', color);
    }
  }
}

export function getMoveMarkColor(mark) {
  return MOVE_MARK_COLORS[String(mark?.key || '').toLowerCase()] || null;
}
