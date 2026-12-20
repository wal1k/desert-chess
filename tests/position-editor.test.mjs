import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../chess.js';
import { PositionEditor, stateFromFen, serializeFen, countKings, validateEditorFen, isValidEnPassantSquare } from '../position-editor.js';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

test('initial position is preserved when loaded into editor state and serialized', () => {
  const state = stateFromFen(Chess, START_FEN);
  assert.equal(serializeFen(state), START_FEN);
  assert.equal(countKings(state, 'w'), 1);
  assert.equal(countKings(state, 'b'), 1);
});

test('custom position preserves turn, pieces, and valid castling rights', () => {
  const state = {
    board: new Map([
      ['e1', { type: 'k', color: 'w' }],
      ['a1', { type: 'r', color: 'w' }],
      ['h1', { type: 'r', color: 'w' }],
      ['e8', { type: 'k', color: 'b' }],
      ['a8', { type: 'r', color: 'b' }],
      ['h8', { type: 'r', color: 'b' }],
      ['e4', { type: 'q', color: 'w' }],
      ['e5', { type: 'n', color: 'b' }],
    ]),
    turn: 'b',
    castling: { w: { k: true, q: true }, b: { k: true, q: true } },
  };
  const fen = serializeFen(state);
  assert.equal(fen, 'r3k2r/8/8/4n3/4Q3/8/8/R3K2R b KQkq - 0 1');
  const chess = new Chess(fen);
  assert.equal(chess.turn(), 'b');
  assert.equal(chess.get('e4').type, 'q');
});

test('castling rights are emitted only when king and matching rook occupy home squares', () => {
  const state = {
    board: new Map([
      ['e1', { type: 'k', color: 'w' }],
      ['h1', { type: 'r', color: 'w' }],
      ['e8', { type: 'k', color: 'b' }],
      ['a8', { type: 'r', color: 'b' }],
    ]),
    turn: 'w',
    castling: { w: { k: true, q: true }, b: { k: true, q: true } },
  };
  assert.equal(serializeFen(state), 'r3k3/8/8/8/8/8/8/4K2R w Kq - 0 1');
});

test('position completeness check requires exactly one king of each color', () => {
  const state = {
    board: new Map([
      ['e1', { type: 'k', color: 'w' }],
      ['e8', { type: 'k', color: 'b' }],
      ['a1', { type: 'k', color: 'w' }],
    ]),
    turn: 'w',
    castling: { w: { k: false, q: false }, b: { k: false, q: false } },
  };
  assert.equal(countKings(state, 'w'), 2);
  assert.equal(countKings(state, 'b'), 1);
});

test('editor FEN can be loaded by chess.js strict validation', () => {
  const fen = '4k3/8/8/8/8/8/P7/4K3 w - - 0 1';
  const chess = new Chess(fen);
  assert.equal(chess.get('a2').type, 'p');
  assert.equal(chess.get('a2').color, 'w');
  assert.ok(Array.isArray(chess.moves()));
});


function createTestEditor() {
  const elements = new Map();
  const overlayEl = {
    contains: () => true,
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, { textContent: '', checked: false, disabled: false, value: '', focus() {} });
      return elements.get(selector);
    },
  };
  const editor = new PositionEditor(Chess, {
    fen: START_FEN,
    boardEl: {},
    overlayEl,
    onApply: () => true,
    onClose: () => {},
  });
  // These unit tests exercise the independent position state and history.
  editor.renderBoard = () => {};
  editor.renderControls = () => {};
  editor.renderPaletteSelection = () => {};
  return editor;
}

test('moving a board piece onto an occupied square replaces the target piece', () => {
  const editor = createTestEditor();
  editor.movePiece('e2', 'd7');
  assert.equal(editor.state.board.has('e2'), false);
  assert.deepEqual(editor.state.board.get('d7'), { type: 'p', color: 'w' });
  editor.undo();
  assert.deepEqual(editor.state.board.get('e2'), { type: 'p', color: 'w' });
  assert.deepEqual(editor.state.board.get('d7'), { type: 'p', color: 'b' });
  editor.redo();
  assert.deepEqual(editor.state.board.get('d7'), { type: 'p', color: 'w' });
});

