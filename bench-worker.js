/* Fixed, versioned workloads. Every worker is created only after execution consent. */
let sink = 17;
const now = () => performance.now();
function integer(n) {
  let a = 17;
  for (let i = 0; i < n; i++) a = (Math.imul(a, 1664525) + 1013904223) | 0;
  return a;
}
function throughput(work) {
  return async () => {
    const start = now();
    let units = 0;
    do {
      units += await work();
    } while (now() - start < 70);
    return units / ((now() - start) / 1000);
  };
}
async function make(id, options) {
  if (id === "cpu-int-v1")
    return throughput(() => {
      sink = integer(1800000);
      return 1.8;
    });
  if (id === "cpu-wasm-v1") {
    const { instance } = await WebAssembly.instantiateStreaming(
      fetch("./integer.wasm"),
    );
    return throughput(() => {
      sink = instance.exports.run(1800000);
      return 1.8;
    });
  }
  if (id === "cpu-multi-v1")
    return async () => {
      let workers = [];
      try {
        const start = now();
        await Promise.all(
          [0, 1].map(
            () =>
              new Promise((resolve, reject) => {
                const w = new Worker("./bench-worker.js");
                workers.push(w);
                w.onmessage = (e) => resolve(e.data);
                w.onerror = reject;
                w.postMessage({ child: true });
              }),
          ),
        );
        return 3.6 / ((now() - start) / 1000);
      } finally {
        workers.forEach((w) => w.terminate());
      }
    };
  if (id === "cpu-float-v1")
    return throughput(() => {
      let x = 0.25;
      for (let i = 0; i < 600000; i++) x = Math.sqrt(x + 1.25);
      sink = x;
      return 0.6;
    });
  if (id === "cpu-matrix-v1") {
    const n = 64,
      a = Float32Array.from({ length: n * n }, (_, i) => (i % 31) / 32),
      b = new Float32Array(a),
      c = new Float32Array(a.length);
    return throughput(() => {
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          let v = 0;
          for (let k = 0; k < n; k++) v += a[i * n + k] * b[k * n + j];
          c[i * n + j] = v;
        }
      sink = c[13];
      return (n * n * n * 2) / 1e6;
    });
  }
  if (id === "cpu-physics-v1") {
    const a = new Float64Array(8192),
      v = new Float64Array(8192);
    return throughput(() => {
      for (let j = 0; j < 128; j++)
        for (let i = 0; i < a.length; i++) {
          v[i] += 0.00098;
          a[i] += v[i];
          if (a[i] >= 1) {
            a[i] = 1;
            v[i] *= -0.8;
          }
        }
      sink = a[8];
      return (128 * a.length) / 1e6;
    });
  }
  if (id === "cpu-crypto-v1") {
    const a = new Uint8Array(4194304);
    return throughput(async () => {
      const b = await crypto.subtle.digest("SHA-256", a);
      sink = new Uint8Array(b)[0];
      return a.length / 1e6;
    });
  }
  if (id === "cpu-zip-v1") {
    const bytes = Uint8Array.from({ length: 1048576 }, (_, i) => i % 127);
    return throughput(async () => {
      const zipped = new Blob([bytes])
        .stream()
        .pipeThrough(new CompressionStream("gzip"))
        .pipeThrough(new DecompressionStream("gzip"));
      const out = await new Response(zipped).arrayBuffer();
      if (out.byteLength !== bytes.length)
        throw Error("Compression validation failed.");
      return bytes.length / 1e6;
    });
  }
  if (id === "mem-allocate-v1")
    return throughput(() => {
      const a = new Uint8Array(1048576);
      for (let i = 0; i < a.length; i += 4096) a[i] = 31;
      sink = a[0];
      return a.length / 1e6;
    });
  if (id === "mem-stream-v1") {
    const a = new Uint32Array(4194304).fill(31);
    return throughput(() => {
      let sum = 0;
      for (let i = 0; i < a.length; i++) sum = (sum + a[i]) | 0;
      sink = sum;
      return a.byteLength / 1e9;
    });
  }
  if (id === "mem-copy-v1") {
    const a = new Uint8Array(16777216).fill(137),
      b = new Uint8Array(a.length);
    return throughput(() => {
      for (let i = 0; i < 16; i++) b.set(a);
      sink = b[27];
      return (a.length * 16) / 1e9;
    });
  }
  if (id === "mem-random-v1") {
    const count = 262144,
      a = new Uint32Array(count);
    let indexes = Array.from({ length: count }, (_, i) => i),
      seed = 13;
    for (let i = count - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      let j = seed % (i + 1);
      [indexes[i], indexes[j]] = [indexes[j], indexes[i]];
    }
    for (let i = 0; i < count; i++) a[indexes[i]] = indexes[(i + 1) % count];
    let cur = 0;
    return throughput(() => {
      for (let i = 0; i < count; i++) cur = a[cur];
      sink = cur;
      return count / 1e6;
    });
  }
  if (id === "gpu-webgl-v1") {
    const gl = new OffscreenCanvas(640, 360).getContext("webgl2", {
      antialias: false,
    });
    if (!gl) throw Error("WebGL 2 is unavailable on this browser.");
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw Error("Graphics shader compilation failed.");
      return s;
    };
    const vert = compile(
      gl.VERTEX_SHADER,
      "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}",
    );
    const frag = compile(
      gl.FRAGMENT_SHADER,
      "#version 300 es\nprecision highp float;uniform float frame;out vec4 color;void main(){vec2 p=gl_FragCoord.xy/vec2(640.,360.);float x=0.0;for(int i=0;i<32;i++){x+=sin(p.x*float(i)+frame*.012)*cos(p.y*float(i)+x*.1);}color=vec4(fract(abs(x)*vec3(.12,.3,.42)),1.);}",
    );
    const prog = gl.createProgram();
    gl.attachShader(prog, vert);
    gl.attachShader(prog, frag);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
      throw Error("Graphics program unavailable.");
    gl.useProgram(prog);
    const frame = gl.getUniformLocation(prog, "frame"),
      pixel = new Uint8Array(4);
    return async () => {
      const start = now(),
        times = [];
      for (let i = 0; i < 32; i++) {
        const t = now();
        gl.uniform1f(frame, i);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        times.push(now() - t);
      }
      if (gl.isContextLost()) throw Error("Graphics context interrupted.");
      options.frames.push(...times);
      return 32 / ((now() - start) / 1000);
    };
  }
  if (id === "gpu-webgpu-v1") {
    const adapter = await navigator.gpu?.requestAdapter();
    if (!adapter)
      throw Error(
        "WebGPU is unavailable. Choose the separate WebGL 2 workload.",
      );
    const device = await adapter.requestDevice(),
      bytes = 262144 * 4,
      buf = device.createBuffer({
        size: bytes,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
      }),
      read = device.createBuffer({
        size: 4,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
      });
    const module = device.createShaderModule({
      code: "@group(0) @binding(0) var<storage,read_write> a:array<u32>; @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3<u32>){var x=id.x; for(var i=0u;i<128u;i++){x=x*1664525u+1013904223u;}a[id.x]=x;}",
    });
    const pipe = await device.createComputePipelineAsync({
        layout: "auto",
        compute: { module, entryPoint: "main" },
      }),
      group = device.createBindGroup({
        layout: pipe.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer: buf } }],
      });
    return async () => {
      const start = now(),
        enc = device.createCommandEncoder(),
        p = enc.beginComputePass();
      p.setPipeline(pipe);
      p.setBindGroup(0, group);
      p.dispatchWorkgroups(4096);
      p.end();
      enc.copyBufferToBuffer(buf, 0, read, 0, 4);
      device.queue.submit([enc.finish()]);
      await read.mapAsync(GPUMapMode.READ);
      sink = new Uint32Array(read.getMappedRange())[0];
      read.unmap();
      return (262144 * 128) / 1e6 / ((now() - start) / 1000);
    };
  }
  if (id === "storage-random-v1") {
    const root = await navigator.storage.getDirectory(),
      f = await root.getFileHandle(options.file, { create: true }),
      w = await f.createWritable();
    await w.write(new Uint8Array(4194304).fill(7));
    await w.close();
    const file = await f.getFile();
    return async () => {
      const t = now();
      for (let i = 0; i < 64; i++) {
        const offset = ((i * 491 + 37) % 1024) * 4096;
        const buf = await file.slice(offset, offset + 4096).arrayBuffer();
        sink = new Uint8Array(buf)[0];
      }
      return 64 / ((now() - t) / 1000);
    };
  }
  if (id === "storage-opfs-v1") {
    const root = await navigator.storage.getDirectory();
    const f = await root.getFileHandle(options.file, { create: true }),
      bytes = new Uint8Array(4194304).fill(31);
    return async () => {
      const t = now(),
        w = await f.createWritable();
      await w.write(bytes);
      await w.close();
      const read = await (await f.getFile()).arrayBuffer();
      if (read.byteLength !== bytes.length)
        throw Error("Temporary file validation failed.");
      return (bytes.length * 2) / 1e6 / ((now() - t) / 1000);
    };
  }
  if (id === "network-latency-v1")
    return async () => {
      const t = now();
      for (let i = 0; i < 5; i++) {
        const start = now(),
          r = await fetch("/api/v1/network/ping", { cache: "no-store" });
        if (!r.ok) throw Error("Endpoint unavailable.");
        await r.json();
        options.frames.push(now() - start);
      }
      return 5 / ((now() - t) / 1000);
    };
  if (id.startsWith("network-")) {
    return async () => {
      const up = id === "network-up-v1",
        t = now();
      const r = await fetch(
        up ? "/api/v1/network/upload-test" : "/api/v1/network/download-test",
        {
          method: up ? "POST" : "GET",
          body: up ? new Uint8Array(1048576) : undefined,
          headers: { "X-SuperBench-Client": "1" },
          cache: "no-store",
        },
      );
      if (!r.ok) throw Error("Network endpoint unavailable.");
      if (up) {
        if ((await r.json()).received !== 1048576)
          throw Error("Upload incomplete.");
      } else if ((await r.arrayBuffer()).byteLength !== 1048576)
        throw Error("Download incomplete.");
      return 1.048576 / ((now() - t) / 1000);
    };
  }
  throw Error("Workload not supported.");
}
self.onmessage = async ({ data }) => {
  if (data.child) {
    self.postMessage(integer(1800000));
    return;
  }
  const started = now(),
    options = { file: data.file, frames: [] };
  try {
    const test = await make(data.id, options);
    await test();
    options.frames = [];
    const passes = [];
    for (let i = 0; i < data.passes; i++) {
      const value = await test();
      if (!Number.isFinite(value) || value <= 0)
        throw Error("Invalid measurement. Retry with the page visible.");
      passes.push(value);
      self.postMessage({ progress: i + 1 });
    }
    self.postMessage({
      result: {
        version_id: data.id,
        passes,
        frames: options.frames,
        duration_ms: now() - started,
        checksum: sink,
      },
    });
  } catch (e) {
    self.postMessage({
      error: e.message || "This workload is unavailable in this browser.",
    });
  }
};
