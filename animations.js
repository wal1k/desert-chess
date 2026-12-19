const MOVE_ANIMATION_DURATION = 200;
const MOVE_ANIMATION_EASING = 'ease-in-out';

export function animatePieceMovement(boardElement, movements, renderBoard) {
  const startingPositions = movements.map(({ from, to }) => {
    const sourcePiece = boardElement.querySelector(
      `[data-square="${from}"] .piece-image`,
    );

    return {
      to,
      rect: sourcePiece?.getBoundingClientRect() ?? null,
    };
  });

  renderBoard();

  for (const { to, rect } of startingPositions) {
    if (!rect || rect.width === 0) continue;

    const targetPiece = boardElement.querySelector(
      `[data-square="${to}"] .piece-image`,
    );
    if (!targetPiece || typeof targetPiece.animate !== 'function') continue;

    const targetRect = targetPiece.getBoundingClientRect();
    const translateX = rect.left - targetRect.left;
    const translateY = rect.top - targetRect.top;
    if (translateX === 0 && translateY === 0) continue;

    // Поднимаем движущуюся фигуру поверх остальных
    targetPiece.style.zIndex = '10';

    const animation = targetPiece.animate(
      [
        { transform: `translate(${translateX}px, ${translateY}px)` },
        { transform: 'translate(0, 0)' },
      ],
      {
        duration: MOVE_ANIMATION_DURATION,
        easing: MOVE_ANIMATION_EASING,
      },
    );

    animation.addEventListener('finish', () => {
      targetPiece.style.zIndex = '';
    }, { once: true });
  }
}