test('removing a piece and placing a palette piece can both be undone and redone', () => {
  const editor = createTestEditor();
  editor.removePiece('a2');
  assert.equal(editor.state.board.has('a2'), false);
  editor.placePiece({ type: 'q', color: 'b' }, 'a2');
  assert.deepEqual(editor.state.board.get('a2'), { type: 'q', color: 'b' });
  editor.undo();
  assert.equal(editor.state.board.has('a2'), false);
  editor.undo();
  assert.deepEqual(editor.state.board.get('a2'), { type: 'p', color: 'w' });
  editor.redo();
  editor.redo();
  assert.deepEqual(editor.state.board.get('a2'), { type: 'q', color: 'b' });
});

test('turn, clear, and reset operations are tracked in history', () => {
  const editor = createTestEditor();
  editor.toggleTurn();
  assert.equal(editor.state.turn, 'b');
  editor.clearPosition();
  assert.equal(editor.state.board.size, 0);
  editor.undo();
  assert.equal(editor.state.board.size, 32);
  assert.equal(editor.state.turn, 'b');
  editor.resetPosition();
  assert.equal(editor.state.turn, 'w');
  assert.equal(editor.state.board.size, 32);
  editor.undo();
  assert.equal(editor.state.turn, 'b');
});


test('castling checkbox changes are tracked even before home rooks are placed', () => {
  const editor = createTestEditor();
  editor.state.board.clear();
  editor.handleCastlingChange({
    target: editor.elements.whiteCastling,
  });
  assert.equal(editor.state.castling.w.k, false);
  // A checked control enables both rights; a later move placing the king and
  // rook on home squares will make the matching FEN right available.
  editor.elements.whiteCastling.checked = true;
  editor.handleCastlingChange({ target: editor.elements.whiteCastling });
  assert.equal(editor.state.castling.w.k, true);
  assert.equal(editor.state.castling.w.q, true);
  editor.undo();
  assert.equal(editor.state.castling.w.k, false);
  editor.redo();
  assert.equal(editor.state.castling.w.k, true);
});

test('applying a board without exactly one king per side is rejected', () => {
  const editor = createTestEditor();
  editor.clearPosition();
  let called = false;
  editor.onApply = () => { called = true; return true; };
  assert.equal(editor.apply(), false);
  assert.equal(called, false);
  assert.match(editor.elements.error.textContent, /ровно по одному/);
  editor.placePiece({ type: 'k', color: 'w' }, 'e1');
  editor.placePiece({ type: 'k', color: 'b' }, 'e8');
  assert.equal(editor.apply(), true);
  assert.equal(called, true);
});


