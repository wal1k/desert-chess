import test from 'node:test';
import assert from 'node:assert/strict';
import { getMoveMarkColor, updateLastMoveSquares } from '../colorsquares.js';

class FakeClassList {
  constructor(...classes) { this.classes = new Set(classes); }
  add(...classes) { classes.forEach(value => this.classes.add(value)); }
  remove(...classes) { classes.forEach(value => this.classes.delete(value)); }
  contains(value) { return this.classes.has(value); }
}

class FakeStyle {
  constructor() { this.values = new Map(); }
  setProperty(name, value) { this.values.set(name, value); }
  removeProperty(name) { this.values.delete(name); }
  getPropertyValue(name) { return this.values.get(name) || ''; }
}

class FakeCell {
  constructor(square) {
    this.dataset = { square };
    this.classList = new FakeClassList('square');
    this.style = new FakeStyle();
  }
}

class FakeBoard {
  constructor() {
    this.cells = new Map();
    for (const file of 'abcdefgh') {
      for (let rank = 1; rank <= 8; rank += 1) {
        const square = `${file}${rank}`;
        this.cells.set(square, new FakeCell(square));
      }
    }
  }
  querySelectorAll(selector) {
    assert.equal(selector, '.square.last');
    return [...this.cells.values()].filter(cell => cell.classList.contains('last'));
  }
  querySelector(selector) {
    const match = selector.match(/^\[data-square="([a-h][1-8])"\]$/);
    return match ? this.cells.get(match[1]) || null : null;
  }
}

test('move category colors match the existing notation marker palette', () => {
  const expected = {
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
  };
  for (const [key, color] of Object.entries(expected)) {
    assert.equal(getMoveMarkColor({ key }), color, `${key} should use the existing marker color`);
  }
  assert.equal(getMoveMarkColor({ key: 'unknown' }), null);
});

test('only the origin and destination squares receive translucent classification color', () => {
  const board = new FakeBoard();
  updateLastMoveSquares(board, { from: 'e2', to: 'e4' }, { key: 'brilliant' });

  const origin = board.cells.get('e2');
  const destination = board.cells.get('e4');
  const unrelated = board.cells.get('d4');
  for (const cell of [origin, destination]) {
    assert.equal(cell.classList.contains('last'), true);
    assert.equal(cell.classList.contains('classified-square'), true);
    assert.equal(cell.style.getPropertyValue('--last-move-color'), '#72dfd3');
  }
  assert.equal(unrelated.classList.contains('last'), false);
  assert.equal(unrelated.classList.contains('classified-square'), false);
});

test('updating the previous move clears its highlight and leaves only the new two squares', () => {
  const board = new FakeBoard();
  updateLastMoveSquares(board, { from: 'e2', to: 'e4' }, { key: 'best' });
  updateLastMoveSquares(board, { from: 'd7', to: 'd5' }, { key: 'mistake' });

  assert.equal(board.cells.get('e2').classList.contains('last'), false);
  assert.equal(board.cells.get('e4').style.getPropertyValue('--last-move-color'), '');
  assert.equal(board.cells.get('d7').style.getPropertyValue('--last-move-color'), '#c4440b');
  assert.equal(board.cells.get('d5').style.getPropertyValue('--last-move-color'), '#c4440b');
  assert.equal([...board.cells.values()].filter(cell => cell.classList.contains('last')).length, 2);
});

test('unclassified moves keep the neutral last-move tint and invalid squares are ignored', () => {
  const board = new FakeBoard();
  updateLastMoveSquares(board, { from: 'a2', to: 'a4' }, null);
  assert.equal(board.cells.get('a2').classList.contains('last'), true);
  assert.equal(board.cells.get('a2').classList.contains('classified-square'), false);
  assert.equal(board.cells.get('a2').style.getPropertyValue('--last-move-color'), '');

  updateLastMoveSquares(board, { from: 'a2<script>', to: 'a4' }, { key: 'best' });
  assert.equal([...board.cells.values()].filter(cell => cell.classList.contains('last')).length, 1);
  assert.equal(board.cells.get('a4').classList.contains('classified-square'), true);
});
