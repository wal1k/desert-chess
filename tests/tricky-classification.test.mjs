import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { Chess } from '../chess.js';

const bundleSource = readFileSync(new URL('../wintrchess/wintrchess.js', import.meta.url), 'utf8');
const indexSource = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const context = vm.createContext({ console });
vm.runInContext(bundleSource, context, { filename: 'wintrchess.js' });
const Wintr = context.WintrChess.create({ Chess });

function engineEntry(fen, pvRows, depth = 16) {
  const group = {};
  pvRows.forEach((row, index) => {
    group[index + 1] = {
      depth,
      scoreCp: row.cp,
      mate: null,
      bestMove: row.uci,
    };
  });
  return {
    fen,
    depth,
    scoreCp: group[1]?.scoreCp ?? null,
    mate: null,
    bestMove: group[1]?.bestMove ?? '',
    multiPV: {},
    multiPVByDepth: new Map([[depth, group]]),
    complete: true,
    status: 'complete',
  };
}

function classify({ beforeFen, afterFen, record, beforeRows, afterRows, nullMoveEval = null, previousRecord = null }) {
  return Wintr.classifyMove({
    record,
    previousRecord,
    beforeFen,
    afterFen,
    beforeEval: engineEntry(beforeFen, beforeRows),
    afterEval: engineEntry(afterFen, afterRows),
    nullMoveEval,
  });
}

test('Tricky thresholds are centralized and require at least three opponent PVs', () => {
  assert.deepEqual({ ...Wintr.TRICKY_CONFIG }, {
    MIN_EP_LOSS: 0.045,
    MAX_EP_LOSS: 0.12,
    MIN_OPP_DIFF_EP: 0.12,
    NULL_MOVE_THREAT_CP: 150,
    NULL_MOVE_THREAT_EP: 0.15,
    MIN_EP_AFTER_MOVE: 0.35,
    EQUAL_POSITION_EP: 0.5,
    REQUIRED_OPPONENT_MULTIPV: 3,
  });
});

test('Tricky EP corridor matches the existing Excellent-to-Mistake boundaries', () => {
  assert.equal(Wintr.TRICKY_CONFIG.MIN_EP_LOSS, 0.045);
  assert.equal(Wintr.TRICKY_CONFIG.MAX_EP_LOSS, 0.12);
  assert.ok(Wintr.TRICKY_CONFIG.MIN_EP_LOSS < 0.08); // Includes the Good band.
  assert.ok(Wintr.TRICKY_CONFIG.MAX_EP_LOSS === 0.12); // Mistake starts at 0.12.
});

test('g2-g4 does not become Tricky when the attacked bishop can safely retreat to g6', () => {
  const beforeFen = '4k3/8/8/7b/8/8/6P1/6K1 w - - 0 1';
  const board = new Chess(beforeFen);
  const record = board.move({ from: 'g2', to: 'g4' });
  const afterFen = board.fen();

  const mark = classify({
    beforeFen,
    afterFen,
    record,
    beforeRows: [
      { uci: 'g1h1', cp: 0 },
      { uci: 'g1f1', cp: 10 },
      { uci: 'g1h2', cp: 20 },
    ],
    afterRows: [
      { uci: 'h5g6', cp: -120 },
      { uci: 'e8f8', cp: 50 },
      { uci: 'e8f7', cp: 20 },
    ],
  });

  assert.ok(mark);
  assert.equal(mark.category, 'Inaccuracy');
  assert.equal(mark.trickyDebug.reason, 'excluded-safe-flank-pawn-push');
  assert.equal(mark.requiresNullMoveAnalysis, false);
});

test('a fork candidate requires null-move confirmation and is classified Tricky only after it', () => {
  const beforeFen = '4k3/8/3q1r2/8/8/2N5/8/4K3 w - - 0 1';
  const board = new Chess(beforeFen);
  const record = board.move({ from: 'c3', to: 'e4' });
  const afterFen = board.fen();
  const beforeRows = [
    { uci: 'c3a4', cp: 0 },
    { uci: 'c3b5', cp: 10 },
    { uci: 'c3d5', cp: 20 },
  ];
  const afterRows = [
    { uci: 'd6d7', cp: -120 },
    { uci: 'f6f7', cp: 50 },
    { uci: 'e8d8', cp: 20 },
  ];

  const pending = classify({ beforeFen, afterFen, record, beforeRows, afterRows });
  assert.ok(pending);
  assert.equal(pending.category, 'Inaccuracy');
  assert.equal(pending.requiresNullMoveAnalysis, true);
  assert.equal(pending.trickyDebug.reason, 'null-move-analysis-required');

  const nullMoveFen = afterFen.replace(' b ', ' w ').replace(/ - (\d+) (\d+)$/, (_, halfmove, fullmove) => ` - ${Number(halfmove) + 1} ${fullmove}`);
  const nullMoveEval = engineEntry(nullMoveFen, [
    { uci: 'e4d6', cp: 200 },
    { uci: 'e1d1', cp: 150 },
    { uci: 'e1e2', cp: 100 },
  ]);
  const confirmed = classify({ beforeFen, afterFen, record, beforeRows, afterRows, nullMoveEval });

  assert.ok(confirmed);
  assert.equal(confirmed.category, 'Tricky');
  assert.equal(confirmed.wintrCategory, 'tricky');
  assert.equal(confirmed.trickyDebug.reason, 'unique-null-move-tactical-threat');
  assert.ok(confirmed.trickyDebug.nullMoveThreatEP >= Wintr.TRICKY_CONFIG.NULL_MOVE_THREAT_EP
    || confirmed.trickyDebug.nullMoveThreatCP >= Wintr.TRICKY_CONFIG.NULL_MOVE_THREAT_CP);
  assert.equal(confirmed.requiresNullMoveAnalysis, false);
});