test('pointer drag from the palette replaces the piece on the target square', () => {
  const editor = createTestEditor();
  editor.opened = true;
  const square = { dataset: { square: 'd7' }, parentElement: editor.boardEl };
  const dropTarget = { closest: selector => selector === '.square[data-square]' ? square : null };
  const originalDocument = globalThis.document;
  globalThis.document = {
    createElement: () => ({ style: {}, remove() {} }),
    body: { append() {} },
    elementFromPoint: () => dropTarget,
  };
  try {
    editor.handlePointerDown({
      button: 0, pointerId: 7, clientX: 10, clientY: 10,
      preventDefault() {},
      target: { closest: selector => selector === '.editor-palette-piece' ? { dataset: { piece: 'wn' } } : null },
    });
    editor.handlePointerMove({ pointerId: 7, clientX: 50, clientY: 50, preventDefault() {} });
    editor.handlePointerUp({ pointerId: 7, clientX: 100, clientY: 100 });
    assert.deepEqual(editor.state.board.get('d7'), { type: 'n', color: 'w' });
    assert.equal(editor.selectedPalette, null);
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('pointer drag of a board piece released outside the board removes it', () => {
  const editor = createTestEditor();
  editor.opened = true;
  const emptyTarget = { closest: () => null };
  const originalDocument = globalThis.document;
  globalThis.document = {
    createElement: () => ({ style: {}, remove() {} }),
    body: { append() {} },
    elementFromPoint: () => emptyTarget,
  };
  try {
    const sourceSquare = { dataset: { square: 'e2' }, parentElement: editor.boardEl };
    editor.handlePointerDown({
      button: 0, pointerId: 8, clientX: 10, clientY: 10,
      preventDefault() {},
      target: { closest: selector => selector === '.square[data-square]' ? sourceSquare : null },
    });
    editor.handlePointerMove({ pointerId: 8, clientX: 40, clientY: 40, preventDefault() {} });
    editor.handlePointerUp({ pointerId: 8, clientX: 400, clientY: 400 });
    assert.equal(editor.state.board.has('e2'), false);
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});


test('palette tap followed by board tap places a piece without drag', () => {
  const editor = createTestEditor();
  editor.opened = true;
  const targetSquare = { dataset: { square: 'c4' }, parentElement: editor.boardEl };
  const pageTarget = { closest: selector => selector === '.square[data-square]' ? targetSquare : null };
  const originalDocument = globalThis.document;
  globalThis.document = {
    createElement: () => ({ style: {}, remove() {} }),
    body: { append() {} },
    elementFromPoint: () => pageTarget,
  };
  try {
    editor.handlePointerDown({
      button: 0, pointerId: 9, clientX: 10, clientY: 10,
      preventDefault() {},
      target: { closest: selector => selector === '.editor-palette-piece' ? { dataset: { piece: 'bq' } } : null },
    });
    editor.handlePointerUp({ pointerId: 9, clientX: 10, clientY: 10 });
    assert.deepEqual(editor.selectedPalette, { type: 'q', color: 'b' });

    editor.handlePointerDown({
      button: 0, pointerId: 10, clientX: 20, clientY: 20,
      preventDefault() {},
      target: { closest: selector => selector === '.square[data-square]' ? targetSquare : null },
    });
    editor.handlePointerUp({ pointerId: 10, clientX: 20, clientY: 20 });
    assert.deepEqual(editor.state.board.get('c4'), { type: 'q', color: 'b' });
    assert.equal(editor.selectedPalette, null);
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});


test('loading FEN replaces the editor position and participates in undo and redo', () => {
  const editor = createTestEditor();
  const importedFen = 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 17 42';

  assert.equal(editor.loadFen(importedFen), true);
  assert.equal(serializeFen(editor.state), importedFen);
  assert.equal(editor.state.turn, 'b');
  assert.equal(editor.state.halfmoveClock, 17);
  assert.equal(editor.state.fullmoveNumber, 42);
  assert.deepEqual(editor.state.board.get('e8'), { type: 'k', color: 'b' });

  editor.undo();
  assert.equal(serializeFen(editor.state), START_FEN);
  editor.redo();
  assert.equal(serializeFen(editor.state), importedFen);
});

test('invalid FEN does not change the editor position or history', () => {
  const editor = createTestEditor();
  const before = serializeFen(editor.state);
  const historyLength = editor.history.length;

  assert.equal(editor.loadFen('this is not a FEN'), false);
  assert.equal(serializeFen(editor.state), before);
  assert.equal(editor.history.length, historyLength);
  assert.match(editor.elements.error.textContent, /Не удалось загрузить FEN/);
});

test('editing a loaded FEN clears stale en-passant metadata', () => {
  const editor = createTestEditor();
  const importedFen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
  assert.equal(editor.loadFen(importedFen), true);
  assert.equal(editor.state.enPassant, 'e3');

  editor.placePiece({ type: 'n', color: 'w' }, 'c3');
  assert.equal(editor.state.enPassant, '-');
  assert.equal(editor.state.halfmoveClock, 0);
  editor.undo();
  assert.equal(editor.state.enPassant, 'e3');
});


test('custom king-only setup drops stale castling flags and stays valid for chess.js', () => {
  const state = {
    board: new Map([
      ['e1', { type: 'k', color: 'w' }],
      ['e8', { type: 'k', color: 'b' }],
    ]),
    turn: 'w',
    castling: { w: { k: true, q: true }, b: { k: true, q: true } },
    enPassant: '-',
    halfmoveClock: 0,
    fullmoveNumber: 1,
  };
  const fen = serializeFen(state);
  assert.equal(fen, '4k3/8/8/8/8/8/8/4K3 w - - 0 1');
  assert.equal(validateEditorFen(Chess, fen), fen);
  assert.equal(new Chess(fen).turn(), 'w');
});

test('en-passant is kept only for the correct side to move and the matching double-pushed pawn', () => {
  const validBlackToMove = {
    board: new Map([
      ['e1', { type: 'k', color: 'w' }],
      ['e8', { type: 'k', color: 'b' }],
      ['e4', { type: 'p', color: 'w' }],
    ]),
    turn: 'b', castling: { w: { k: false, q: false }, b: { k: false, q: false } },
    enPassant: 'e3', halfmoveClock: 0, fullmoveNumber: 1,
  };
  assert.equal(isValidEnPassantSquare(validBlackToMove), true);
  assert.equal(serializeFen(validBlackToMove), '4k3/8/8/8/4P3/8/8/4K3 b - e3 0 1');

  const invalidForTurn = { ...validBlackToMove, turn: 'w' };
  assert.equal(isValidEnPassantSquare(invalidForTurn), false);
  assert.match(serializeFen(invalidForTurn), / w - - 0 1$/);

  const missingPushedPawn = { ...validBlackToMove, board: new Map(validBlackToMove.board) };
  missingPushedPawn.board.delete('e4');
  assert.equal(serializeFen(missingPushedPawn), '4k3/8/8/8/8/8/8/4K3 b - - 0 1');

  const validWhiteToMove = {
    board: new Map([
      ['e1', { type: 'k', color: 'w' }],
      ['e8', { type: 'k', color: 'b' }],
      ['e5', { type: 'p', color: 'b' }],
    ]),
    turn: 'w', castling: { w: { k: false, q: false }, b: { k: false, q: false } },
    enPassant: 'e6', halfmoveClock: 0, fullmoveNumber: 1,
  };
  assert.equal(isValidEnPassantSquare(validWhiteToMove), true);
  assert.equal(serializeFen(validWhiteToMove), '4k3/8/8/4p3/8/8/8/4K3 w - e6 0 1');
});

test('strict final FEN validation rejects stale en-passant and castling claims', () => {
  assert.throws(
    () => validateEditorFen(Chess, '4k3/8/8/8/8/8/8/4K3 b - e3 0 1'),
    /en passant/i,
  );
  assert.throws(
    () => validateEditorFen(Chess, '4k3/8/8/8/8/8/8/4K3 w K - 0 1'),
    /рокировки K/i,
  );
  assert.throws(
    () => validateEditorFen(Chess, 'P3k3/8/8/8/8/8/8/4K3 w - - 0 1'),
    /pawns are on the edge rows/i,
  );
});

test('FEN editor apply logs and passes only strictly validated FEN to onApply', () => {
  const editor = createTestEditor();
  let receivedFen = null;
  editor.onApply = fen => { receivedFen = fen; return true; };
  const originalInfo = console.info;
  const logs = [];
  console.info = (...args) => logs.push(args);
  try {
    assert.equal(editor.apply(), true);
  } finally {
    console.info = originalInfo;
  }
  assert.equal(receivedFen, START_FEN);
  assert.ok(logs.some(args => String(args[0]).includes('Сформирован FEN')));
});
