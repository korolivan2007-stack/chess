/* global importScripts, STOCKFISH */

let engine = null;
let loadedSource = "";
const STOCKFISH_SOURCES = [
  "./node_modules/stockfish/src/stockfish-nnue-16-single.js",
  "https://cdn.jsdelivr.net/npm/stockfish@16.0.0/src/stockfish-nnue-16-single.js",
  "https://unpkg.com/stockfish@16.0.0/src/stockfish-nnue-16-single.js",
];

try {
  for (const source of STOCKFISH_SOURCES) {
    try {
      importScripts(source);
      if (typeof STOCKFISH === "function") {
        engine = STOCKFISH();
        loadedSource = source;
        break;
      }
    } catch (loadError) {
      engine = null;
    }
  }
} catch (error) {
  postMessage("error engine-load");
}

if (!engine) {
  postMessage("error engine-init");
} else {
  postMessage(`info string engine-source ${loadedSource}`);
  engine.onmessage = (message) => {
    if (typeof message === "string") {
      postMessage(message);
    } else if (message && typeof message.data === "string") {
      postMessage(message.data);
    }
  };

  onmessage = (event) => {
    engine.postMessage(event.data);
  };
}
