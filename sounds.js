const SOUND_FILES = Object.freeze({
  move: './assets/sounds/move-self.mp3',
  capture: './assets/sounds/capture.mp3',
  castle: './assets/sounds/castle.mp3',
  promotion: './assets/sounds/promote.mp3',
  check: './assets/sounds/move-check.mp3',
});

const audioCache = new Map();

/** Returns the sound associated with a completed chess move. */
export function getMoveSoundType(move, givesCheck = false) {
  if (!move) return null;
  if (givesCheck) return 'check';
  if (move.flags?.includes('k') || move.flags?.includes('q')) return 'castle';
  if (move.promotion) return 'promotion';
  if (move.captured || move.flags?.includes('c') || move.flags?.includes('e')) return 'capture';
  return 'move';
}

function getAudio(type) {
  if (typeof Audio !== 'function') return null;
  let audio = audioCache.get(type);
  if (!audio) {
    const source = SOUND_FILES[type];
    if (!source) return null;
    audio = new Audio(source);
    audio.preload = 'auto';
    audioCache.set(type, audio);
  }
  return audio;
}

/** Plays the effect for a move. Playback errors are ignored to keep game input uninterrupted. */
export function playMoveSound(move, givesCheck = false) {
  const type = getMoveSoundType(move, givesCheck);
  if (!type) return;

  try {
    const audio = getAudio(type);
    if (!audio) return;
    audio.currentTime = 0;
    const playback = audio.play();
    if (playback && typeof playback.catch === 'function') playback.catch(() => {});
  } catch {
    // Audio is supplementary; unavailable playback must never interrupt a move.
  }
}
