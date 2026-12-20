/**
 * Desert Chess — interface localization.
 * Supported UI languages: Russian and English. Unsupported browser locales fall back to English.
 */

const LANGUAGE_STORAGE_KEY = 'desert-chess-language';
const DEFAULT_LANGUAGE = 'en';

const translations = {
  ru: {
    'meta.description': 'Desert Chess — шахматы в браузере.',
    'licenses': 'Лицензии',
    'licenses.title': 'Лицензии и уведомления об авторстве',
    'language.change': 'Сменить язык',
    'newGame': 'Новая партия',
    'board.title': 'Шахматная доска',
    'side.white': 'Белые',
    'side.black': 'Чёрные',
    'turn.white': 'Ход белых',
    'turn.black': 'Ход чёрных',
    'turn.finished': 'Партия завершена',
    'evaluation.title': 'Оценка позиции',
    'evaluation.notCalculated': 'Оценка Stockfish: ещё не рассчитана',
    'evaluation.aria': 'Оценка Stockfish: {value}, {percent}% в пользу белых{depth}, {state}',
    'evaluation.depth': ', глубина {depth}',
    'evaluation.depthShort': ' · глубина {depth}',
    'evaluation.state.complete': 'расчёт завершён',
    'evaluation.state.partial': 'сохранён частичный результат',
    'evaluation.state.running': 'выполняется расчёт',
    'evaluation.state.queued': 'ожидает расчёта',
    'flip': 'Перевернуть',
    'flip.title': 'Перевернуть доску',
    'bestMove.title': 'Показывать лучший ход Stockfish на доске',
    'bestMove.label': 'Стрелка лучшего хода',
    'navigation.title': 'Навигация по ходам',
    'navigation.first': 'К началу партии',
    'navigation.previous': 'Предыдущий полуход',
    'navigation.next': 'Следующий полуход',
    'navigation.last': 'К последней позиции',
    'notation.title': 'Шахматная нотация',
    'notation.moves': 'Ходы партии',
    'opening.initial': 'Начальная позиция',
    'opening.initialGame': 'Начальная позиция партии',
    'opening.unknown': 'Неизвестный дебют',
    'moves.number': '№',
    'moves.white': 'Белые',
    'moves.black': 'Чёрные',
    'moves.empty': 'Нет ходов',
    'moves.count': ({ count, branches }) => {
      const mod10 = count % 10;
      const mod100 = count % 100;
      const noun = mod10 === 1 && mod100 !== 11
        ? 'полуход'
        : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
          ? 'полухода'
          : 'полуходов';
      return `${count} ${noun}${branches ? ` · ${branches} ${branches === 1 ? 'вариант' : 'вар.'}` : ''}`;
    },
    'moves.variation': 'Вариант {number} · после {anchor}',
    'moves.variationOpen': 'Открыть вариант, {move}',
    'moves.showMainline': '{number}. {side}: {move}; показать основную линию',
    'variation.cursorOutOfBounds': 'Курсор находится за пределами текущей линии.',
    'undoMove': 'Отменить ход',
    'copyPgn': 'Скопировать PGN',
    'copyFen': 'Скопировать FEN текущей позиции',
    'importPgn': 'Импортировать PGN',
    'analysis.button': 'Анализ',
    'analysis.buttonTitle': 'Полный анализ активной линии партии',
    'editPosition': 'Редактировать позицию',
    'editor.title': 'Редактировать позицию',
    'editor.subtitle': 'Перетаскивайте фигуры на доску или выберите фигуру и коснитесь клетки. Чтобы убрать фигуру, перетащите её за пределы доски.',
    'editor.close': 'Закрыть редактор',
    'editor.pieces': 'Фигуры для добавления на доску',
    'editor.whitePieces': 'Белые фигуры',
    'editor.blackPieces': 'Чёрные фигуры',
    'piece.white.pawn': 'Белая пешка',
    'piece.white.knight': 'Белый конь',
    'piece.white.bishop': 'Белый слон',
    'piece.white.rook': 'Белая ладья',
    'piece.white.queen': 'Белый ферзь',
    'piece.white.king': 'Белый король',
    'piece.black.pawn': 'Чёрная пешка',
    'piece.black.knight': 'Чёрный конь',
    'piece.black.bishop': 'Чёрный слон',
    'piece.black.rook': 'Чёрная ладья',
    'piece.black.queen': 'Чёрный ферзь',
    'piece.black.king': 'Чёрный король',
    'piece.queen': 'Ферзь',
    'piece.rook': 'Ладья',
    'piece.bishop': 'Слон',
    'piece.knight': 'Конь',
    'editor.turn.white': 'Ход белых',
    'editor.turn.black': 'Ход чёрных',
    'editor.reset': 'Вернуть стандартную начальную позицию',
    'editor.clear': 'Убрать все фигуры с доски',
    'editor.castling.right': 'Право рокировки',
    'editor.castling.hint': 'Право доступно при короле и ладье на исходных полях',
    'editor.fen.label': 'FEN позиции',
    'editor.fen.placeholder': 'Вставьте FEN позиции…',
    'editor.fen.aria': 'Строка FEN шахматной позиции',
    'editor.fen.load': 'Загрузить',
    'editor.undo': '↶ Отменить действие',
    'editor.redo': '↷ Повторить',
    'editor.cancel': 'Отменить',
    'editor.apply': 'Применить',
    'editor.error.fenEmpty': 'Пустая строка FEN.',
    'editor.error.fenFields': 'FEN должна содержать ровно шесть полей.',
    'editor.error.enPassant': 'Поле en passant не соответствует стороне хода или расположению пешки.',
    'editor.error.castling': 'Право рокировки {right} указано без короля или ладьи на исходном поле.',
    'editor.error.fenRequired': 'Вставьте FEN позиции.',
    'editor.error.fenInvalid': 'Не удалось загрузить FEN: проверьте формат позиции.',
    'editor.error.kingCount': 'Для применения позиции разместите на доске ровно по одному белому и чёрному королю.',
    'editor.error.apply': 'Не удалось применить эту позицию.',
    'editor.error.validation': 'Не удалось применить позицию.',
    'promotion.title': 'Выберите фигуру для превращения',
    'promotion.cancel': 'Отмена',
    'import.title': 'Импорт партии',
    'import.hint': 'Вставьте запись PGN, чтобы загрузить партию на доску.',
    'import.close': 'Закрыть окно',
    'import.cancel': 'Отмена',
    'import.confirm': 'Импортировать',
    'import.error.required': 'Вставьте текст партии в формате PGN.',
    'import.error.invalid': 'Не удалось распознать PGN. Проверьте запись и легальность ходов.',
    'toast.pgnCopied': 'PGN скопирован',
    'toast.fenCopied': 'FEN скопирован',
    'toast.copyFailed': 'Не удалось скопировать текст',
    'toast.pgnLoaded': 'PGN загружен · {count} полуходов',
    'confirm.newGame': 'Начать новую партию? Текущая запись ходов и вариации будут очищены.',
    'status.checkmate': 'Мат. Победа {winner}.',
    'status.drawStalemate': 'Ничья — пат.',
    'status.drawInsufficient': 'Ничья — недостаточно материала для мата.',
    'status.draw75': 'Ничья — правило 75 ходов.',
    'status.drawFivefold': 'Ничья — пятикратное повторение позиции.',
    'status.toMove': 'Ход {side}{check}',
    'status.checkSuffix': ' · шах',
    'status.white': 'белых',
    'status.black': 'чёрных',
    'game.finished': 'Партия завершена',
    'piece.squareLabel': '{square}, {piece}',
    'analysis.winLoss': 'Потеря {value} п.п. вероятности победы',
    'analysis.waitingPosition': 'Не удалось получить анализ этой позиции.',
    'analysis.runningPosition': 'Stockfish анализирует текущую позицию…',
    'analysis.queuedPosition': 'Позиция в очереди на анализ Stockfish…',
    'analysis.waiting': 'Ожидание анализа позиции…',
    'analysis.score': 'Оценка {value}',
    'analysis.bestMove': ' · лучший ход: {move}',
    'analysis.continues': ' · анализ продолжается',
    'analysis.newGameReady': 'Новая партия загружена · запустите анализ для построения оценки.',
    'analysis.stockfishUnavailable': 'Не удалось запустить Stockfish. Откройте сайт через локальный HTTP-сервер.',
    'analysis.fullUnavailable': 'Полный анализ не завершён: Stockfish недоступен. Запустите сайт через локальный HTTP-сервер.',
    'analysis.graphHeading': 'Оценка партии · 50% = 0.00',
    'analysis.graphAria': 'Интерактивный график оценки партии. Перемещайтесь стрелками или наведите курсор для перехода по ходам.',
    'analysis.plyValue': 'Полуход {current} из {total}',
    'analysis.initialPosition': 'Начальная позиция',
    'analysis.waitingClassification': 'Ожидает классификации',
    'analysis.engineScore': 'Оценка движка',
    'analysis.progress': 'Анализ: {done} / {total} ходов',
    'analysis.partial': 'Текущая линия: классифицировано {done} / {total}. Для полного отчёта запустите «Анализ».',
    'analysis.accuracyWaiting': 'Точность, % · ожидает классификации',
    'analysis.accuracy': 'Точность, %{preliminary} · Белые {white}% · Чёрные {black}%',
    'analysis.preliminary': ' · предварительно',
    'analysis.category': 'Категория',
    'analysis.white': 'Белые',
    'analysis.black': 'Чёрные',
    'analysis.total': 'Всего',
    'analysis.noMoves': 'В партии пока нет ходов для классификации.',
    'analysis.failedTimeout': 'Полный анализ не завершён: Stockfish не вернул оценку за 2,5 секунды для одной из позиций.',
    'analysis.failed': 'Полный анализ не завершён: Stockfish не вернул оценку для одной из позиций.',
    'analysis.lossDepth': 'глубина',
    'category.book': 'Книжный ход',
    'category.brilliant': 'Блестящий ход',
    'category.great': 'Отличный ход',
    'category.best': 'Лучший ход',
    'category.tricky': 'Хитрый ход',
    'category.excellent': 'Превосходный ход',
    'category.good': 'Хороший ход',
    'category.inaccuracy': 'Неточность',
    'category.mistake': 'Ошибка',
    'category.blunder': 'Зевок',
  },
  en: {
    'meta.description': 'Desert Chess — play and analyze chess in your browser.',
    'licenses': 'Licenses',
    'licenses.title': 'Licenses and attributions',
    'language.change': 'Change language',
    'newGame': 'New game',
    'board.title': 'Chessboard',
    'side.white': 'White',
    'side.black': 'Black',
    'turn.white': 'White to move',
    'turn.black': 'Black to move',
    'turn.finished': 'Game over',
    'evaluation.title': 'Position evaluation',
    'evaluation.notCalculated': 'Stockfish evaluation: not calculated yet',
    'evaluation.aria': 'Stockfish evaluation: {value}, {percent}% for White{depth}, {state}',
    'evaluation.depth': ', depth {depth}',
    'evaluation.depthShort': ' · depth {depth}',
    'evaluation.state.complete': 'calculation complete',
    'evaluation.state.partial': 'partial result saved',
    'evaluation.state.running': 'calculating',
    'evaluation.state.queued': 'waiting for calculation',
    'flip': 'Flip board',
    'flip.title': 'Flip the board',
    'bestMove.title': 'Show Stockfish best move on the board',
    'bestMove.label': 'Best-move arrow',
    'navigation.title': 'Move navigation',
    'navigation.first': 'Go to the start of the game',
    'navigation.previous': 'Previous ply',
    'navigation.next': 'Next ply',
    'navigation.last': 'Go to the final position',
    'notation.title': 'Chess notation',
    'notation.moves': 'Moves',
    'opening.initial': 'Starting position',
    'opening.initialGame': 'Game starting position',
    'opening.unknown': 'Unknown opening',
    'moves.number': 'No.',
    'moves.white': 'White',
    'moves.black': 'Black',
    'moves.empty': 'No moves yet',
    'moves.count': ({ count, branches }) => `${count} ${count === 1 ? 'ply' : 'plies'}${branches ? ` · ${branches} ${branches === 1 ? 'variation' : 'variations'}` : ''}`,
    'moves.variation': 'Variation {number} · after {anchor}',
    'moves.variationOpen': 'Open variation, {move}',
    'moves.showMainline': '{number}. {side}: {move}; show main line',
    'variation.cursorOutOfBounds': 'Cursor is outside the current line.',
    'undoMove': 'Undo move',
    'copyPgn': 'Copy PGN',
    'copyFen': 'Copy FEN for the current position',
    'importPgn': 'Import PGN',
    'analysis.button': 'Analyze',
    'analysis.buttonTitle': 'Analyze the active game line',
    'editPosition': 'Edit position',
    'editor.title': 'Edit position',
    'editor.subtitle': 'Drag pieces onto the board, or select a piece and click a square. To remove a piece, drag it off the board.',
    'editor.close': 'Close editor',
    'editor.pieces': 'Pieces to add to the board',
    'editor.whitePieces': 'White pieces',
    'editor.blackPieces': 'Black pieces',
    'piece.white.pawn': 'White pawn',
    'piece.white.knight': 'White knight',
    'piece.white.bishop': 'White bishop',
    'piece.white.rook': 'White rook',
    'piece.white.queen': 'White queen',
    'piece.white.king': 'White king',
    'piece.black.pawn': 'Black pawn',
    'piece.black.knight': 'Black knight',
    'piece.black.bishop': 'Black bishop',
    'piece.black.rook': 'Black rook',
    'piece.black.queen': 'Black queen',
    'piece.black.king': 'Black king',
    'piece.queen': 'Queen',
    'piece.rook': 'Rook',
    'piece.bishop': 'Bishop',
    'piece.knight': 'Knight',
    'editor.turn.white': 'White to move',
    'editor.turn.black': 'Black to move',
    'editor.reset': 'Restore the standard starting position',
    'editor.clear': 'Remove all pieces from the board',
    'editor.castling.right': 'Castling rights',
    'editor.castling.hint': 'Available when the king and rook are on their starting squares',
    'editor.fen.label': 'Position FEN',
    'editor.fen.placeholder': 'Paste a FEN position…',
    'editor.fen.aria': 'Chess position FEN string',
    'editor.fen.load': 'Load',
    'editor.undo': '↶ Undo action',
    'editor.redo': '↷ Redo',
    'editor.cancel': 'Cancel',
    'editor.apply': 'Apply position',
    'editor.error.fenEmpty': 'FEN is empty.',
    'editor.error.fenFields': 'FEN must contain exactly six fields.',
    'editor.error.enPassant': 'The en passant field does not match the side to move or the pawn placement.',
    'editor.error.castling': 'Castling right {right} is set without a king or rook on its starting square.',
    'editor.error.fenRequired': 'Paste a FEN position.',
    'editor.error.fenInvalid': 'Could not load FEN. Check the position format.',
    'editor.error.kingCount': 'The position must contain exactly one White king and one Black king.',
    'editor.error.apply': 'Could not apply this position.',
    'editor.error.validation': 'Could not apply the position.',
    'promotion.title': 'Choose a promotion piece',
    'promotion.cancel': 'Cancel',
    'import.title': 'Import game',
    'import.hint': 'Paste a PGN score to load the game onto the board.',
    'import.close': 'Close dialog',
    'import.cancel': 'Cancel',
    'import.confirm': 'Import',
    'import.error.required': 'Paste a game score in PGN format.',
    'import.error.invalid': 'Could not parse PGN. Check the notation and legal moves.',
    'toast.pgnCopied': 'PGN copied',
    'toast.fenCopied': 'FEN copied',
    'toast.copyFailed': 'Could not copy the text',
    'toast.pgnLoaded': 'PGN loaded · {count} plies',
    'confirm.newGame': 'Start a new game? The current move list and variations will be cleared.',
    'status.checkmate': 'Checkmate. {winner} wins.',
    'status.drawStalemate': 'Draw — stalemate.',
    'status.drawInsufficient': 'Draw — insufficient material.',
    'status.draw75': 'Draw — 75-move rule.',
    'status.drawFivefold': 'Draw — fivefold repetition.',
    'status.toMove': '{side} to move{check}',
    'status.checkSuffix': ' · check',
    'status.white': 'White',
    'status.black': 'Black',
    'game.finished': 'Game over',
    'piece.squareLabel': '{square}, {piece}',
    'analysis.winLoss': 'Win% loss: {value} pp',
    'analysis.waitingPosition': 'Could not evaluate this position.',
    'analysis.runningPosition': 'Stockfish is analyzing the current position…',
    'analysis.queuedPosition': 'Position queued for Stockfish analysis…',
    'analysis.waiting': 'Waiting for position analysis…',
    'analysis.score': 'Evaluation {value}',
    'analysis.bestMove': ' · best move: {move}',
    'analysis.continues': ' · analysis in progress',
    'analysis.newGameReady': 'New game loaded · run analysis to build the evaluation report.',
    'analysis.stockfishUnavailable': 'Could not start Stockfish. Open the site through a local HTTP server.',
    'analysis.fullUnavailable': 'Full analysis could not finish: Stockfish is unavailable. Run the site through a local HTTP server.',
    'analysis.graphHeading': 'Game evaluation · 50% = 0.00',
    'analysis.graphAria': 'Interactive game evaluation graph. Use the arrow keys or hover to navigate through moves.',
    'analysis.plyValue': 'Ply {current} of {total}',
    'analysis.initialPosition': 'Starting position',
    'analysis.waitingClassification': 'Awaiting classification',
    'analysis.engineScore': 'Engine evaluation',
    'analysis.progress': 'Analysis: {done} / {total} moves',
    'analysis.partial': 'Current line: {done} / {total} moves classified. Run “Analyze” for the full report.',
    'analysis.accuracyWaiting': 'Accuracy, % · awaiting classification',
    'analysis.accuracy': 'Accuracy, %{preliminary} · White {white}% · Black {black}%',
    'analysis.preliminary': ' · provisional',
    'analysis.category': 'Category',
    'analysis.white': 'White',
    'analysis.black': 'Black',
    'analysis.total': 'Total',
    'analysis.noMoves': 'There are no moves to classify in this game yet.',
    'analysis.failedTimeout': 'Full analysis could not finish: Stockfish did not return an evaluation for one of the positions within 2.5 seconds.',
    'analysis.failed': 'Full analysis could not finish: Stockfish did not return an evaluation for one of the positions.',
    'analysis.lossDepth': 'depth',
    'category.book': 'Book move',
    'category.brilliant': 'Brilliant move',
    'category.great': 'Great move',
    'category.best': 'Best move',
    'category.tricky': 'Tricky move',
    'category.excellent': 'Excellent move',
    'category.good': 'Good move',
    'category.inaccuracy': 'Inaccuracy',
    'category.mistake': 'Mistake',
    'category.blunder': 'Blunder',
  },
};

