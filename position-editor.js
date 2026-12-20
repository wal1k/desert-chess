import { t, getPieceName } from './languagechange.js';

const FILES = 'abcdefgh';

function localizedError(key, params = {}) {
  const error = new Error(t(key, params));
  error.translationKey = key;
  error.translationParams = params;
  return error;
}
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const PIECES = ['p', 'n', 'b', 'r', 'q', 'k'];

function stateSignature(state) {
  return JSON.stringify({
    board: [...state.board.entries()],
    turn: state.turn,
    castling: state.castling,
    enPassant: state.enPassant ?? '-',
    halfmoveClock: state.halfmoveClock ?? 0,
    fullmoveNumber: state.fullmoveNumber ?? 1,
  });
}

function copyState(state) {
  return {
    board: new Map([...state.board].map(([square, piece]) => [square, { ...piece }])),
    turn: state.turn,
    castling: {
      w: { ...state.castling.w },
      b: { ...state.castling.b },
    },
    enPassant: state.enPassant ?? '-',
    halfmoveClock: state.halfmoveClock ?? 0,
    fullmoveNumber: state.fullmoveNumber ?? 1,
  };
}

export function isValidEnPassantSquare(state, square = state.enPassant) {
  if (!square || square === '-') return true;
  if (!/^[a-h][36]$/.test(square)) return false;

  // White can capture only on rank 6 after a black e.p. push; black only on
  // rank 3 after a white e.p. push. Also verify the pushed pawn is present,
  // its source square is empty, and the target square itself is empty.
  const expectedTargetRank = state.turn === 'w' ? '6' : '3';
  if (square[1] !== expectedTargetRank) return false;

  const file = square[0];
  const pawnSquare = `${file}${state.turn === 'w' ? '5' : '4'}`;
  const originSquare = `${file}${state.turn === 'w' ? '7' : '2'}`;
  const expectedPawnColor = state.turn === 'w' ? 'b' : 'w';
  const pushedPawn = state.board.get(pawnSquare);

  return !state.board.has(square)
    && !state.board.has(originSquare)
    && pushedPawn?.type === 'p'
    && pushedPawn.color === expectedPawnColor;
}

export function stateFromFen(Chess, fen) {
  const chess = new Chess(fen);
  const board = new Map();
  chess.board().forEach((row, rowIndex) => {
    row.forEach((piece, file) => {
      if (piece) board.set(`${FILES[file]}${8 - rowIndex}`, { type: piece.type, color: piece.color });
    });
  });
  const whiteRights = chess.getCastlingRights('w');
  const blackRights = chess.getCastlingRights('b');
  const [, , , requestedEnPassant = '-', halfmoveClock = '0', fullmoveNumber = '1'] = chess.fen({ forceEnpassantSquare: true }).split(' ');
  const state = {
    board,
    turn: chess.turn(),
    castling: {
      w: { k: Boolean(whiteRights.k), q: Boolean(whiteRights.q) },
      b: { k: Boolean(blackRights.k), q: Boolean(blackRights.q) },
    },
    enPassant: requestedEnPassant,
    halfmoveClock: Number(halfmoveClock),
    fullmoveNumber: Number(fullmoveNumber),
  };
  if (!isValidEnPassantSquare(state)) state.enPassant = '-';
  return state;
}

export function validateEditorFen(Chess, fen) {
  const source = String(fen || '').trim();
  if (!source) throw localizedError('editor.error.fenEmpty');

  // The default chess.js constructor performs strict six-field FEN validation.
  const chess = new Chess(source);
  const state = stateFromFen(Chess, source);
  const sourceFields = source.split(/\s+/);
  if (sourceFields.length !== 6) throw localizedError('editor.error.fenFields');
  if (sourceFields[3] !== state.enPassant) {
    throw localizedError('editor.error.enPassant');
  }

  const has = (square, color, type) => {
    const piece = state.board.get(square);
    return piece?.color === color && piece?.type === type;
  };
  const validCastling = [
    ['K', has('e1', 'w', 'k') && has('h1', 'w', 'r')],
    ['Q', has('e1', 'w', 'k') && has('a1', 'w', 'r')],
    ['k', has('e8', 'b', 'k') && has('h8', 'b', 'r')],
    ['q', has('e8', 'b', 'k') && has('a8', 'b', 'r')],
  ];
  for (const [right, valid] of validCastling) {
    if (sourceFields[2].includes(right) && !valid) {
      throw localizedError('editor.error.castling', { right });
    }
  }

  return chess.fen({ forceEnpassantSquare: true });
}

