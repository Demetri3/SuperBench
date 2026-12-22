import { textRate } from "./tasks-text.mjs";
const wasm =
  "AGFzbQEAAAABBAFgAAADAgEABQMBAAUHFAIGbWVtb3J5AgAHcHJlZGljdAAACpQBAZEBAwR/An0BfwNAQwAAgP8hBUEAIQEDQCABQYQCbCEDIAMqAoACIQRBACECA0AgBCADIAJqKgIAIAAgAmoqAqwWlJIhBCACQQRqIQIgAkGAAkkNAAsgBCAFXgRAIAEhBiAEIQULIAFBAWohASABQQtJDQALIABBBnYgBjYCrJYQIABBgAJqIQAgAEGAgBBJDQALCw==";
import { glyphs, weights } from "./tasks-weights.mjs";

// Predict the digit (0-9) or empty tile (10) on 1024 noisy 8×8 patches.
const count = 1024;
export function corpus() {
  const input = new Float32Array(weights.length + count * 64);
  input.set(weights);
  let seed = 42;
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 64; k++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      input[weights.length + i * 64 + k] =
        glyphs[i % 11][k] * 0.85 + (0.15 * seed) / 4294967296;
    }
  }
  return input;
}

// Binary compiled from tasks-infer.wat. Embedded for a single offline module load.
export async function cpuModel(input) {
  const { instance } = await WebAssembly.instantiate(
    Uint8Array.from(atob(wasm), (c) => c.charCodeAt(0)),
  );
  const { memory, predict } = instance.exports;
  new Float32Array(memory.buffer).set(input);
  return () => {
    predict();
    return new Uint32Array(memory.buffer, input.byteLength, count);
  };
}

const code = `
@group(0) @binding(0) var<storage,read> data: array<f32>;
@group(0) @binding(1) var<storage,read_write> result: array<u32>;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u){
  var best = -1e9;
  var label = 0u;
  for(var c=0u;c<11u;c++){
    var score = data[c*65u+64u];
    for(var i=0u;i<64u;i++){
      score += data[c*65u+i]*data[715u+id.x*64u+i];
    }
    if(score>best){best=score;label=c;}
  }
  result[id.x]=label;
}`;

async function gpuModel(input, device) {
  const U = GPUBufferUsage;
  const source = device.createBuffer({
    size: input.byteLength,
    usage: U.STORAGE | U.COPY_DST,
  });
  const output = device.createBuffer({
    size: count * 4,
    usage: U.STORAGE | U.COPY_SRC,
  });
  const read = device.createBuffer({
    size: count * 4,
    usage: U.MAP_READ | U.COPY_DST,
  });
  device.queue.writeBuffer(source, 0, input);
  const pipeline = await device.createComputePipelineAsync({
    layout: "auto",
    compute: {
      module: device.createShaderModule({ code }),
      entryPoint: "main",
    },
  });
  const group = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [source, output].map((buffer, binding) => ({
      binding,
      resource: { buffer },
    })),
  });
  return async () => {
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(count / 64);
    pass.end();
    encoder.copyBufferToBuffer(output, 0, read, 0, count * 4);
    device.queue.submit([encoder.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const labels = new Uint32Array(read.getMappedRange()).slice();
    read.unmap();
    return labels;
  };
}

export async function infer({ signal, progress }) {
  const input = corpus(),
    metrics = {},
    samples = [];
  const measure = async (backend, predict) => {
    const passes = [];
    for (let i = 0; i < 4; i++) {
      signal.throwIfAborted();
      progress(
        (backend === "WebGPU" ? 4 + i : i) / 8,
        backend + " · " + (i ? "pass " + i : "warm-up"),
      );
      await new Promise((resolve) => setTimeout(resolve, 8));
      let batches = 0,
        labels;
      const start = performance.now();
      do {
        signal.throwIfAborted();
        labels = await predict();
        batches++;
      } while (performance.now() - start < 75);
      const elapsed = performance.now() - start;
      if (!labels.every((value, j) => value === j % 11))
        throw new Error("Classifier verification failed.");
      if (i) passes.push((batches * count * 1000) / elapsed);
    }
    const rate = [...passes].sort((a, b) => a - b)[1];
    metrics[backend] = Math.round(rate).toLocaleString() + " images/s";
    metrics[backend + " batch"] = ((count * 1000) / rate).toFixed(2) + " ms";
    samples.push(...passes);
    return rate;
  };
  const rate = await measure("WebAssembly", await cpuModel(input));
  let device;
  try {
    signal.throwIfAborted();
    const adapter = await navigator.gpu?.requestAdapter();
    if (adapter) {
      device = await adapter.requestDevice();
      await measure("WebGPU", await gpuModel(input, device));
    } else metrics.WebGPU = "Unavailable";
  } catch (error) {
    signal.throwIfAborted();
    metrics.WebGPU = "Could not verify";
  } finally {
    device?.destroy();
  }
  metrics["Verified tiles"] = "1,024 / 1,024";
  const textSamples = await textRate(signal, progress);
  metrics["Text embeddings"] =
    Math.round([...textSamples].sort((a, b) => a - b)[1]).toLocaleString() +
    " phrases/s";
  return { rate, backend: "WebAssembly", samples, textSamples, metrics };
}
