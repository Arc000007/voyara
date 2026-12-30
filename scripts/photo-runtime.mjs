import { copyFileSync, mkdirSync } from "node:fs";
const target = "public/classifier/runtime/";
mkdirSync(target, { recursive: true });
for (const file of [
  "ort.wasm.min.mjs",
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
])
  copyFileSync("node_modules/onnxruntime-web/dist/" + file, target + file);
