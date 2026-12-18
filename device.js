// Optional local inspection. Never run at import time or use these hints to score.
function read(probe) {
  try {
    return probe();
  } catch {
    // A privacy setting can deny one API without affecting the others.
    return undefined;
  }
}

function browserName(ua) {
  // Only report the product and major version. Match Chromium derivatives first.
  const agents = [
    [/Edg(?:e|A|iOS)?\/(\d+)/, "Edge"],
    [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
    [/OPR\/(\d+)/, "Opera"],
    [/(?:Firefox|FxiOS)\/(\d+)/, "Firefox"],
    [/; wv\).*Chrome\/(\d+)/, "Android WebView"],
    [/(?:Chrome|CriOS)\/(\d+)/, "Chrome"],
    [/Version\/(\d+).*Safari\//, "Safari"],
  ];
  for (const [pattern, name] of agents) {
    const match = ua.match(pattern);
    if (match) return name + " " + match[1];
  }
}

// Request a model only on Android. Never infer a CPU, physical memory or
// driver from a model string. Policy may suppress either of these hints.
async function platformHints(data, keys) {
  if (!keys.length || !data?.getHighEntropyValues) return {};
  let timeout;
  try {
    return (
      (await Promise.race([
        data.getHighEntropyValues(keys),
        new Promise((resolve) => {
          timeout = setTimeout(resolve, 650);
        }),
      ])) || {}
    );
  } catch {
    return {};
  } finally {
    clearTimeout(timeout);
  }
}

async function identify(nav, add) {
  const ua = read(() => nav.userAgent) || "";
  const data = read(() => nav.userAgentData);
  const platform = read(() => data?.platform) || "";
  const family = platform + " " + ua;
  add("browser", browserName(ua));
  // iPadOS may request desktop content and report a Macintosh user agent.
  if (
    /iPad/.test(family) ||
    (/Macintosh/.test(ua) && read(() => nav.maxTouchPoints) > 1)
  ) {
    add("os", "iPadOS", "Estimated");
    return "Tablet";
  }
  if (/iPhone|iPod|\biOS\b/.test(family)) {
    add("os", "iOS");
    return "Smartphone";
  }
  if (/Android/.test(family)) {
    const { model, platformVersion } = await platformHints(data, [
      "model",
      "platformVersion",
    ]);
    const major = platformVersion?.match(/^[1-9]\d*/)?.[0];
    add("os", major ? "Android " + major : "Android");
    if (model && !/^(K|unknown|generic)$/i.test(model)) add("model", model);
    if (/Android TV|SmartTV|AFT\w+/i.test(ua)) return "Other";
    return (read(() => data?.mobile) ?? /Mobile/.test(ua))
      ? "Smartphone"
      : "Tablet";
  }
  if (/Windows/.test(family)) {
    // Windows 10 and 11 both report Windows NT 10.0 in the UA.
    // https://learn.microsoft.com/microsoft-edge/web-platform/how-to-detect-win11
    const { platformVersion } = await platformHints(data, ["platformVersion"]);
    const version = parseInt(platformVersion, 10);
    if (version >= 1)
      add("os", version >= 13 ? "Windows 11" : "Windows 10", "Estimated");
    else add("os", "Windows");
  } else if (/CrOS|Chrome OS/.test(family)) add("os", "ChromeOS");
  else if (/Macintosh|Mac OS X|macOS/.test(family)) add("os", "macOS");
  else if (/Linux/.test(family)) add("os", "Linux");
  else return undefined;
  // A suggested comparison group only. A browser cannot distinguish a laptop.
  return "Desktop PC";
}

function graphics(doc) {
  const canvas = doc.createElement("canvas");
  const gl =
    read(() => canvas.getContext("webgl2")) || canvas.getContext("webgl");
  if (!gl) return;
  try {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const raw = ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    if (!raw) return;
    const software = raw.match(
      /SwiftShader|llvmpipe|softpipe|Microsoft Basic Render Driver/i,
    );
    if (software) return software[0] + " (software)";
    // Keep the renderer name, dropping ANGLE wrappers, PCI IDs and API strings.
    return raw
      .replace(/^ANGLE \([^,]+,\s*/i, "")
      .replace(/^ANGLE Metal Renderer:\s*/i, "")
      .replace(/\s*\(0x[\da-f]+\)/gi, "")
      .replace(/,.*|\s+(?:Direct3D|OpenGL|D3D\d).*/i, "");
  } finally {
    read(() => gl.getExtension("WEBGL_lose_context")?.loseContext());
  }
}

// Approximate visible browser cadence, not the physical panel limit. Ignore
// isolated dropped frames, and omit unstable, background or too-short samples.
function refreshRate(env) {
  if (!env.requestAnimationFrame || env.document?.hidden) return;
  return new Promise((resolve) => {
    const times = [];
    let frame;
    const timeout = setTimeout(() => done(), 950);
    function done(value) {
      clearTimeout(timeout);
      read(() => env.cancelAnimationFrame(frame));
      resolve(value);
    }
    function sample(time) {
      if (env.document?.hidden) return done();
      times.push(time);
      if (times.length < 22) {
        frame = env.requestAnimationFrame(sample);
        return;
      }
      const intervals = times
        .slice(3)
        .map((t, i) => t - times[i + 2])
        .sort((a, b) => a - b);
      const median = intervals[Math.floor(intervals.length / 2)];
      const stable = intervals.filter(
        (ms) => Math.abs(ms - median) <= median * 0.12,
      );
      if (stable.length < 15 || median < 1 || median > 50) return done();
      const hz = Math.round(
        (1000 * stable.length) / stable.reduce((a, b) => a + b),
      );
      done(hz + " Hz");
    }
    frame = env.requestAnimationFrame(sample);
  });
}

export async function scanDevice(env = globalThis) {
  const specs = {};
  function add(key, raw, source = "Browser-reported") {
    const value = String(raw ?? "")
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .trim()
      .slice(0, 90);
    if (value) specs[key] = { value, source };
  }
  const nav = read(() => env.navigator);
  const threads = read(() => nav.hardwareConcurrency);
  if (Number.isInteger(threads) && threads > 0) add("threads", threads);
  const memory = read(() => nav.deviceMemory);
  if (Number.isFinite(memory) && memory > 0)
    add("ram", "≈ " + memory + " GiB", "Estimated");
  const width = read(() => env.screen.width);
  const height = read(() => env.screen.height);
  if (width > 0 && height > 0)
    add("display", width + " × " + height + " CSS px");
  add(
    "gpu",
    read(() => graphics(env.document)),
  );
  const [category, refresh] = await Promise.all([
    identify(nav, add).catch(() => undefined),
    Promise.resolve(refreshRate(env)).catch(() => undefined),
  ]);
  add("refresh", refresh, "Estimated");
  return { category, specs };
}
