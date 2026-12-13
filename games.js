import { capacity, detectPlatform } from "./guidance.js";

// Transcribed from publisher tables on 2026-12-13. Tiers are local to a title.
// Never turn product numbers or synthetic throughput into gaming FPS.
const tier = (target, cpu, gpu, ram) => ({
  target,
  cpu: cpu.split("|"),
  gpu: gpu.split("|"),
  ram,
});
export const games = [
  {
    title: "Ghost of Tsushima Director’s Cut",
    source:
      "https://blog.playstation.com/2024/04/17/ghost-of-tsushima-directors-cut-pc-cross-play-and-system-requirements-revealed/",
    notes:
      "75 GB free. An HDD is supported at Very Low only. Higher presets require an SSD.",
    tiers: [
      tier(
        "720p · Very Low · 30 FPS",
        "i3-7100|Ryzen 3 1200",
        "GTX 960 4GB|RX 5500 XT",
        8,
      ),
      tier(
        "1080p · Medium · 60 FPS",
        "i5-8600|Ryzen 5 3600",
        "RTX 2060|RX 5600 XT",
        16,
      ),
      tier(
        "1440p · High · 60 FPS or 4K · High · 30 FPS",
        "i5-11400|Ryzen 5 5600",
        "RTX 3070|RX 6800",
        16,
      ),
      tier(
        "4K · Very High · 60 FPS",
        "i5-11400|Ryzen 5 5600",
        "RTX 4080|RX 7900 XT",
        16,
      ),
    ],
  },
  {
    title: "God of War Ragnarök",
    source:
      "https://blog.playstation.com/2024/08/08/god-of-war-ragnarok-pc-system-requirements-revealed/",
    notes:
      "190 GB free on an SSD. Targets use native rendering with no upscaling.",
    tiers: [
      tier(
        "1080p · Low · 30 FPS",
        "i5-4670K|Ryzen 3 1200",
        "GTX 1060|RX 5500 XT",
        8,
      ),
      tier(
        "1080p · Medium · 60 FPS",
        "i5-8600|Ryzen 5 3600",
        "RTX 2060 Super|RX 5700",
        16,
      ),
      tier(
        "1440p · High · 60 FPS",
        "i7-7700K|Ryzen 7 2700X",
        "RTX 3070|RX 6800",
        16,
      ),
      tier(
        "4K · High · 60 FPS",
        "i7-7700K|Ryzen 7 2700X",
        "RTX 3080 Ti|RX 6900 XT",
        16,
      ),
      tier(
        "4K · Ultra · 60 FPS",
        "i5-11600K|Ryzen 7 3700X",
        "RTX 4070 Ti|RX 7900 XT",
        16,
      ),
    ],
  },
  {
    title: "Hogwarts Legacy",
    source: "https://www.hogwartslegacy.com/en-us/pc-specs",
    notes:
      "DirectX 12 and 85 GB free. HDD supported at Low, SSD required for higher tiers.",
    tiers: [
      tier(
        "720p · Low · 30 FPS",
        "i5-6600|Ryzen 5 1400",
        "GTX 960 4GB|RX 470 4GB",
        16,
      ),
      tier(
        "1080p · High · 60 FPS",
        "i7-8700|Ryzen 5 3600",
        "GTX 1080 Ti|RX 5700 XT|Arc A770",
        16,
      ),
      tier(
        "1440p · Ultra · 60 FPS",
        "i7-10700K|Ryzen 7 5800X",
        "RTX 2080 Ti|RX 6800 XT",
        32,
      ),
      tier(
        "4K · Ultra · 60 FPS",
        "i7-10700K|Ryzen 7 5800X",
        "RTX 3090 Ti|RX 7900 XT",
        32,
      ),
    ],
  },
  {
    title: "VALORANT",
    source: "https://playvalorant.com/en-us/specs/",
    notes:
      "Windows 10 build 19041+ or Windows 11. Check 1 GB VRAM and SSE 4.2 or AVX support. Riot also requires TPM 2.0 and UEFI Secure Boot on Windows 11. No preset or resolution specified.",
    tiers: [
      tier(
        "Minimum · 30 FPS",
        "i3-540|Athlon 200GE",
        "HD 4000|Radeon R5 220",
        4,
      ),
      tier(
        "Recommended · 60 FPS",
        "i3-4150|Ryzen 3 1200",
        "GT 730|Radeon R7 240",
        4,
      ),
      tier(
        "High-end · 144+ FPS",
        "i5-9400F|Ryzen 5 2600X",
        "GTX 1050 Ti|Radeon R7 370|Arc A310",
        4,
      ),
    ],
  },
];
function normalize(name) {
  return name
    .toLowerCase()
    .replace(/\((r|tm)\)|[®™]/g, "")
    .replace(/\b(nvidia|geforce|intel|core|amd|radeon)\b/g, "")
    .replace(/[\s-]/g, "");
}
export const suggestions = (key) =>
  [
    ...new Set(games.flatMap((game) => game.tiers.flatMap((t) => t[key]))),
  ].sort();
export function assess(game, device, deviceType = "") {
  const ranked = (key) =>
    game.tiers.findLastIndex((t) =>
      t[key].some(
        (model) =>
          device[key]?.source === "User-entered" &&
          normalize(device[key].value) === normalize(model),
      ),
    );
  const cpu = ranked("cpu"),
    gpu = ranked("gpu"),
    ram = capacity(device.ram);
  const windows =
    ["win10", "win11"].includes(detectPlatform(device.os?.value)) &&
    !/32[- ]?bit|x86(?!_64)/i.test(device.os.value);
  const matched = game.tiers.findLastIndex(
    (tier, i) => i <= cpu && i <= gpu && ram >= tier.ram,
  );
  const issues = [];
  if (deviceType && deviceType !== "desktop")
    issues.push(
      "Desktop reference only for the device type selected in Optimize",
    );
  if (cpu < 0) issues.push("CPU model unconfirmed or unlisted");
  if (gpu < 0) issues.push("GPU model unconfirmed or unlisted");
  if (!ram) issues.push("enter RAM in GB");
  else if (ram < game.tiers[0].ram) issues.push("RAM below minimum");
  if (!windows) issues.push("supported Windows 10 or 11 version unconfirmed");
  return {
    cpu,
    gpu,
    ram,
    windows,
    issues,
    matched: issues.length ? -1 : matched,
  };
}
