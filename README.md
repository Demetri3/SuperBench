# SuperBench for GitHub Pages

This static tester runs the versioned SuperBench CPU, memory and graphics benchmark workloads in a dedicated browser worker. It requires consent to run a workload, cancels when the tab is hidden, and exports measured passes as JSON. Browser and GPU support varies.

Serve the files over HTTP for local testing.

```sh
python3 -m http.server 3000
```

For GitHub Pages, select **Settings → Pages → Deploy from a branch** and choose **main / (root)**. GitHub Pages supplies HTTPS for the workspace. Only static files are included. API-backed features require a deployment of the main SuperBench application.

See the [methodology](METHODOLOGY.md), the WebAssembly source in [bench](bench/), and the [license](LICENSE).

Copyright © 2026 Dion Demetrius. Original SuperBench materials are licensed under GNU GPL version 3.
