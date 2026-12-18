export const workloads = {
  sb1: [
    "System",
    "Full benchmark",
    "points",
    "Tests CPU integer speed, memory copy bandwidth and WebGL 2 graphics. A complete run gives you one SB1 score.",
  ],
  core1: [
    "System",
    "Core benchmark",
    "points",
    "Tests CPU and memory without graphics. Core scores have a separate ranking for browsers without WebGL 2.",
  ],
  "cpu-int-v1": [
    "CPU",
    "Integer throughput",
    "Mops/s",
    "Measures millions of integer calculation steps per second on one worker.",
  ],
  "cpu-wasm-v1": [
    "CPU",
    "WebAssembly throughput",
    "Mops/s",
    "Runs a fixed integer calculation compiled to WebAssembly.",
  ],
  "cpu-multi-v1": [
    "CPU",
    "Two-worker throughput",
    "Mops/s",
    "Runs two concurrent integer workloads. The timing includes worker startup.",
  ],
  "gpu-webgl-v1": [
    "GPU",
    "WebGL 2 rendering",
    "FPS",
    "Renders 32 frames per pass at 640 × 360 with a fixed fragment shader and synchronized readback.",
  ],
  "gpu-webgpu-v1": [
    "GPU",
    "WebGPU compute",
    "Mops/s",
    "Measures parallel integer processing on the browser’s WebGPU adapter.",
  ],
  "mem-copy-v1": [
    "Memory",
    "Copy bandwidth",
    "GB/s",
    "Copies a 16 MiB typed array 16 times per batch to measure effective browser memory bandwidth.",
  ],
  "mem-stream-v1": [
    "Memory",
    "Sequential reads",
    "GB/s",
    "Reads a large typed array in sequence to measure effective read bandwidth.",
  ],
  "mem-random-v1": [
    "Memory",
    "Random access",
    "Mreads/s",
    "Follows a shuffled chain of 262,144 memory locations to measure effective random reads per second.",
  ],
};
export const categories = [
  "Desktop PC",
  "Laptop",
  "Smartphone",
  "Tablet",
  "Handheld",
  "Workstation",
  "Other",
];
export const fields = {
  cpu: "Processor",
  gpu: "Graphics adapter",
  ram: "Memory",
  os: "Operating system",
  driver: "Graphics driver",
  threads: "Logical threads",
  display: "Screen resolution",
  refresh: "Refresh rate",
  browser: "Browser",
  model: "Device model",
};
export const service = "https://superbench-community.shinygrain16.chatgpt.site";
export const median = (values) => [...values].sort((a, b) => a - b)[1];
export const spread = (values) =>
  (Math.max(...values) - Math.min(...values)) / median(values);
