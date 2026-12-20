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

function engineEntry(fen, pvRows, depth = 16, analyzedMultiPV = pvRows.length >= 3 ? 3 : 2) {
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
    requestedMultiPV: pvRows.length >= 3 ? 3 : 2,
    complete: true,
    analyzedMultiPV,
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
    MIN_PLAYER_EP: 0.15,
    MAX_LOSING_POSITION_CP: 400,
    MIN_OPP_DIFF_EP: 0.25,
    NARROW_PATH_MIN_EP_LOSS: 0.03,
    NARROW_PATH_MAX_EP_LOSS: 0.085,
    NARROW_PATH_MIN_OPP_GAP_EP: 0.15,
    NARROW_PATH_MIN_SECOND_GAP_EP: 0.05,
    NARROW_PATH_MIN_FIRST_THIRD_GAP_EP: 0.30,
    NARROW_PATH_MIN_THIRD_SECOND_GAP_EP: 0.15,
    MIN_SACRIFICE_CAPTURE_LOSS_EP: 0.12,
    MAX_FLANK_POKE_SAFE_RETREAT_GAP_EP: 0.12,
    MIN_LEGAL_REPLIES: 3,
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
    { uci: 'f6f7', cp: 300 },
    { uci: 'e8d8', cp: 200 },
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

test('moves outside the EP corridor do not request the third PV', () => {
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
    ],
    // A very large evaluation loss places this move beyond Mistake, outside
    // the strict EP corridor; the engine must not escalate this FEN to MPV=3.
    afterRows: [
      { uci: 'd6d7', cp: -900 },
      { uci: 'f6f7', cp: -850 },
    ],
  });

  assert.ok(mark);
  assert.equal(mark.requiresMultiPV3Analysis, false);
  assert.notEqual(mark.trickyDebug?.reason, 'multipv3-analysis-required');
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
  assert.equal(mark.trickyDebug.reason, 'opponent-has-too-few-legal-replies');
  assert.equal(mark.trickyDebug.legalReplyCount, 1);
});

test('the browser defaults to MultiPV 2 and can selectively upgrade a candidate to MultiPV 3', () => {
  assert.match(indexSource, /const ENGINE_DEFAULT_MULTI_PV = 2;/);
  assert.match(indexSource, /const ENGINE_TRICKY_MULTI_PV = 3;/);
  assert.match(indexSource, /setoption name MultiPV value \$\{ENGINE_DEFAULT_MULTI_PV\}/);
  assert.match(indexSource, /entry\.requestedMultiPV >= ENGINE_TRICKY_MULTI_PV/);
  assert.match(indexSource, /enqueueAnalysis\(job\.afterFen, true, 3\)/);
  assert.match(indexSource, /multipv <= currentSearchMultiPV/);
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
  assert.equal(mark.trickyDebug.reason, 'multipv3-analysis-required');
  assert.equal(mark.requiresMultiPV3Analysis, true);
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
    { uci: 'f6f7', cp: 300 },
    { uci: 'e8d8', cp: 200 },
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
      { uci: 'f6f7', cp: 300 },
      { uci: 'e8f8', cp: 200 },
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
      { uci: 'e8f8', cp: 300 },
      { uci: 'e8f7', cp: 200 },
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

test('Tricky is globally disabled when the mover is already down more than 400 cp before or after the move', () => {
  const beforeFen = '4k3/8/3q1r2/8/8/2N5/8/4K3 w - - 0 1';
  const board = new Chess(beforeFen);
  const record = board.move({ from: 'c3', to: 'e4' });
  const afterFen = board.fen();
  const mark = classify({
    beforeFen,
    afterFen,
    record,
    beforeRows: [
      { uci: 'c3a4', cp: -280 },
      { uci: 'c3b5', cp: -270 },
      { uci: 'c3d5', cp: -260 },
    ],
    afterRows: [
      { uci: 'd6d7', cp: -401 },
      { uci: 'f6f7', cp: 300 },
      { uci: 'e8d8', cp: 200 },
    ],
  });

  assert.ok(mark);
  assert.notEqual(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'mover-already-lost-before-or-after-move');
  assert.ok(mark.trickyDebug.playerEpAfter > Wintr.TRICKY_CONFIG.MIN_PLAYER_EP);
  assert.ok(mark.trickyDebug.playerCpAfter < -Wintr.TRICKY_CONFIG.MAX_LOSING_POSITION_CP);
  assert.equal(mark.requiresMultiPV3Analysis, false);
});

test('Tricky is globally disabled when the mover starts below 0.15 expected points', () => {
  const beforeFen = '4k3/8/3q1r2/8/8/2N5/8/4K3 w - - 0 1';
  const board = new Chess(beforeFen);
  const record = board.move({ from: 'c3', to: 'e4' });
  const afterFen = board.fen();
  const mark = classify({
    beforeFen,
    afterFen,
    record,
    beforeRows: [
      { uci: 'c3a4', cp: -500 },
      { uci: 'c3b5', cp: -490 },
      { uci: 'c3d5', cp: -480 },
    ],
    afterRows: [
      { uci: 'd6d7', cp: -630 },
      { uci: 'f6f7', cp: 300 },
      { uci: 'e8d8', cp: 200 },
    ],
  });

  assert.ok(mark);
  assert.notEqual(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'mover-already-lost-before-or-after-move');
  assert.ok(mark.trickyDebug.playerEpBefore < Wintr.TRICKY_CONFIG.MIN_PLAYER_EP);
  assert.equal(mark.requiresMultiPV3Analysis, false);
});

test('opponentGap below 0.25 EP is not enough for the unique-defense rule', () => {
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
      { uci: 'f6f7', cp: 160 },
      { uci: 'e8d8', cp: 150 },
    ],
  });

  assert.ok(mark);
  assert.notEqual(mark.category, 'Tricky');
  assert.ok(mark.trickyDebug.opponentEpDrop < Wintr.TRICKY_CONFIG.MIN_OPP_DIFF_EP);
  assert.equal(mark.trickyDebug.reason, 'opponent-gap-below-null-threat-threshold');
  assert.equal(mark.requiresNullMoveAnalysis, false);
});

