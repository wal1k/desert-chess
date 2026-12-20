import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

function blockBetween(start, end) {
  const startIndex = html.indexOf(start);
  assert.notEqual(startIndex, -1, `Missing source marker: ${start}`);
  const endIndex = html.indexOf(end, startIndex + start.length);
  assert.notEqual(endIndex, -1, `Missing end marker: ${end}`);
  return html.slice(startIndex, endIndex);
}

test('custom position application uses strict chess.js validation and requests an engine reset', () => {
  const applyHandler = blockBetween('onApply: (fen) => {', 'onClose: () => {');
  assert.match(applyHandler, /new Chess\(fen\)/);
  assert.doesNotMatch(applyHandler, /skipValidation\s*:\s*true/);
  assert.match(applyHandler, /resetAnalysisCache\(\{\s*restartEngine:\s*true\s*\}\)/);
});

test('new-game UCI barrier orders ucinewgame before isready', () => {
  const handshake = blockBetween('function sendEngineNewGameHandshake()', 'function getAnalysisEntry');
  assert.match(handshake, /postMessage\('ucinewgame'\)[\s\S]*postMessage\('isready'\)/);
  assert.match(handshake, /engineBusy\) return false/);
});

test('a stopped search waits for bestmove before starting the new-game barrier', () => {
  const bestmove = blockBetween("if (line.startsWith('bestmove '))", "$('newGameBtn').addEventListener");
  assert.match(bestmove, /engineBusy = false[\s\S]*if \(engineRestartPending\)\s*\{\s*sendEngineNewGameHandshake\(\)/);
  assert.match(bestmove, /sendEngineNewGameHandshake\(\);\s*return;/);
});

test('engine queue starts position/go only after readyok enables the engine', () => {
  const readyHandler = blockBetween("if (line === 'readyok')", "if (line.startsWith('info ')");
  assert.match(readyHandler, /engineReady = true[\s\S]*pumpEngineQueue\(\)/);
  const startSearch = blockBetween('function startEngineSearch(fen)', 'function pumpEngineQueue()');
  assert.match(startSearch, /!engineReady \|\| !engineMultiPVConfigured/);
  assert.match(startSearch, /postMessage\(`position fen \$\{fen\}`\)[\s\S]*postMessage\(`go depth/);
});


test('MultiPV mode is selected per FEN before position/go and defaults to two lines', () => {
  const constants = blockBetween('const ENGINE_DEFAULT_MULTI_PV', 'function clearEngineSearchTimeout');
  assert.match(constants, /ENGINE_DEFAULT_MULTI_PV = 2/);
  assert.match(constants, /ENGINE_TRICKY_MULTI_PV = 3/);

  const startSearch = blockBetween('function startEngineSearch(fen)', 'function pumpEngineQueue()');
  assert.match(startSearch, /currentSearchMultiPV = entry\.requestedMultiPV/);
  assert.match(startSearch, /setoption name MultiPV value \$\{currentSearchMultiPV\}/);
  assert.match(startSearch, /setoption name MultiPV[\s\S]*position fen \$\{fen\}[\s\S]*go depth/);

  const infoParser = blockBetween("if (line.startsWith('info ') && currentSearchFen)", "if (line.startsWith('bestmove '))");
  assert.match(infoParser, /multipv <= currentSearchMultiPV/);
});

test('a requested MPV=3 upgrade is requeued instead of being marked as an engine failure', () => {
  const bestmove = blockBetween("if (line.startsWith('bestmove '))", "$('newGameBtn').addEventListener");
  assert.match(bestmove, /entry\.requestedMultiPV > finishedSearchMultiPV/);
  assert.match(bestmove, /engineQueue\.unshift\(finishedFen\)/);
  assert.match(bestmove, /status === 'queued'[\s\S]*requestedMultiPV > finishedSearchMultiPV/);
  assert.match(bestmove, /pendingFens\.has\(finishedFen\)\) batchAnalysis\.pendingFens\.delete\(finishedFen\);[\s\S]*queueReadyClassificationEdges/);
});
