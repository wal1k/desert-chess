# Stockfish.js 19.0.2 — Lite Single-Threaded

Desert Chess bundles the official Stockfish.js 19.0.2 lite single-threaded
WebAssembly build.

- Upstream: https://github.com/nmrugg/stockfish.js
- Version tag: `v19.0.2`
- Release commit: `6ab3d63`
- Release page: https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2
- Pinned source: https://github.com/nmrugg/stockfish.js/tree/v19.0.2
- Source ZIP: https://github.com/nmrugg/stockfish.js/archive/refs/tags/v19.0.2.zip
- Build flavor: `lite`, `single-threaded`
- Official build command: `npm run build-single-lite`
- Equivalent command: `node build.js --single-threaded --lite -f`
- Emscripten version specified upstream: `6.0.9`

## Files shipped by Desert Chess

The following local artifact sizes match the names and sizes published on the
upstream v19.0.2 release page:

| File | Size |
|---|---:|
| `stockfish-19-lite-single.js` | 28,360 bytes |
| `stockfish-19-lite-single.wasm` | 1,845,971 bytes |

SHA-256 digests for the exact local files are in `third_party/stockfish/SHA256SUMS.txt`. Verify them from the repository root with `sha256sum -c third_party/stockfish/SHA256SUMS.txt`.

## Obtain the corresponding source

The corresponding source includes the Stockfish C++ source, Emscripten glue,
build script, package scripts and relevant source files. The upstream README
describes `src/` as containing the C++ source, Emscripten glue and generated
build output, and specifies Emscripten 6.0.9.

Clone the pinned source revision:

```sh
git clone --branch v19.0.2 --depth 1 \
  https://github.com/nmrugg/stockfish.js.git stockfish.js-v19.0.2
cd stockfish.js-v19.0.2
git rev-parse --short HEAD
npm run build-single-lite
```

The reported commit should begin with `6ab3d63`. The source is available from
the pinned upstream tag without charge. This distribution includes a stable
source pointer and reproducible build instructions; the full upstream source
tree is not duplicated inside this Desert Chess ZIP.

## License and credits

The engine and published Stockfish.js package are GPL-3.0. The official
Stockfish.js project states that non-engine portions are MIT licensed.
See `Copying.txt`, the root `LICENSES.txt`, and the upstream README for the
license boundary and notices.

Stockfish.js: Nathan Rugg; Chess.com is listed as a contributor.
Stockfish engine: T. Romstad, M. Costalba, J. Kiiski, G. Linscott and other
contributors. Lite neural network credited by the bundled header: Chris Bao
(`sscg13`), network `nn-61e7af4bb97d`.

- README/license: https://github.com/nmrugg/stockfish.js/tree/v19.0.2
- Stockfish project: https://github.com/official-stockfish/Stockfish/tree/sf_19
- Neural network: https://tests.stockfishchess.org/nns?network_name=nn-61e7af4bb97d