export function serializeFen(state) {
  const ranks = [];
  for (let rank = 8; rank >= 1; rank -= 1) {
    let empty = 0;
    let row = '';
    for (const file of FILES) {
      const piece = state.board.get(`${file}${rank}`);
      if (!piece) {
        empty += 1;
        continue;
      }
      if (empty) row += String(empty);
      empty = 0;
      row += piece.color === 'w' ? piece.type.toUpperCase() : piece.type.toLowerCase();
    }
    if (empty) row += String(empty);
    ranks.push(row);
  }

  const rights = [];
  const has = (square, color, type) => {
    const piece = state.board.get(square);
    return piece?.color === color && piece?.type === type;
  };
  if (state.castling.w.k && has('e1', 'w', 'k') && has('h1', 'w', 'r')) rights.push('K');
  if (state.castling.w.q && has('e1', 'w', 'k') && has('a1', 'w', 'r')) rights.push('Q');
  if (state.castling.b.k && has('e8', 'b', 'k') && has('h8', 'b', 'r')) rights.push('k');
  if (state.castling.b.q && has('e8', 'b', 'k') && has('a8', 'b', 'r')) rights.push('q');

  const enPassant = isValidEnPassantSquare(state) ? (state.enPassant ?? '-') : '-';
  const halfmoveClock = Number.isInteger(state.halfmoveClock) && state.halfmoveClock >= 0
    ? state.halfmoveClock
    : 0;
  const fullmoveNumber = Number.isInteger(state.fullmoveNumber) && state.fullmoveNumber > 0
    ? state.fullmoveNumber
    : 1;
  return `${ranks.join('/')} ${state.turn} ${rights.join('') || '-'} ${enPassant} ${halfmoveClock} ${fullmoveNumber}`;
}

export function countKings(state, color) {
  let count = 0;
  for (const piece of state.board.values()) {
    if (piece.color === color && piece.type === 'k') count += 1;
  }
  return count;
}

export class PositionEditor {
  constructor(Chess, {
    fen,
    boardEl,
    overlayEl,
    getFlipped = () => false,
    onApply = () => false,
    onClose = () => {},
  }) {
    this.Chess = Chess;
    this.boardEl = boardEl;
    this.overlayEl = overlayEl;
    this.getFlipped = getFlipped;
    this.onApply = onApply;
    this.onClose = onClose;
    this.state = stateFromFen(Chess, fen);
    this.history = [copyState(this.state)];
    this.historyIndex = 0;
    this.selectedPalette = null;
    this.drag = null;
    this.dragGhost = null;
    this.opened = false;

    this.elements = {
      close: overlayEl.querySelector('#positionEditorCloseBtn'),
      cancel: overlayEl.querySelector('#positionEditorCancelBtn'),
      apply: overlayEl.querySelector('#positionEditorApplyBtn'),
      turn: overlayEl.querySelector('#positionEditorTurnBtn'),
      reset: overlayEl.querySelector('#positionEditorResetBtn'),
      clear: overlayEl.querySelector('#positionEditorClearBtn'),
      undo: overlayEl.querySelector('#positionEditorUndoBtn'),
      redo: overlayEl.querySelector('#positionEditorRedoBtn'),
      whiteCastling: overlayEl.querySelector('#positionEditorWhiteCastling'),
      blackCastling: overlayEl.querySelector('#positionEditorBlackCastling'),
      error: overlayEl.querySelector('#positionEditorError'),
      fenInput: overlayEl.querySelector('#positionEditorFenInput'),
    };

    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handlePointerCancel = this.handlePointerCancel.bind(this);
    this.handleClick = this.handleClick.bind(this);
    this.handleCastlingChange = this.handleCastlingChange.bind(this);
  }

