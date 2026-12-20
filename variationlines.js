import { t } from './languagechange.js';

/**
 * Хранилище основной партии и альтернативных продолжений.
 *
 * Основная линия никогда не обрезается при создании вариации.
 * Каждая вариация хранится как отдельное продолжение от конкретной позиции
 * основной линии или родительской вариации.
 */
export class VariationLines {
  constructor(startingFen, mainline = []) {
    this.reset(startingFen, mainline);
  }

  reset(startingFen, mainline = []) {
    this.startingFen = startingFen;
    this.mainline = mainline.map(copyRecord);
    this.branches = [];
    this.activeBranchPath = [];
    this.nextBranchId = 1;
  }

  getMainline() {
    return this.mainline.map(copyRecord);
  }

  getActiveBranchPath() {
    return [...this.activeBranchPath];
  }

  getActiveLine() {
    let line = this.mainline.map(copyRecord);
    for (const branchId of this.activeBranchPath) {
      const branch = this.getBranch(branchId);
      if (!branch) continue;
      const branchStart = this.getBranchStartPly(branchId);
      line = line.slice(0, branchStart).concat(branch.moves.map(copyRecord));
    }
    return line;
  }

  getAllBranches() {
    return this.branches.map(branch => ({
      ...branch,
      moves: branch.moves.map(copyRecord),
    }));
  }

  getBranches(parentBranchId = null, anchorPly = null) {
    return this.branches
      .filter(branch => branch.parentBranchId === parentBranchId &&
        (anchorPly === null || branch.anchorPly === anchorPly))
      .map(branch => ({ ...branch, moves: branch.moves.map(copyRecord) }));
  }

  getBranch(branchId) {
    return this.branches.find(branch => branch.id === branchId) || null;
  }

  getBranchStartPly(branchId) {
    let branch = this.getBranch(branchId);
    if (!branch) return 0;

    let start = 0;
    while (branch) {
      start += branch.anchorPly;
      branch = branch.parentBranchId ? this.getBranch(branch.parentBranchId) : null;
    }
    return start;
  }

  activateBranch(branchId) {
    const branch = this.getBranch(branchId);
    if (!branch) return null;

    const path = [];
    let current = branch;
    while (current) {
      path.unshift(current.id);
      current = current.parentBranchId ? this.getBranch(current.parentBranchId) : null;
    }
    this.activeBranchPath = path;
    return this.getBranchStartPly(branchId);
  }

  useMainline() {
    this.activeBranchPath = [];
    return this.getActiveLine();
  }

  /**
   * Перемещение назад через точку начала вариации возвращает навигацию
   * к родительской линии. Поэтому следующий ход ведёт по mainline.
   */
  setCursor(cursor) {
    while (this.activeBranchPath.length) {
      const branchId = this.activeBranchPath[this.activeBranchPath.length - 1];
      if (cursor <= this.getBranchStartPly(branchId)) this.activeBranchPath.pop();
      else break;
    }
    return this.getActiveLine();
  }

  /**
   * Записывает сыгранный ход, не изменяя продолжение, которое он заменяет.
   * Если ход совпадает со следующим ходом текущей линии, просто продолжает её.
   */
  addMove(record, cursor) {
    const activeLine = this.getActiveLine();
    if (!Number.isInteger(cursor) || cursor < 0 || cursor > activeLine.length) {
      throw new RangeError(t('variation.cursorOutOfBounds'));
    }

    if (cursor < activeLine.length && sameMove(activeLine[cursor], record)) {
      return { type: 'continue', line: this.getActiveLine() };
    }

    const parentBranchId = this.activeBranchPath[this.activeBranchPath.length - 1] || null;
    const anchorPly = parentBranchId
      ? cursor - this.getBranchStartPly(parentBranchId)
      : cursor;
    const existingBranch = this.branches.find(branch =>
      branch.parentBranchId === parentBranchId && branch.anchorPly === anchorPly &&
      branch.moves.length && sameMove(branch.moves[0], record));
    if (existingBranch) {
      this.activateBranch(existingBranch.id);
      return { type: 'variation-existing', branchId: existingBranch.id, line: this.getActiveLine() };
    }

    // В конце выбранной линии можно безопасно дописать её продолжение.
    if (cursor === activeLine.length) {
      if (parentBranchId) {
        const branch = this.getBranch(parentBranchId);
        const localCursor = cursor - this.getBranchStartPly(parentBranchId);
        branch.moves.splice(localCursor);
        branch.moves.push(copyRecord(record));
      } else {
        this.mainline.splice(cursor);
        this.mainline.push(copyRecord(record));
      }
      return { type: 'append', line: this.getActiveLine() };
    }

    // Ход отличается от сохранённого продолжения: создаём отдельную ветку.
    const branch = {
      id: `variation-${this.nextBranchId++}`,
      parentBranchId,
      anchorPly,
      moves: [copyRecord(record)],
    };
    this.branches.push(branch);
    this.activeBranchPath.push(branch.id);
    return { type: 'variation', branchId: branch.id, line: this.getActiveLine() };
  }

  hasContent() {
    return this.mainline.length > 0 || this.branches.length > 0;
  }
}

function copyRecord(record) {
  return { ...record };
}

function sameMove(left, right) {
  return !!left && !!right && left.from === right.from && left.to === right.to &&
    (left.promotion || '') === (right.promotion || '');
}
