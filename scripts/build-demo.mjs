import "./photo-runtime.mjs";
import { mkdtempSync, copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const root = mkdtempSync(join(tmpdir(), "voyara-demo-"));
const copy = (from, to = from) => copyFileSync(from, join(root, to));
for (const name of ["index.html", "style.css", "demo.js"])
  copy("portfolio/" + name, name);
copy("public/travel/1493976040374-85c8e12f0c0e.jpg", "kyoto.jpg");
copy("public/travel/1502602898657-3e91760cbb34.jpg", "paris.jpg");
copy("public/travel/1537996194471-e657df975ab4.jpg", "bali.jpg");
mkdirSync(join(root, "classifier/runtime"), { recursive: true });
for (const name of [
  "LICENSE.txt",
  "NOTICE.txt",
  "ORT-LICENSE.txt",
  "disaster.onnx",
  "worker.mjs",
  "runtime/ort.wasm.min.mjs",
  "runtime/ort-wasm-simd-threaded.mjs",
  "runtime/ort-wasm-simd-threaded.wasm",
])
  copy("public/classifier/" + name, "classifier/" + name);
console.log(root);
