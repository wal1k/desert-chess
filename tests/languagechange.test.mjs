import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectBrowserLanguage,
  getCurrentLanguage,
  getMoveCategoryName,
  getPieceName,
  languagechange,
  t,
} from '../languagechange.js';

test('languagechange switches all chess terminology between Russian and English', () => {
  languagechange('en', { persist: false });
  assert.equal(getCurrentLanguage(), 'en');
  assert.equal(t('turn.white'), 'White to move');
  assert.equal(getPieceName('b', 'n'), 'Black knight');
  assert.equal(getMoveCategoryName('blunder'), 'Blunder');
  assert.equal(t('status.drawStalemate'), 'Draw — stalemate.');

  languagechange('ru', { persist: false });
  assert.equal(getCurrentLanguage(), 'ru');
  assert.equal(t('turn.white'), 'Ход белых');
  assert.equal(getPieceName('b', 'n'), 'Чёрный конь');
  assert.equal(getMoveCategoryName('blunder'), 'Зевок');
  assert.equal(t('status.drawStalemate'), 'Ничья — пат.');
});

test('browser language detection always resolves to a supported locale', () => {
  assert.ok(['ru', 'en'].includes(detectBrowserLanguage()));
});
