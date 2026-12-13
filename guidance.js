// Only use explicitly supplied details. All rules run locally.
export const platforms = {
  win11: [
    "Windows 11",
    "Task Manager → Performance",
    "Settings → System → Display → Advanced display",
    "Reliability Monitor (search for “View reliability history”)",
    "Settings → System → Power & battery",
  ],
  win10: [
    "Windows 10",
    "Task Manager → Performance",
    "Settings → System → Display → Advanced display settings",
    "Reliability Monitor (search for “View reliability history”)",
    "Settings → System → Power & sleep",
  ],
  linux: [
    "Linux",
    "your system monitor and GPU vendor’s utilization panel",
    "your desktop’s display settings",
    "the system journal around the failure time",
    "your desktop’s power settings",
  ],
  mac: [
    "macOS",
    "Activity Monitor and Window → GPU History",
    "System Settings → Displays",
    "Console → Crash Reports",
    "System Settings → Battery or Energy",
  ],
  android: [
    "Android",
    "the device’s built-in game dashboard, if available",
    "Settings → Display",
    "the app’s crash history, if available",
    "Settings → Battery",
  ],
  ios: [
    "iOS / iPadOS",
    "the app’s performance overlay, if available",
    "Settings → Accessibility → Motion on ProMotion devices",
    "Settings → Privacy & Security → Analytics & Improvements → Analytics Data",
    "Settings → Battery",
  ],
  other: [
    "Other OS",
    "the system performance monitor",
    "display settings",
    "the operating system’s event log",
    "power settings",
  ],
};

