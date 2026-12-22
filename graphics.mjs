// Neon Pass v1. Trace a perspective ray through a sequence of luminous
// portals, folding the ray across the road plane for its wet reflection.
// Keep arithmetic identical across APIs by sharing the shader body.
const pass = `
  vec2 uv = (2.0 * pixel - res) / res.y;
  float bank = 0.052 * sin(t * 1.6);
  vec2 ray = vec2(uv.x - uv.y * bank, uv.y + uv.x * bank + 0.08);
  float cx = sin(t * 0.8) * 0.8;
  float height = 1.25 + 0.13 * cos(t * 1.6);
  float ground = max(0.001, -ray.y);
  float z = height / ground;
  float ripple = sin(z * 33.0 + sin(ray.x * 90.0)) * 0.006;
  float mirror = 1.0 - step(0.0, ray.y);
  vec2 sky = vec2(ray.x, abs(ray.y) + ripple * mirror);
  vec3 amber = vec3(1.0, 0.31, 0.09);
  vec3 ice = vec3(0.07, 0.86, 1.0);
  vec3 pink = vec3(1.0, 0.10, 0.48);
  vec3 navy = vec3(0.026, 0.025, 0.115);
  vec3 col = mix(vec3(0.48, 0.20, 0.43), navy, smoothstep(0.0, 0.85, sky.y));
  float sun = length(sky - vec2(0.18, 0.19));
  col += amber * exp(-5.5 * sun);
  float bands = smoothstep(0.12, 0.15, fract(sky.y * 34.0) + sky.y * 0.6);
  col = mix(col, mix(pink, vec3(1.0, 0.98, 0.62), sky.y * 2.7), bands * (1.0 - smoothstep(0.248, 0.25, sun)));
  float rangeX = ray.x + cx * 0.01;
  float mountain = 0.065 + abs(rangeX) * 0.13 + 0.054 * sin(rangeX * 14.0) + 0.028 * sin(rangeX * 35.0) + 0.012 * sin(rangeX * 98.0);
  col = mix(navy + pink * sky.y * 0.35, col, smoothstep(mountain, mountain + 0.003, sky.y));
  col += vec3(0.46, 0.16, 0.26) * exp(-sky.y * 12.0);
  for (int i = 7; i >= 0; i = i - 1) {
    float d = (float(i) + 1.0 - fract(t * 2.0)) * 5.0;
    float x = abs(cx + ray.x * d);
    float y = height + ray.y * d + mirror * (2.0 * max(0.0, -height - ray.y * d) + ripple * d);
    float edge = max(max(x - 3.7, y - 5.2), (x + y - 7.3) * 0.707);
    float haze = exp(-0.038 * d);
    float trim = abs(edge);
    vec3 lamp = mix(ice, pink, smoothstep(2.3, 5.0, y));
    col = mix(col, navy * 0.45, haze * (1.0 - smoothstep(0.22, 0.22 + 0.006 * d, trim)));
    col += lamp * haze * (1.55 * exp(-trim * 24.0) + 0.30 * exp(-trim * 3.3));
    float beacon = length(vec2(x - 2.95, y - 0.26));
    col += amber * haze * 2.0 * exp(-beacon * 8.0);
  }
  float road = abs(cx + z * ray.x);
  float lane = abs(road - 2.5);
  float center = step(0.49, fract((z + t * 10.0) / 4.0)) * exp(-road * 23.0);
  vec3 lines = ice * exp(-lane * 20.0) + amber * center;
  float seam = abs(fract((z + t * 10.0) / 5.0) - 0.5);
  lines += pink * 0.23 * exp(-seam * 65.0);
  col = mix(col, col * 0.52 + navy * 0.3 + lines * exp(-z * 0.05), mirror);
  col *= 1.0 - 0.096 * dot(uv, uv);
`;

const vertex = `vec2 p = vec2(float((idx << 1) & 2), float(idx & 2));`;

