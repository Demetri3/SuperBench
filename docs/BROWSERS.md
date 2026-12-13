# Browser and feature matrix

Availability is checked when the user selects a feature. Browser versions, permissions, graphics drivers, secure-context rules and enterprise policies can change the outcome. Unsupported workloads report an error. A WebGL result always has a distinct version from a WebGPU result.

| Feature | Requirement | Behavior when unavailable |
| --- | --- | --- |
| Public research workspace | Modern HTML, CSS, JavaScript and fetch | HTTP OpenAPI contract and server API remain available to compatible clients |
| Local profiles and history | First-party local storage | Local writes need an available browser storage quota |
| CPU integer and matrix work | Dedicated workers and typed arrays | User receives a worker error |
| WebAssembly integer | WebAssembly and same-origin module delivery | Choose a separate JS workload |
| Cryptographic hashing | Secure-context Web Crypto | Workload reports unavailable |
| Compression | CompressionStream and DecompressionStream | Select a supported CPU workload |
| Browser scan | Individually exposed navigator and screen fields | Missing fields stay unavailable and editable |
| Graphics rendering | Worker OffscreenCanvas and WebGL 2 | GPU test reports failure and stops |
| Compute | Worker WebGPU, adapter, device and WGSL support | Select the separate WebGL 2 benchmark if supported |
| Browser storage | OPFS, writable files and enough quota | Optional workload reports failure, with cleanup attempted |
| Network | Fetch access to this instance's endpoints | Network measurements remain separate and optional |
| Theme | CSS media queries | Dark, light and system modes available |
| Export and sharing | Blob downloads and optional clipboard write | JSON download and selectable URL fallback |

Chromium and Firefox can exercise the responsive research workspace in automated tests. Mobile emulation checks a 390-pixel viewport. Emulation is not a substitute for device testing. Physical iOS Safari, Android GPU/thermal behavior and native WebGPU implementations require a hardware test lab before broad compatibility claims.

To run an additional browser project, install the corresponding Playwright browser and system libraries, then use `TEST_BROWSER=firefox npm run test:e2e` or `TEST_BROWSER=webkit npm run test:e2e`. Leave the Chromium executable override unset when selecting another browser.