export function detectPlatform(raw = "") {
  const os = raw.trim().toLowerCase();
  if (/android/.test(os)) return "android";
  if (/iphone|ipad|\bios\b/.test(os)) return "ios";
  if (/mac ?os|os x/.test(os)) return "mac";
  if (/linux|ubuntu|debian|fedora|mint|steamos|manjaro|arch\b/.test(os))
    return "linux";
  const windows = os.match(/^win(?:dows)?\s*(10|11)\b/);
  return windows ? "win" + windows[1] : "";
}
export function capacity(field) {
  if (!field || field.source === "Estimated") return null;
  const match = field.value.match(
    /^([1-9]\d{0,3})\s*(?:gi?b)?(?:\s+ddr\d.*)?$/i,
  );
  return match ? +match[1] : null;
}
function frameBudget(target) {
  return (1000 / target).toFixed(2) + " ms";
}
export function buildPlan(a, device = {}) {
  const [os, monitor, display, logs, power] = platforms[a.os];
  const cpu = device.cpu?.value || "CPU";
  const gpu = device.gpu?.value || "GPU";
  const ram = capacity(device.ram);
  const portable = ["laptop", "handheld"].includes(a.device);
  const win = a.os.startsWith("win");
  const game = a.app === "game";
  const video = a.app === "video";
  const viewport = a.app === "3d";
  const mobile = ["ios", "android"].includes(a.os);
  const driver = device.driver?.value;
  const refresh = device.refresh?.value;
  const steps = [];
  const add = (title, body, verify) => steps.push({ title, body, verify });
  const target = Number(a.target);
  const summary = [
    os,
    a.device,
    {
      game: "Gaming",
      video: "Video editing",
      "3d": "3D viewport",
      general: "Everyday apps",
    }[a.app],
    device.cpu?.value,
    device.gpu?.value,
    ram && ram + " GB",
    refresh &&
      refresh + (device.refresh.source === "Estimated" ? " (estimated)" : ""),
  ]
    .filter(Boolean)
    .join("  ·  ");
  const safety = a.stability === "shutdown" || a.stability === "crash";
  if (safety) {
    const shutdown = a.stability === "shutdown";
    add(
      shutdown ? "Stop load testing" : "Resolve the crashes first",
      shutdown
        ? "Unexpected power loss, restarts or heat warnings can indicate a power or cooling fault. Save your work, stop heavy tasks and let the device cool. If you notice battery swelling or a burning smell, switch off and seek service immediately."
        : "Save your work. Record which app froze and when. Avoid longer benchmark loops until ordinary use is stable. A frame cap cannot fix a crashing application.",
      "Check " +
        logs +
        " for events at the same time. Keep logs private. Repeated failures warrant support from your device maker.",
    );
    add(
      "Check the last known stable setup",
      "Note recent app, system or graphics updates" +
        (driver ? " including driver " + driver : "") +
        ". " +
        (shutdown
          ? "Ask the manufacturer to check the power supply and cooling before retesting."
          : "If a new plug-in or mod preceded the crashes, disable only that addition using its app settings."),
      shutdown
        ? "Resume only after the fault has been resolved."
        : "If that changes nothing, restore the plug-in. If multiple apps fail, get system support before tuning.",
    );
    return { summary, steps, safety };
  }
  if (a.stability === "fade" || a.symptom === "warm") {
    add(
      "Check for heat or power limits",
      "Performance falling over time can reflect heat, a changing power budget or growing memory use. " +
        (portable
          ? "Keep vents clear and use a hard, flat surface. Avoid charging a hot device."
          : "Check that exterior vents have space for airflow.") +
        " Observe " +
        power +
        " for a power mode change.",
      "Compare the first and last minutes of ordinary use in " +
        monitor +
        ". Stop at any heat warning. Restore your previous power mode after testing.",
    );
  }
  if (a.symptom === "network")
    add(
      "Separate network lag from frame drops",
      "Compare a local replay or offline task with the same online workload. Watch frame times alongside in-app latency and packet loss.",
      "If only remote actions jump while frames are even, pause other transfers briefly and repeat. Resume them afterwards. Graphics quality changes are unlikely to fix network jitter.",
    );
  if (a.symptom === "first")
    add(
      game ? "Check first-run shader stutter" : "Check cold caches",
      "Repeat the same " +
        (game
          ? "route after the game’s shader preparation has finished"
          : "project or file once it has loaded") +
        ". Hitches limited to the first pass can be compilation or asset loading.",
      "Keep caches intact. Compare warm passes separately, especially after an update. Persistent spikes in the same place suggest another cause.",
    );
  if (a.stability === "update") {
    const path = win
      ? "Settings → " +
        (a.os === "win10" ? "Update & Security → " : "") +
        "Windows Update → " +
        (a.os === "win10" ? "View update history" : "Update history")
      : a.os === "linux"
        ? "your package manager’s history for kernel, Mesa or vendor driver changes"
        : "your system and app release notes";
    add(
      "Isolate the recent change",
      "Check " +
        path +
        (driver ? ". Note the current graphics driver (" + driver + ")" : "") +
        ". Record the version and date when the stutter started.",
      "Compare the same warm scene with an optional extension disabled. Restore it afterwards. Consult the vendor’s known issues before changing versions. Keep security updates enabled.",
    );
  }
  const quality = game
    ? "reduce render scale by one step"
    : video
      ? "halve preview resolution while keeping export settings fixed"
      : viewport
        ? "reduce viewport anti-aliasing one step"
        : "turn off one visual effect in the affected app";
  const cpuTest = game
    ? "lower crowd density or simulation distance one step"
    : video
      ? "try a lower-resolution editing proxy for one clip"
      : viewport
        ? "hide one complex layer in the viewport"
        : "pause one background task that you recognize";
  const memoryTest =
    "Close one memory-heavy app after saving your work. " +
    (video
      ? "Use proxies for a large timeline."
      : game || viewport
        ? "If graphics memory is full, reduce texture quality one step."
        : "Try the same document with fewer open tabs.");
  const limitedMemory = ram && ram <= 8 && !mobile;
  const memory = () =>
    add(
      "Look for memory pressure",
      (ram ? "With " + ram + " GB reported, " : "") +
        "check " +
        (a.os === "mac"
          ? "Activity Monitor → Memory Pressure and Swap Used"
          : win
            ? "Task Manager → Memory and Resource Monitor → Hard Faults/sec"
            : a.os === "linux"
              ? "available memory and active swapping in your system monitor"
              : "memory use in the app’s diagnostics") +
        " during a hitch. Capacity alone cannot establish a bottleneck.",
      memoryTest + " Restore the original state if spikes persist.",
    );
  if (a.clue === "memory") memory();
  else if (a.clue === "gpu")
    add(
      "Leave graphics headroom",
      "If " +
        gpu +
        " stays saturated when frame times climb, " +
        quality +
        ". " +
        (a.os === "mac"
          ? "GPU and CPU can share memory on Apple silicon."
          : "Watch GPU load during the same scene in " + monitor + "."),
      "Restore quality if the slow frames barely change. Lower average load alone does not establish smoother pacing.",
    );
  else if (a.clue === "cpu")
    add(
      "Reduce main-thread work",
      "On " +
        cpu +
        ", one busy thread can delay frames while overall CPU use looks low. In " +
        monitor +
        ", check per-core load where available.",
      "For one pass, " +
        cpuTest +
        ". Compare slow frames, then restore the original setting.",
    );
  else if (a.clue === "disk")
    add(
      "Test for storage stalls",
      "Check whether spikes line up with reads, downloads or a sync job in " +
        (win
          ? "Resource Monitor → Disk"
          : a.os === "mac"
            ? "Activity Monitor → Disk"
            : monitor) +
        ".",
      "Pause optional sync briefly while loading the same assets. Resume immediately after testing. Keep enough free space for the app’s cache.",
    );
  else
    add(
      "Find what spikes",
      "Watch " +
        monitor +
        " during a repeatable hitch. Compare CPU activity, graphics load and memory pressure where available. Record the time of each spike.",
      "First " +
        quality +
        ". If that makes little difference, restore it and " +
        cpuTest +
        ". Undo that change before trying another.",
    );
  if (limitedMemory && a.clue !== "memory") memory();
  if (a.device === "laptop" && (win || a.os === "linux")) {
    add(
      "Verify the active graphics adapter",
      "On hybrid laptops, check which GPU renders the app" +
        (device.gpu ? " against the reported " + gpu : "") +
        ". " +
        (win
          ? "Use Task Manager’s GPU engine column. " +
            (a.os === "win11"
              ? "Settings → System → Display → Graphics"
              : "Settings → System → Display → Graphics settings") +
            " lets you set a per-app preference."
          : "Look for “Launch using Discrete Graphics Card” in your desktop’s app menu, if supported."),
      "Try the discrete GPU for one run on external power if available. Watch heat and restore automatic selection afterwards.",
    );
  } else if (portable)
    add(
      "Control power conditions",
      "Note battery level and the mode in " +
        power +
        ". " +
        (mobile
          ? "A low-power mode can reduce refresh rate or compute capacity."
          : "Battery operation can restrict sustained performance."),
      "Compare at similar charge and temperature. Restore your usual power mode after the test.",
    );
  if (a.symptom === "periodic" || a.symptom === "random") {
    const overlay = win
      ? "Windows Settings → Gaming → Captures"
      : a.os === "linux" && game
        ? "the launcher’s per-game overlay settings"
        : a.os === "mac"
          ? "the menu bar’s recording controls"
          : "the screen recorder or app overlay settings";
    add(
      "Rule out recording overhead",
      "Check " +
        overlay +
        ". " +
        (a.symptom === "periodic"
          ? "Regular spikes can coincide with a capture buffer or a scheduled sync."
          : "A second overlay or recorder can interrupt frame delivery."),
      "Pause one optional recorder or overlay for the next pass, keeping the measurement tool fixed. Restore it if the spikes remain.",
    );
  }
  if (a.os === "linux" && game)
    add(
      "Hold the runtime constant",
      "For Steam games using Proton, record the compatibility version. Let shader processing finish and compare identical warm runs before trying a different supported runtime.",
      "Use the game’s Properties → Compatibility to restore the original selection. Skip this step for native builds.",
    );
  if (a.os === "mac" && video)
    add(
      "Match playback to the timeline",
      "In System Settings → Displays, check for a refresh rate that is a whole multiple of your project frame rate. Available modes depend on the display.",
      "Compare dropped frames in the editor and restore the previous display mode afterwards.",
    );
  let pacing = video
    ? "Match the project’s frame rate. A lower preview resolution can help maintain real-time playback without changing export quality."
    : game || viewport
      ? "Use one in-app frame limiter if available. Start with a rate the demanding parts of the scene can sustain."
      : "Check the app’s smooth scrolling or animation option. Test one change on the same document.";
  if (a.sync === "vrr")
    pacing +=
      " For variable refresh, keep the cap inside the supported range and below its ceiling.";
  if (a.sync === "fixed")
    pacing +=
      " On a fixed-refresh screen, test the refresh rate or an evenly dividing rate for uniform cadence.";
  const hz = Number(refresh?.match(/^(\d+(?:\.\d+)?)\s*(?:hz)?$/i)?.[1]);
  if (
    (game || viewport) &&
    hz >= 24 &&
    hz <= 1000 &&
    device.refresh.source !== "Estimated" &&
    target >= 24
  ) {
    if (a.sync === "fixed" && hz > target && hz % target !== 0) {
      const divisor = Math.ceil(hz / target);
      pacing +=
        " At " +
        hz +
        " Hz, try " +
        Number((hz / divisor).toFixed(2)) +
        " FPS for one frame every " +
        divisor +
        " refreshes if the app supports it. Compare latency as well as pacing.";
    }
    if (a.sync === "vrr" && target >= hz)
      pacing +=
        " If supported, test a cap near " +
        (hz - 3) +
        " FPS on this " +
        hz +
        " Hz display, then check whether the game stays within its variable refresh range.";
  }
  if (hz && hz < target && device.refresh.source !== "Estimated")
    pacing +=
      " Your reported " +
      hz +
      " Hz screen cannot show " +
      target +
      " distinct full frames per second.";
  add(
    "Check display cadence",
    "Verify the active refresh rate in " +
      display +
      (refresh
        ? " (report shows " +
          refresh +
          (device.refresh.source === "Estimated" ? ", estimated" : "") +
          ")"
        : "") +
      ". " +
      pacing,
    "Restore previous sync and limiter settings if latency, tearing or stutter gets worse.",
  );
  return {
    summary,
    steps,
    safety,
    budget: target
      ? target + " FPS · " + frameBudget(target) + " per frame"
      : "",
  };
}

export function frameStats(raw, target) {
  if (!raw.trim())
    throw Error("Enter a sequence of frame durations in milliseconds.");
  const numbers = raw.trim().split(/[,\s;]+/);
  if (numbers.length > 60000 || numbers.length < 100)
    throw Error("Use between 100 and 60,000 frames per capture.");
  if (numbers.some((n) => !/^\d+(\.\d+)?$/.test(n) || +n < 0.01 || +n > 60000))
    throw Error(
      "Use durations from 0.01 to 60,000 ms. Remove headings and use a decimal point.",
    );
  const ms = numbers.map(Number).sort((a, b) => b - a);
  const rate = (values) =>
    (1000 * values.length) / values.reduce((sum, v) => sum + v, 0);
  const tail = Math.ceil(ms.length / 100);
  return {
    frames: ms.length,
    tail,
    average: rate(ms),
    low: rate(ms.slice(0, tail)),
    p99: ms[Math.floor(ms.length / 100)],
    over: target
      ? (100 * ms.filter((x) => x > 1000 / target).length) / ms.length
      : null,
  };
}