function webgl(surface) {
  const gl = surface.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl)
    throw Error("WebGL 2 is unavailable. Try another browser or run Core.");
  const dispose = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
  try {
    const pipeline = gl.createProgram();
    function add(kind, body) {
      const shader = gl.createShader(kind);
      gl.shaderSource(
        shader,
        "#version 300 es\nprecision highp float;\n" + body,
      );
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(pipeline, shader);
      gl.deleteShader(shader);
    }
    add(
      gl.VERTEX_SHADER,
      `void main() {
      int idx = gl_VertexID;
      ${vertex}
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    }`,
    );
    add(
      gl.FRAGMENT_SHADER,
      `uniform float t;
      uniform vec2 res;
      out vec4 color;
      void main() {
        vec2 pixel = gl_FragCoord.xy;
        ${pass}
        color = vec4(col, 1.0);
      }`,
    );
    gl.linkProgram(pipeline);
    if (!gl.getProgramParameter(pipeline, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(pipeline));
    gl.useProgram(pipeline);
    gl.uniform2f(
      gl.getUniformLocation(pipeline, "res"),
      surface.width,
      surface.height,
    );
    const time = gl.getUniformLocation(pipeline, "t");
    const pixel = new Uint8Array(4);
    return {
      backend: "WebGL 2",
      dispose,
      draw(t) {
        gl.uniform1f(time, t);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
          throw Error("Graphics context lost. Retry the run.");
      },
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

function wgsl(source) {
  return source
    .replace(/\b(float|int|vec2|vec3) (\w+) =/g, "var $2: $1 =")
    .replaceAll("vec2", "vec2f")
    .replaceAll("vec3", "vec3f")
    .replace(/\bfloat\b/g, "f32")
    .replace(/\bint\b/g, "i32");
}

async function webgpu(surface) {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter) throw Error("WebGPU adapter unavailable.");
  const device = await adapter.requestDevice();
  const ctx = surface.getContext("webgpu");
  const dispose = () => {
    ctx?.unconfigure();
    device.destroy();
  };
  try {
    const format = navigator.gpu.getPreferredCanvasFormat();
    ctx.configure({ device, format });
    const module = device.createShaderModule({
      code: `
      @group(0) @binding(0) var<uniform> params: vec4f;
      @vertex fn vert(@builtin(vertex_index) idx: u32) -> @builtin(position) vec4f {
        ${wgsl(vertex)}
        return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
      }
      @fragment fn frag(@builtin(position) pos: vec4f) -> @location(0) vec4f {
        let res = params.xy;
        let pixel = vec2f(pos.x, res.y - pos.y);
        let t = params.z;
        ${wgsl(pass)}
        return vec4f(col, 1.0);
      }`,
    });
    const pipeline = await device.createRenderPipelineAsync({
      layout: "auto",
      vertex: { module, entryPoint: "vert" },
      fragment: { module, entryPoint: "frag", targets: [{ format }] },
    });
    const buffer = device.createBuffer({
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer } }],
    });
    const data = new Float32Array([surface.width, surface.height, 0, 0]);
    let failed = false;
    device.lost.then(() => {
      failed = true;
    });
    device.onuncapturederror = () => {
      failed = true;
    };
    return {
      backend: "WebGPU",
      dispose,
      draw(t) {
        if (failed) throw Error("WebGPU device lost. Retry with WebGL 2.");
        data[2] = t;
        device.queue.writeBuffer(buffer, 0, data);
        const encoder = device.createCommandEncoder();
        const render = encoder.beginRenderPass({
          colorAttachments: [
            {
              view: ctx.getCurrentTexture().createView(),
              loadOp: "clear",
              storeOp: "store",
              clearValue: [0, 0, 0, 1],
            },
          ],
        });
        render.setPipeline(pipeline);
        render.setBindGroup(0, group);
        render.draw(3);
        render.end();
        device.queue.submit([encoder.finish()]);
        return device.queue.onSubmittedWorkDone();
      },
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

const fps = (frames) =>
  (1000 * frames.length) / frames.reduce((a, b) => a + b, 0);
const speed = (value) => value.toFixed(1) + " FPS";

export function frameStats(frames, windows = []) {
  if (
    !frames.length ||
    frames.some((ms) => !Number.isFinite(ms) || ms < 0) ||
    !Number.isFinite(fps(frames))
  ) {
    throw Error("Frame timings were unavailable. Try again.");
  }
  const sorted = [...frames].sort((a, b) => b - a);
  const rate = fps(frames);
  const metrics = {
    Average: speed(rate),
    "1% low": speed(fps(sorted.slice(0, Math.ceil(sorted.length / 100)))),
    "Mean frame": (1000 / rate).toFixed(2) + " ms",
    Frames: String(frames.length),
  };
  if (windows.length) {
    const best = Math.max(...windows),
      worst = Math.min(...windows);
    metrics["Best window"] = speed(best);
    metrics["Worst window"] = speed(worst);
    metrics["Stability"] = ((100 * worst) / best).toFixed(1) + "%";
    metrics["Performance loss"] = (100 * (1 - worst / best)).toFixed(1) + "%";
  }
  return { rate, metrics, samples: windows.length ? windows : frames };
}

export async function gaming({
  canvas,
  signal,
  progress = () => {},
  width = 960,
  minutes = 0,
  backend = "auto",
}) {
  if (
    ![640, 960, 1280].includes(width) ||
    ![0, 5, 10, 20].includes(minutes) ||
    !["auto", "webgpu", "webgl2"].includes(backend)
  )
    throw Error("Invalid graphics preset.");
  const check = () => {
    signal?.throwIfAborted();
    if (document.hidden) throw Error("Keep the tab visible and try again.");
  };
  check();
  canvas.width = width;
  canvas.height = (width * 9) / 16;
  const display = canvas.getContext("2d", { alpha: false });
  let surface;
  function fresh() {
    surface = document.createElement("canvas");
    surface.width = width;
    surface.height = canvas.height;
    return surface;
  }
  progress(0, "Preparing Neon Pass");
  // Never combine samples from different rendering paths.
  if (backend === "auto") {
    const attempted = performance.now();
    try {
      return await gaming({
        canvas,
        signal,
        progress,
        width,
        minutes,
        backend: "webgpu",
      });
    } catch (error) {
      check();
      if (minutes && performance.now()-attempted > 5000)
        throw Error("The graphics run was interrupted. Restart Stability with WebGL 2.");
      progress(0, "WebGPU interrupted · restarting with WebGL 2");
      return gaming({
        canvas,
        signal,
        progress,
        width,
        minutes,
        backend: "webgl2",
      });
    }
  }
  const renderer = backend === "webgpu" ? await webgpu(fresh()) : webgl(fresh());
  try {
    const frames = [],
      windows = [];
    const duration = minutes * 60000;
    const title = renderer.backend + " · " + width + " × " + canvas.height;
    progress(0, title + " · Warm-up");
    for (let i = 0; i < 5; i++) {
      check();
      await renderer.draw(i / 60);
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    const start = performance.now();
    let lastYield = start,
      lastUpdate = start,
      windowStart = 0;
    // Gaming always follows the same 120 camera positions. Stability runs
    // for wall time and groups sequential completed draws into 5 s windows.
    while (duration ? windows.length < duration / 5000 : frames.length < 120) {
      check();
      const before = performance.now();
      const queued = renderer.draw((frames.length % 900) / 60);
      // Snapshot a WebGPU texture before the browser presents and clears it.
      if (queued) {
        display.drawImage(surface, 0, 0);
        await queued;
      }
      const end = performance.now();
      frames.push(end - before);
      if (!queued) display.drawImage(surface, 0, 0);
      const elapsed = end - start;
      if (duration && elapsed >= (windows.length + 1) * 5000) {
        if (elapsed >= (windows.length + 2) * 5000)
          throw Error("Timing interrupted. Retry the stability test.");
        windows.push(fps(frames.slice(windowStart)));
        windowStart = frames.length;
      }
      if (end - lastUpdate >= 200) {
        const timing = duration
          ? Math.ceil(Math.max(0, duration - elapsed) / 1000) + " s left"
          : frames.length + " / 120";
        progress(
          duration ? Math.min(1, elapsed / duration) : frames.length / 120,
          title + " · " + timing + " · " + speed(fps(frames.slice(-30))),
        );
        lastUpdate = end;
      }
      if (end - lastYield > 14) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        lastYield = performance.now();
      }
    }
    check();
    const result = frameStats(frames, windows);
    if (minutes) result.metrics.Duration = minutes + " min";
    result.metrics["Renderer"] = renderer.backend;
    result.metrics["Resolution"] = width + " × " + canvas.height;
    progress(1, "Neon Pass complete");
    return { ...result, backend: renderer.backend };
  } finally {
    renderer.dispose();
  }
}
