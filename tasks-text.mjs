import { vocabulary, projection } from "./tasks-vectors.mjs";

const rows = new Map(vocabulary.map((token, i) => [token, projection[i]]));
export function embed(sentence) {
  const v = new Float32Array(10);
  for (const word of sentence.toLowerCase().split(/\s+/)) {
    const row = rows.get(word);
    if (row) for (let j = 0; j < 10; j++) v[j] += row[j];
  }
  const norm = Math.hypot(...v);
  if (norm) for (let j = 0; j < v.length; j++) v[j] /= norm;
  return v;
}

export async function textRate(signal, progress) {
  const phrases = Array.from({ length: 512 }, (_, i) =>
    Array.from(
      { length: 12 },
      (_, k) => vocabulary[(i * 7 + k * 13) % vocabulary.length],
    ).join(" "),
  );
  const passes = [];
  for (let pass = 0; pass < 4; pass++) {
    signal.throwIfAborted();
    progress(
      (8 + pass) / 12,
      "Text embeddings · " + (pass ? "pass " + pass : "warm-up"),
    );
    await new Promise((r) => setTimeout(r, 10));
    const start = performance.now();
    let count = 0,
      sum = 0;
    do {
      for (const phrase of phrases) {
        const embedding = embed(phrase);
        sum += Math.abs(embedding[count % 10]);
        count++;
      }
    } while (performance.now() - start < 75);
    if (!(sum > 0)) throw Error("Text embedding verification failed.");
    if (pass) passes.push((1000 * count) / (performance.now() - start));
  }
  return passes;
}