test('narrow-path pressure can qualify without null-move analysis at a 0.15 EP opponent gap', () => {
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
      { uci: 'd6d7', cp: -60 },
      { uci: 'f6f7', cp: 340 },
      { uci: 'e8d8', cp: 190 },
    ],
  });

  assert.ok(mark);
  assert.equal(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'narrow-path-pressure');
  assert.ok(mark.trickyDebug.epLoss > 0.03 && mark.trickyDebug.epLoss < 0.085);
  assert.ok(mark.trickyDebug.opponentEpDrop >= 0.15);
  assert.equal(mark.trickyDebug.nullMoveThreatEP, null);
  assert.equal(mark.requiresNullMoveAnalysis, false);
  assert.equal(mark.requiresMultiPV3Analysis, false);
});


test('narrow-path pressure also qualifies when PV3 collapses although PV2 remains close', () => {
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
      { uci: 'd6d7', cp: -60 },
      { uci: 'f6f7', cp: 40 },
      { uci: 'e8d8', cp: 500 },
    ],
  });

  assert.ok(mark);
  assert.equal(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'narrow-path-pressure');
  assert.ok(mark.trickyDebug.opponentEpDrop >= 0.05);
  assert.ok(mark.trickyDebug.opponentEpDrop < 0.15);
  assert.ok(mark.trickyDebug.opponentEpDrop13 >= 0.30);
  assert.ok(mark.trickyDebug.opponentEpDrop23 >= 0.15);
  assert.match(mark.trickyDebugComment, /opponentGap13=/);
  assert.equal(mark.requiresNullMoveAnalysis, false);
});

test('narrow-path pressure does not pass when opponentGap is below 0.15 EP', () => {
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
      { uci: 'd6d7', cp: -60 },
      { uci: 'f6f7', cp: 40 },
      { uci: 'e8d8', cp: -10 },
    ],
  });

  assert.ok(mark);
  assert.notEqual(mark.category, 'Tricky');
  assert.ok(mark.trickyDebug.opponentEpDrop < 0.15);
});