  open() {
    if (this.opened) return;
    this.opened = true;
    this.overlayEl.hidden = false;
    this.boardEl.classList.add('editor-mode');
    this.boardEl.closest('.board-wrap')?.classList.add('editor-board-active');
    this.boardEl.addEventListener('pointerdown', this.handlePointerDown);
    this.overlayEl.addEventListener('pointerdown', this.handlePointerDown);
    this.overlayEl.addEventListener('click', this.handleClick);
    this.elements.whiteCastling.addEventListener('change', this.handleCastlingChange);
    this.elements.blackCastling.addEventListener('change', this.handleCastlingChange);
    window.addEventListener('pointermove', this.handlePointerMove, { passive: false });
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerCancel);
    this.renderBoard();
    this.renderControls();
  }

  isOpen() {
    return this.opened;
  }

  handleClick(event) {
    const button = event.target.closest('[data-editor-action]');
    if (!button || !this.overlayEl.contains(button)) return;
    switch (button.dataset.editorAction) {
      case 'cancel': this.cancel(); break;
      case 'apply': this.apply(); break;
      case 'turn': this.toggleTurn(); break;
      case 'reset': this.resetPosition(); break;
      case 'clear': this.clearPosition(); break;
      case 'undo': this.undo(); break;
      case 'redo': this.redo(); break;
      case 'load-fen': this.loadFen(this.elements.fenInput.value); break;
    }
  }

  handleCastlingChange(event) {
    const color = event.target === this.elements.whiteCastling ? 'w' : 'b';
    const enabled = event.target.checked;
    this.commit(() => {
      this.state.castling[color] = { k: enabled, q: enabled };
    });
  }

  handlePointerDown(event) {
    if (!this.opened || event.button !== 0) return;

    const paletteButton = event.target.closest('.editor-palette-piece');
    if (paletteButton && this.overlayEl.contains(paletteButton)) {
      event.preventDefault();
      const code = paletteButton.dataset.piece;
      const color = code[0];
      const type = code[1];
      this.beginDrag({ kind: 'palette', piece: { color, type } }, event);
      return;
    }

    const squareElement = event.target.closest('.square[data-square]');
    if (!squareElement || squareElement.parentElement !== this.boardEl) return;
    const square = squareElement.dataset.square;
    const currentPiece = this.state.board.get(square);

    event.preventDefault();
    // A selected palette piece can also be placed with a tap, which is useful
    // on touch screens where a drag across a long page may be inconvenient.
    if (this.selectedPalette) {
      this.beginDrag({ kind: 'palette-tap', piece: this.selectedPalette, initialSquare: square }, event);
      return;
    }
    if (currentPiece) {
      this.beginDrag({ kind: 'board', from: square, piece: { ...currentPiece } }, event);
    }
  }

  beginDrag(source, event) {
    this.drag = {
      ...source,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    this.createDragGhost(source.piece, event.clientX, event.clientY);
  }

  handlePointerMove(event) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    const distance = Math.hypot(event.clientX - this.drag.startX, event.clientY - this.drag.startY);
    if (distance > 6) this.drag.moved = true;
    if (this.drag.moved) {
      event.preventDefault();
      this.moveDragGhost(event.clientX, event.clientY);
    }
  }

  handlePointerUp(event) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    const drag = this.drag;
    this.drag = null;
    this.removeDragGhost();

    const target = document.elementFromPoint(event.clientX, event.clientY);
    const squareElement = target?.closest?.('.square[data-square]');
    const targetSquare = squareElement?.parentElement === this.boardEl
      ? squareElement.dataset.square
      : null;

    if (drag.kind === 'palette-tap') {
      if (drag.moved) {
        if (targetSquare) this.placePiece(drag.piece, targetSquare);
      } else {
        this.placePiece(drag.piece, drag.initialSquare);
      }
      this.selectedPalette = null;
      this.renderPaletteSelection();
      return;
    }

    if (drag.kind === 'palette') {
      if (drag.moved) {
        if (targetSquare) {
          this.placePiece(drag.piece, targetSquare);
          this.selectedPalette = null;
        } else {
          this.selectedPalette = null;
        }
      } else {
        const alreadySelected = this.selectedPalette
          && this.selectedPalette.color === drag.piece.color
          && this.selectedPalette.type === drag.piece.type;
        this.selectedPalette = alreadySelected ? null : { ...drag.piece };
      }
      this.renderPaletteSelection();
      return;
    }

    if (drag.kind === 'board' && drag.moved) {
      if (targetSquare) this.movePiece(drag.from, targetSquare);
      else this.removePiece(drag.from);
    }
  }

  handlePointerCancel(event) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    this.drag = null;
    this.removeDragGhost();
  }

  createDragGhost(piece, x, y) {
    this.removeDragGhost();
    const ghost = document.createElement('img');
    ghost.className = 'editor-drag-ghost';
    ghost.alt = '';
    ghost.draggable = false;
    ghost.src = `./assets/pieces/desert/${piece.color}${piece.type}.svg`;
    document.body.append(ghost);
    this.dragGhost = ghost;
    this.moveDragGhost(x, y);
  }

  moveDragGhost(x, y) {
    if (!this.dragGhost) return;
    this.dragGhost.style.left = `${x}px`;
    this.dragGhost.style.top = `${y}px`;
  }

  removeDragGhost() {
    this.dragGhost?.remove();
    this.dragGhost = null;
  }

  placePiece(piece, square) {
    if (!square) return;
    this.commit(() => {
      this.state.board.set(square, { ...piece });
      this.resetMoveMetadata();
    });
  }

  movePiece(from, to) {
    if (!from || !to || from === to) return;
    const piece = this.state.board.get(from);
    if (!piece) return;
    this.commit(() => {
      this.state.board.delete(from);
      // A piece dropped on an occupied square replaces the previous piece.
      this.state.board.set(to, { ...piece });
      this.resetMoveMetadata();
    });
  }

  removePiece(square) {
    if (!this.state.board.has(square)) return;
    this.commit(() => {
      this.state.board.delete(square);
      this.resetMoveMetadata();
    });
  }

  resetMoveMetadata() {
    this.state.enPassant = '-';
    this.state.halfmoveClock = 0;
  }

  toggleTurn() {
    this.commit(() => {
      this.state.turn = this.state.turn === 'w' ? 'b' : 'w';
      this.resetMoveMetadata();
    });
  }

  resetPosition() {
    this.commit(() => {
      this.state = stateFromFen(this.Chess, START_FEN);
    });
    this.selectedPalette = null;
    this.renderPaletteSelection();
  }

  clearPosition() {
    this.commit(() => {
      this.state.board.clear();
      this.state.castling = { w: { k: false, q: false }, b: { k: false, q: false } };
      this.state.enPassant = '-';
      this.state.halfmoveClock = 0;
      this.state.fullmoveNumber = 1;
    });
    this.selectedPalette = null;
    this.renderPaletteSelection();
  }

  loadFen(fen) {
    const source = String(fen || '').trim();
    if (!source) {
      this.setError(t('editor.error.fenRequired'), 'editor.error.fenRequired');
      this.elements.fenInput.focus?.();
      return false;
    }

    try {
      const nextState = stateFromFen(this.Chess, source);
      this.commit(() => { this.state = nextState; });
      this.elements.fenInput.value = serializeFen(this.state);
      this.selectedPalette = null;
      this.renderPaletteSelection();
      this.clearError();
      return true;
    } catch (error) {
      console.error('[PositionEditor] Ошибка загрузки FEN:', { fen: source, error });
      const key = error?.translationKey || 'editor.error.fenInvalid';
      const params = error?.translationParams || {};
      this.setError(t(key, params), key, params);
      this.elements.fenInput.focus?.();
      return false;
    }
  }

  commit(change) {
    const before = stateSignature(this.state);
    change();
    const after = stateSignature(this.state);
    if (before === after) return;
    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push(copyState(this.state));
    this.historyIndex = this.history.length - 1;
    this.clearError();
    this.renderBoard();
    this.renderControls();
  }

  undo() {
    if (this.historyIndex <= 0) return;
    this.historyIndex -= 1;
    this.state = copyState(this.history[this.historyIndex]);
    this.selectedPalette = null;
    this.clearError();
    this.renderBoard();
    this.renderControls();
    this.renderPaletteSelection();
  }

  redo() {
    if (this.historyIndex >= this.history.length - 1) return;
    this.historyIndex += 1;
    this.state = copyState(this.history[this.historyIndex]);
    this.selectedPalette = null;
    this.clearError();
    this.renderBoard();
    this.renderControls();
    this.renderPaletteSelection();
  }

  renderBoard() {
    const boardEl = this.boardEl;
    boardEl.replaceChildren();

    for (let visualRow = 0; visualRow < 8; visualRow += 1) {
      for (let visualCol = 0; visualCol < 8; visualCol += 1) {
        const rank = this.getFlipped() ? visualRow : 7 - visualRow;
        const file = this.getFlipped() ? 7 - visualCol : visualCol;
        const square = `${FILES[file]}${rank + 1}`;
        const piece = this.state.board.get(square);
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = `square ${(file + rank) % 2 ? 'light' : 'dark'}`;
        cell.dataset.square = square;
        cell.setAttribute('role', 'gridcell');
        cell.setAttribute('aria-label', piece
          ? t('piece.squareLabel', { square, piece: getPieceName(piece.color, piece.type) })
          : square);

        if (piece) {
          const image = document.createElement('img');
          image.className = `piece-image ${piece.color === 'w' ? 'white' : 'black'}`;
          image.alt = '';
          image.draggable = false;
          image.src = `./assets/pieces/desert/${piece.color}${piece.type}.svg`;
          cell.append(image);
        }

        if (visualCol === 0) {
          const label = document.createElement('span');
          label.className = 'coord rank';
          label.textContent = String(rank + 1);
          cell.append(label);
        }
        if (visualRow === 7) {
          const label = document.createElement('span');
          label.className = 'coord file';
          label.textContent = FILES[file];
          cell.append(label);
        }
        boardEl.append(cell);
      }
    }
  }

  renderControls() {
    this.elements.turn.textContent = this.state.turn === 'w' ? t('editor.turn.white') : t('editor.turn.black');
    this.elements.whiteCastling.checked = this.state.castling.w.k || this.state.castling.w.q;
    this.elements.blackCastling.checked = this.state.castling.b.k || this.state.castling.b.q;
    this.elements.undo.disabled = this.historyIndex <= 0;
    this.elements.redo.disabled = this.historyIndex >= this.history.length - 1;
    this.elements.apply.disabled = false;
    if (this.elements.fenInput !== this.overlayEl.ownerDocument?.activeElement) {
      this.elements.fenInput.value = serializeFen(this.state);
    }
  }

  renderPaletteSelection() {
    this.overlayEl.querySelectorAll('.editor-palette-piece').forEach(button => {
      const selected = this.selectedPalette
        && button.dataset.piece === `${this.selectedPalette.color}${this.selectedPalette.type}`;
      button.classList.toggle('selected', Boolean(selected));
      button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
  }

  clearError() {
    this.setError('');
  }

  setError(message, translationKey = null, params = {}) {
    this.errorKey = translationKey;
    this.errorParams = params;
    this.elements.error.textContent = message;
  }

  refreshLanguage() {
    this.renderBoard();
    this.renderControls();
    if (this.errorKey) this.elements.error.textContent = t(this.errorKey, this.errorParams || {});
  }

  apply() {
    this.clearError();
    if (countKings(this.state, 'w') !== 1 || countKings(this.state, 'b') !== 1) {
      const error = localizedError('editor.error.kingCount');
      console.error('[PositionEditor] Ошибка валидации FEN:', { fen: serializeFen(this.state), error });
      this.setError(t('editor.error.kingCount'), 'editor.error.kingCount');
      return false;
    }

    const fen = serializeFen(this.state);
    console.info('[PositionEditor] Сформирован FEN:', fen);
    try {
      const validatedFen = validateEditorFen(this.Chess, fen);
      const accepted = this.onApply(validatedFen);
      if (accepted) this.close();
      else if (!this.elements.error.textContent) {
        this.setError(t('editor.error.apply'), 'editor.error.apply');
      }
      return Boolean(accepted);
    } catch (error) {
      console.error('[PositionEditor] Ошибка валидации/применения FEN:', { fen, error });
      const key = error?.translationKey || 'editor.error.apply';
      const params = error?.translationParams || {};
      this.setError(t(key, params), key, params);
      return false;
    }
  }

  handleKeyDown(event) {
    if (!this.opened) return false;
    if (event.target === this.elements.fenInput) {
      if (event.key === 'Enter') {
        event.preventDefault();
        this.loadFen(this.elements.fenInput.value);
      }
      // Keep native text editing, selection, and cursor shortcuts inside the FEN field.
      return true;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      this.cancel();
      return true;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) this.redo();
      else this.undo();
      return true;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
      event.preventDefault();
      this.redo();
      return true;
    }
    return false;
  }

  cancel() {
    this.close();
  }

  close() {
    if (!this.opened) return;
    this.opened = false;
    this.overlayEl.hidden = true;
    this.boardEl.classList.remove('editor-mode');
    this.boardEl.closest('.board-wrap')?.classList.remove('editor-board-active');
    this.boardEl.removeEventListener('pointerdown', this.handlePointerDown);
    this.overlayEl.removeEventListener('pointerdown', this.handlePointerDown);
    this.overlayEl.removeEventListener('click', this.handleClick);
    this.elements.whiteCastling.removeEventListener('change', this.handleCastlingChange);
    this.elements.blackCastling.removeEventListener('change', this.handleCastlingChange);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerCancel);
    this.removeDragGhost();
    this.onClose();
  }
}