test('a position with only one legal opponent reply is never Tricky', () => {
  const beforeFen = '5k2/rQ6/p4B1r/7p/4P3/1pKn1N2/5P2/2N2b2 w - - 0 54';
  const board = new Chess(beforeFen);
  const record = board.move({ from: 'b7', to: 'c8' });
  const afterFen = board.fen();
  const alternatives = new Chess(beforeFen).moves({ verbose: true })
    .filter(move => !(move.from === 'b7' && move.to === 'c8'))
    .slice(0, 3)
    .map((move, index) => ({ uci: `${move.from}${move.to}${move.promotion || ''}`, cp: index * 10 }));

  assert.equal(new Chess(afterFen).moves().length, 1);
  const mark = classify({
    beforeFen,
    afterFen,
    record,
    beforeRows: alternatives,
    afterRows: [{ uci: 'f8f7', cp: -120 }],
  });

  assert.ok(mark);
  assert.notEqual(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'opponent-has-only-one-legal-reply');
  assert.equal(mark.trickyDebug.legalReplyCount, 1);
});

test('the browser engine is configured for MultiPV 3 and retains rank 3', () => {
  assert.match(indexSource, /const ENGINE_MULTI_PV = 3;/);
  assert.match(indexSource, /setoption name MultiPV value \$\{ENGINE_MULTI_PV\}/);
  assert.match(indexSource, /multipv <= ENGINE_MULTI_PV/);
  assert.match(indexSource, /multiPV: \{ 1: null, 2: null, 3: null \}/);
});

test('a large reply gap without a third same-depth PV is insufficient', () => {
  const beforeFen = '4k3/8/3q1r2/8/8/2N5/8/4K3 w - - 0 1';
  const board = new Chess(beforeFen);
  const record = board.move({ from: 'c3', to: 'e4' });
  const afterFen = board.fen();
  const mark = classify({
    beforeFen,
    afterFen,
    record,
    beforeRows: [
      { uci: 'c3a4', cp: 0 },
      { uci: 'c3b5', cp: 10 },
      { uci: 'c3d5', cp: 20 },
    ],
    afterRows: [
      { uci: 'd6d7', cp: -120 },
      { uci: 'f6f7', cp: 50 },
    ],
  });

  assert.ok(mark);
  assert.notEqual(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'no-unique-opponent-defense');
  assert.equal(Wintr.hasMatchedMultiPV(engineEntry(afterFen, [
    { uci: 'd6d7', cp: -120 },
    { uci: 'f6f7', cp: 50 },
  ])), false);
});

test('a null-move mate in three is accepted as a tactical motif when the EP drop threshold is met', () => {
  const beforeFen = '4k3/8/3q1r2/8/8/2N5/8/4K3 w - - 0 1';
  const board = new Chess(beforeFen);
  // Knight to a2 creates no direct attack on the queen or rook.
  const record = board.move({ from: 'c3', to: 'a2' });
  const afterFen = board.fen();
  const beforeRows = [
    { uci: 'c3b5', cp: 0 },
    { uci: 'c3a4', cp: 10 },
    { uci: 'c3d5', cp: 20 },
  ];
  const afterRows = [
    { uci: 'd6d7', cp: -120 },
    { uci: 'f6f7', cp: 50 },
    { uci: 'e8d8', cp: 20 },
  ];
  const nullMoveFen = afterFen.replace(' b ', ' w ').replace(/ - (\d+) (\d+)$/, (_, halfmove, fullmove) => ` - ${Number(halfmove) + 1} ${fullmove}`);
  const nullMoveEval = engineEntry(nullMoveFen, [{ uci: 'a2c3', cp: null }]);
  nullMoveEval.multiPVByDepth.get(16)[1].mate = 2;

  const mark = classify({ beforeFen, afterFen, record, beforeRows, afterRows, nullMoveEval });
  assert.ok(mark);
  assert.equal(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'unique-null-move-mate-threat');
  assert.ok(mark.trickyDebug.nullMoveThreatEP >= Wintr.TRICKY_CONFIG.NULL_MOVE_THREAT_EP);
});