function normalizeLanguage(language) {
  return String(language || '').toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

export function detectBrowserLanguage() {
  const preferred = typeof navigator !== 'undefined'
    ? (navigator.language || navigator.userLanguage || navigator.languages?.[0] || '')
    : '';
  return normalizeLanguage(preferred || DEFAULT_LANGUAGE);
}

let currentLanguage = typeof document === 'undefined' ? 'ru' : DEFAULT_LANGUAGE;

export function getCurrentLanguage() {
  return currentLanguage;
}

export function t(key, params = {}) {
  const dictionary = translations[currentLanguage] || translations[DEFAULT_LANGUAGE];
  let template = dictionary[key] ?? translations[DEFAULT_LANGUAGE][key] ?? key;
  if (typeof template === 'function') template = template(params);
  return String(template).replace(/\{(\w+)\}/g, (_, name) => (
    params[name] === undefined || params[name] === null ? '' : String(params[name])
  ));
}

function applyTranslations(root = typeof document !== 'undefined' ? document : null) {
  if (!root?.querySelectorAll) return;

  root.querySelectorAll('[data-i18n]').forEach(element => {
    element.textContent = t(element.dataset.i18n);
  });

  const attributeKeys = {
    title: 'i18nTitle',
    'aria-label': 'i18nAriaLabel',
    placeholder: 'i18nPlaceholder',
  };
  for (const [attribute, dataKey] of Object.entries(attributeKeys)) {
    root.querySelectorAll(`[data-i18n-${attribute}]`).forEach(element => {
      element.setAttribute(attribute, t(element.dataset[dataKey]));
    });
  }

  const description = root.querySelector('meta[name="description"]');
  if (description) description.content = t('meta.description');

  if (typeof document !== 'undefined') {
    document.documentElement.lang = currentLanguage;
    const label = document.getElementById('languageLabel');
    const button = document.getElementById('languageToggleBtn');
    if (label) label.textContent = currentLanguage.toUpperCase();
    if (button) {
      button.title = t('language.change');
      button.setAttribute('aria-label', t('language.change'));
    }
  }
}

export function languagechange(language, { persist = true } = {}) {
  currentLanguage = normalizeLanguage(language);
  if (persist && typeof window !== 'undefined') {
    try {
      window.localStorage?.setItem(LANGUAGE_STORAGE_KEY, currentLanguage);
    } catch {
      // Storage can be unavailable in private browsing contexts.
    }
  }
  applyTranslations();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('languagechange', { detail: { language: currentLanguage } }));
  }
  return currentLanguage;
}

export function initializeLanguage() {
  let selected = '';
  if (typeof window !== 'undefined') {
    try {
      selected = window.localStorage?.getItem(LANGUAGE_STORAGE_KEY) || '';
    } catch {
      selected = '';
    }
  }
  currentLanguage = selected ? normalizeLanguage(selected) : detectBrowserLanguage();
  applyTranslations();
  return currentLanguage;
}

export function getPieceName(color, type) {
  const colorName = color === 'w' ? 'white' : 'black';
  const typeNames = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  return t(`piece.${colorName}.${typeNames[type] || 'pawn'}`);
}

export function getMoveCategoryName(key, fallback = '') {
  const translated = t(`category.${key}`, {});
  return translated.startsWith('category.') ? fallback : translated;
}

export { applyTranslations };
