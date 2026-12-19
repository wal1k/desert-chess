import test from 'node:test';
import assert from 'node:assert/strict';
import { getMoveSoundType, playMoveSound } from '../sounds.js';

test('ordinary legal move uses the move sound', () => {
  assert.equal(getMoveSoundType({ flags: 'n' }, false), 'move');
});

test('capture, castling, promotion, and check each select their own sound', () => {
  assert.equal(getMoveSoundType({ flags: 'c', captured: 'p' }, false), 'capture');
  assert.equal(getMoveSoundType({ flags: 'k' }, false), 'castle');
  assert.equal(getMoveSoundType({ flags: 'n', promotion: 'q' }, false), 'promotion');
  assert.equal(getMoveSoundType({ flags: 'c', captured: 'p' }, true), 'check');
});

test('check sound takes priority when a move also captures or promotes', () => {
  assert.equal(getMoveSoundType({ flags: 'c', captured: 'r', promotion: 'q' }, true), 'check');
});

test('en passant is treated as a capture', () => {
  assert.equal(getMoveSoundType({ flags: 'e' }, false), 'capture');
});

test('missing moves do not select a sound', () => {
  assert.equal(getMoveSoundType(null), null);
});

test('each sound uses the supplied project audio asset', () => {
  const playedSources = [];
  globalThis.Audio = class FakeAudio {
    constructor(source) { this.source = source; this.preload = ''; this.currentTime = 0; playedSources.push(source); }
    play() { return Promise.resolve(); }
  };

  try {
    // These are unique move types, so each local MP3 is loaded once.
    playMoveSound({ flags: 'n' });
    playMoveSound({ flags: 'c', captured: 'p' });
    playMoveSound({ flags: 'k' });
    playMoveSound({ flags: 'n', promotion: 'q' });
    playMoveSound({ flags: 'n' }, true);
    assert.deepEqual(playedSources, [
      './assets/sounds/move-self.mp3',
      './assets/sounds/capture.mp3',
      './assets/sounds/castle.mp3',
      './assets/sounds/promote.mp3',
      './assets/sounds/move-check.mp3',
    ]);
  } finally {
    delete globalThis.Audio;
  }
});