test('an ordinary recapture on the just-captured square is excluded', () => {
  const beforeFen = '4k3/8/8/8/4r3/3P4/8/6K1 w - - 0 2';
  const board = new Chess(beforeFen);
  const record = board.move({ from: 'd3', to: 'e4' });
  const afterFen = board.fen();
  const previousRecord = {
    from: 'a4', to: 'e4', color: 'b', piece: 'r', captured: 'b', san: 'Rxe4',
  };
  const mark = classify({
    beforeFen,
    afterFen,
    record,
    previousRecord,
    beforeRows: [
      { uci: 'g1h1', cp: 0 },
      { uci: 'g1f1', cp: 10 },
      { uci: 'g1h2', cp: 20 },
    ],
    afterRows: [
      { uci: 'e8f8', cp: -120 },
      { uci: 'e8d8', cp: 50 },
      { uci: 'e8f7', cp: 20 },
    ],
  });

  assert.ok(mark);
  assert.notEqual(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'excluded-ordinary-recapture');
});

test('a quiet retreat of an attacked piece to a safe square is excluded', () => {
  const beforeFen = '4k3/4r3/8/8/8/8/4R3/6K1 w - - 0 1';
  const board = new Chess(beforeFen);
  const record = board.move({ from: 'e2', to: 'f2' });
  const afterFen = board.fen();
  const mark = classify({
    beforeFen,
    afterFen,
    record,
    beforeRows: [
      { uci: 'g1h1', cp: 0 },
      { uci: 'g1f1', cp: 10 },
      { uci: 'g1h2', cp: 20 },
    ],
    afterRows: [
      { uci: 'e7f7', cp: -120 },
      { uci: 'e8f8', cp: 50 },
      { uci: 'e8d8', cp: 20 },
    ],
  });

  assert.ok(mark);
  assert.notEqual(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'excluded-simple-retreat');
});

test('a threat already created by the engine first move is not a new Tricky idea', () => {
  const beforeFen = '4k3/8/5r2/8/8/2N5/8/4K3 w - - 0 1';
  const board = new Chess(beforeFen);
  const record = board.move({ from: 'c3', to: 'd5' });
  const afterFen = board.fen();
  const mark = classify({
    beforeFen,
    afterFen,
    record,
    beforeRows: [
      { uci: 'c3e4', cp: 0 }, // The first line also attacks the rook on f6.
      { uci: 'c3a4', cp: 10 },
      { uci: 'c3b5', cp: 20 },
    ],
    afterRows: [
      { uci: 'e8d8', cp: -120 },
      { uci: 'f6f7', cp: 50 },
      { uci: 'e8f8', cp: 20 },
    ],
  });

  assert.ok(mark);
  assert.notEqual(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'duplicates-best-move-threat');
});

test('a newly-created pin is detected even when the pinned piece already had an attacker', () => {
  const beforeFen = '4k3/4N3/8/4b3/8/8/8/4R2K w - - 0 1';
  const board = new Chess(beforeFen);
  const record = board.move({ from: 'e7', to: 'c8' });
  const afterFen = board.fen();
  const nullMoveFen = afterFen.replace(' b ', ' w ').replace(/ - (\d+) (\d+)$/, (_, halfmove, fullmove) => ` - ${Number(halfmove) + 1} ${fullmove}`);
  const mark = classify({
    beforeFen,
    afterFen,
    record,
    beforeRows: [
      { uci: 'h1g1', cp: 0 },
      { uci: 'e1d1', cp: 10 },
      { uci: 'e1f1', cp: 20 },
    ],
    afterRows: [
      { uci: 'e5f4', cp: -120 },
      { uci: 'e8f8', cp: 50 },
      { uci: 'e8f7', cp: 20 },
    ],
    nullMoveEval: engineEntry(nullMoveFen, [
      { uci: 'e1e5', cp: 200 },
      { uci: 'h1g1', cp: 150 },
      { uci: 'c8b6', cp: 100 },
    ]),
  });

  assert.ok(mark);
  assert.equal(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'unique-null-move-tactical-threat');
  assert.ok(mark.trickyDebug.nullMoveThreatCP >= Wintr.TRICKY_CONFIG.NULL_MOVE_THREAT_CP
    || mark.trickyDebug.nullMoveThreatEP >= Wintr.TRICKY_CONFIG.NULL_MOVE_THREAT_EP);
});
