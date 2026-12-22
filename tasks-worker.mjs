// One step is a dependent 32-bit integer mix. Each job runs on a warm worker.
export function mix(seed, count) {
  let value = seed | 0;
  for (let i = 0; i < count; i++)
    value = (Math.imul(value ^ (value >>> 16), 0x45d9f3b) + 1) | 0;
  return value;
}

if (
  typeof WorkerGlobalScope !== "undefined" &&
  self instanceof WorkerGlobalScope
) {
  self.onmessage = ({ data: seed }) => {
    let value = seed,
      count = 0;
    const start = performance.now();
    do {
      value = mix(value, 100000);
      count += 100000;
    } while (performance.now() - start < 100);
    self.postMessage({ count, value });
  };
}
