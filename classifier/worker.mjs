import * as ort from "./runtime/ort.wasm.min.mjs";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("./runtime/", import.meta.url).href;
self.onmessage = async ({ data: file }) => {
  try {
    const bitmap = await createImageBitmap(file);
    const side = (Math.min(bitmap.width, bitmap.height) * 224) / 256;
    const canvas = new OffscreenCanvas(224, 224);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      224,
      224,
    );
    bitmap.close();
    const pixels = ctx.getImageData(0, 0, 224, 224).data;
    const n = 224 * 224;
    const image = new Float32Array(3 * n);
    const mean = [0.485, 0.456, 0.406],
      std = [0.229, 0.224, 0.225];
    let visible = 0,
      sum = 0,
      squared = 0;
    for (let i = 0; i < n; i++) {
      const j = i * 4;
      const light = (pixels[j] + pixels[j + 1] + pixels[j + 2]) / 3;
      sum += light;
      squared += light * light;
      if (pixels[j + 3] > 240 && light > 30 && light < 225) visible++;
      for (let c = 0; c < 3; c++)
        image[c * n + i] = (pixels[j + c] / 255 - mean[c]) / std[c];
    }
    if (side < 112 || visible < n / 4 || squared / n - (sum / n) ** 2 < 144) {
      self.postMessage("Insufficient image detail.");
      return;
    }
    const model = await ort.InferenceSession.create(
      new URL("./disaster.onnx", import.meta.url).href,
      { executionProviders: ["wasm"] },
    );
    const { scores } = await model.run({
      image: new ort.Tensor("float32", image, [1, 3, 224, 224]),
    });
    const logits = Array.from(scores.data);
    if (logits.length !== 4 || !logits.every(Number.isFinite)) throw Error();
    const peak = Math.max(...logits);
    const weight = 1 / logits.reduce((s, x) => s + Math.exp(x - peak), 0);
    const label = ["cyclone", "earthquake", "flood", "wildfire"][
      logits.indexOf(peak)
    ];
    self.postMessage(
      weight >= 0.95
        ? "Possible visual match · " + label
        : "Inconclusive visual match.",
    );
  } catch {
    self.postMessage("Photo classification unavailable.");
  }
};