test('a quiet check with four legal replies can still qualify as a non-trivial forcing check', () => {
  const beforeFen = '4k3/8/8/8/2N5/8/8/4K3 w - - 0 1';
  const board = new Chess(beforeFen);
  const record = board.move({ from: 'c4', to: 'd6' });
  const afterFen = board.fen();
  assert.equal(new Chess(afterFen).isCheck(), true);
  assert.equal(new Chess(afterFen).moves().length, 4);

  const mark = classify({
    beforeFen,
    afterFen,
    record,
    beforeRows: [
      { uci: 'c4b6', cp: 0 },
      { uci: 'c4e5', cp: 10 },
      { uci: 'c4a5', cp: 20 },
    ],
    afterRows: [
      { uci: 'e8f8', cp: -120 },
      { uci: 'e8e7', cp: 300 },
      { uci: 'e8d7', cp: 200 },
    ],
  });

  assert.ok(mark);
  assert.equal(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'non-trivial-forcing-check');
  assert.equal(mark.requiresNullMoveAnalysis, false);
});

test('a quiet check with only two legal evasions is excluded before requesting MultiPV 3', () => {
  const beforeFen = '4k3/8/8/8/7B/8/4R3/6K1 w - - 0 1';
  const board = new Chess(beforeFen);
  const record = board.move({ from: 'e2', to: 'e7' });
  const afterFen = board.fen();
  assert.equal(new Chess(afterFen).isCheck(), true);
  assert.equal(new Chess(afterFen).moves().length, 2);

  const mark = classify({
    beforeFen,
    afterFen,
    record,
    beforeRows: [
      { uci: 'e2e4', cp: 0 },
      { uci: 'e2e3', cp: 10 },
    ],
    afterRows: [
      { uci: 'e8f8', cp: -120 },
      { uci: 'e8d8', cp: 300 },
    ],
  });

  assert.ok(mark);
  assert.notEqual(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'opponent-has-too-few-legal-replies');
  assert.equal(mark.requiresMultiPV3Analysis, false);
});

test('a checking capture is not accepted by the non-trivial-forcing-check rule', () => {
  const beforeFen = '4k3/4p3/5b2/8/7B/8/4R3/6K1 w - - 0 1';
  const board = new Chess(beforeFen);
  const record = board.move({ from: 'e2', to: 'e7' });
  const afterFen = board.fen();
  assert.ok(record.captured);
  assert.equal(new Chess(afterFen).isCheck(), true);
  assert.ok(new Chess(afterFen).moves().length >= 3);

  const mark = classify({
    beforeFen,
    afterFen,
    record,
    beforeRows: [
      { uci: 'e2e4', cp: 0 },
      { uci: 'e2e3', cp: 10 },
      { uci: 'e2e5', cp: 20 },
    ],
    afterRows: [
      { uci: 'f6e7', cp: -120 },
      { uci: 'e8f8', cp: 300 },
      { uci: 'e8d8', cp: 200 },
    ],
  });

  assert.ok(mark);
  assert.notEqual(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'excluded-capturing-check');
});

test('a best reply that safely retreats the only attacked piece is not a Tricky trap', () => {
  const beforeFen = '4k3/8/5r2/8/8/2N5/8/4K3 w - - 0 1';
  const board = new Chess(beforeFen);
  const record = board.move({ from: 'c3', to: 'd5' });
  const afterFen = board.fen();
  const mark = classify({
    beforeFen,
    afterFen,
    record,
    beforeRows: [
      { uci: 'c3a4', cp: 0 },
      { uci: 'c3b5', cp: 10 },
      { uci: 'c3d1', cp: 20 },
    ],
    afterRows: [
      { uci: 'f6f7', cp: -120 },
      { uci: 'e8f8', cp: 300 },
      { uci: 'e8d8', cp: 200 },
    ],
  });

  assert.ok(mark);
  assert.notEqual(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'excluded-trivial-best-reply-simple-retreat');
  assert.equal(mark.requiresNullMoveAnalysis, false);
});

test('a best reply that simply captures the moved piece is not a Tricky tactical threat', () => {
  const beforeFen = '4k3/8/3q4/4r3/8/2N5/8/5K2 w - - 0 1';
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
      { uci: 'c3d1', cp: 20 },
    ],
    afterRows: [
      { uci: 'e5e4', cp: -120 },
      { uci: 'e8f8', cp: 300 },
      { uci: 'e8d8', cp: 200 },
    ],
  });

  assert.ok(mark);
  assert.notEqual(mark.category, 'Tricky');
  assert.equal(mark.trickyDebug.reason, 'excluded-trivial-best-reply-obvious-exchange');
  assert.equal(mark.requiresNullMoveAnalysis, false);
});
