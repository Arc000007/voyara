import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
if (
  createHash("sha256")
    .update(readFileSync("public/classifier/disaster.onnx"))
    .digest("hex") !==
  "dada3d50d672df3aa4f0221434f4f7bc4155b78e5fae3736dfc313e19d4f616c"
)
  throw Error("Unexpected photo model. Verify the checkpoint and class order.");
const target = "public/classifier/runtime/";
mkdirSync(target, { recursive: true });
for (const file of [
  "ort.wasm.min.mjs",
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
])
  copyFileSync("node_modules/onnxruntime-web/dist/" + file, target + file);
