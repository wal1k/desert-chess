# WintrChess для браузера — Desert Chess

`wintrchess.js` — единый браузерный бандл логики WintrChess: классификатор, расчёт accuracy, эвристики `critical` / `brilliant` и встроенная база из 3 399 дебютных позиций. TypeScript и `lodash-es` в браузере не нужны. Единственная runtime-зависимость — `chess.js`, уже подключаемая основным приложением.

## Подключение обычным script

```html
<script src="./wintrchess/wintrchess.js"></script>
<script type="module">
  import { Chess } from './chess.js';
  const Wintr = window.WintrChess.create({ Chess });
</script>
```

Метод `create` получает конструктор `Chess` из уже установленного `chess.js`. Больше импортов и fetch для дебютной базы не требуется.

## UI-совместимость

Адаптер сохраняет старые UI-категории и структуру отметки:

- WintrChess `theory` → UI `Book` / `mark-book`
- `critical` → `Great` / `mark-great`
- `tricky` → `Tricky` / `mark-tricky` / `!?`
- `okay` → `Good` / `mark-good`
- `forced` → `Best` / `mark-best`
- остальные классы сохраняют соответствующие прежние названия

Объект отметки содержит прежние `category`, `key`, `name`, `badge`, `deltaWin`, `rawDeltaWin`, `beforeWin`, `afterWin`, `isBestMove`; добавлены `wintrCategory` и `accuracy`.

## Оценки движка

В `engineLines[].evaluation` все centipawn и mate значения обязаны быть в POV белых. UCI `score cp` / `score mate` от Stockfish нормализуются по цвету стороны, которой ходить, до передачи в WintrChess. Для эвристик `critical` / `brilliant` / `tricky` MultiPV 1 и 2 должны совпадать по `source` и `depth`. `Tricky` рассчитывается до обычных категорий `Best`, `Excellent` и `Good` (при этом `Book`, `Brilliant` и `Great` сохраняют приоритет). Ход должен отличаться от фактического `bestMove`, а потеря Expected Points может составлять от 0 до 10% (включая ноль). Если MultiPV 2 получен, второй ответ соперника должен уступать первому не менее чем на 14% Expected Points. Если движок не вернул MultiPV 2, отсутствие этой линии само по себе не блокирует Tricky; остаются в силе остальные условия и исключения. Прямой поиск атак/вилок/связок через `chess.js` больше не используется как условие Tricky. Исключения: взятие фигуры равной или большей ценности; обычный безопасный отход атакованной фигуры, если у соперника остаются несколько хороших ответов. Диагностика для каждого не-best хода с `epLoss` не выше 10% выводится в подсказку значка и самой записи хода: `epLoss`, `bestMove`, `opponentEpDrop`, наличие MultiPV 2 и итоговая причина. Дублирующий объект также выводится в консоль.

В приложении Stockfish запускается с `setoption name MultiPV value 2`, а адаптер собирает строки по общей глубине.

## Источник и лицензия

Исходный проект: [WintrChess by WintrCat](https://github.com/WintrCat/wintrchess). Репозиторий WintrChess распространяется под GNU GPL v3. Этот браузерный бандл является производной интеграцией исходной логики; локальные изменения и адаптация для Desert Chess внесены wal1k. Сохраните `LICENSE` и атрибуцию исходного проекта при распространении.

Изменения Desert Chess включают интеграцию в автономную страницу, адаптацию UI, удаление категории Missed Win, добавление и настройку Tricky, работу с Expected Points/MultiPV, исключения для взятий и диагностические подсказки. Полный свод сторонних уведомлений находится в `../LICENSES.txt`.
