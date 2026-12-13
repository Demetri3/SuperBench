# SuperBench test apps

Windows 11 x64 and Android test clients for [SuperBench Community](https://superbench-community.shinygrain16.chatgpt.site/). These packages use operating system APIs for hardware inspection and the browser edition's versioned workers for scoring. The UI and workloads are embedded. No installation of a local server is required.

## Try the app

- **Windows 11 x64** — Extract the entire ZIP to its own folder. Keep the DLLs next to SuperBench.exe. Launch the EXE without administrator privileges. Windows needs .NET Framework 4.8 or later and the evergreen Microsoft Edge WebView2 Runtime. This build has no Authenticode signature. Only run code from a source you trust. Do not disable Windows protections.
- **Android 8 or newer** — The test APK targets API 35, requires a current Android System WebView and uses a development signing key. It requests no Android permissions, including internet access. Use a test device that permits developer builds. It is not a Play Store release. An APK signed with a different certificate cannot update an existing installation.

Choose **Scan my device** and review what the scan will read. You can decline and type details instead. Correct the device class, especially on tablets and laptops. The app uses Smartphone or Desktop PC as its initial class. Clearing device details leaves snapshots of earlier runs in memory. Clear runs separately or close the app.

Choose **Save to account** to keep a private profile. Select details, read the exact data and approve the handoff. Continue in the system browser, sign in with ChatGPT if necessary and confirm **Save privately**. The Community account lists up to 20 profiles. Saving a profile does not publish a score.

Choose a CPU, GPU or memory workload, then **Run benchmark** and **Start local test**. Keep the app in the foreground. Cancel if it gets hot. One warm-up is discarded. Three passes yield a median and relative spread (range divided by median). A spread above 20% disqualifies the run from public ranking. Each test has its own measurement unit. There is no blended hardware score. WebGPU and WebGL availability depend on the WebView, adapter and OS.

In **Scores**, choose **Review for rankings** on an eligible run. Select any optional fields from that run's snapshot. Check your device class and exact selection. Continue in the browser, sign in, choose a handle, review and confirm **Publish publicly**. Everyone can see that score, your public handle and the selected fields. The server recomputes medians and keeps the best eligible entry for each account per workload and class. Your account lists your own submissions. Removing a private device does not remove public copies. You can delete entries individually or clear all Community data from your account.

## Data flow and limits

- Windows queries a small WMI field list for model, OS, CPU, memory, logical processor count, graphics adapter names and driver versions. Display information is the first available active mode. The list does not identify which GPU rendered the test.
- Android reports the OS, manufacturer and model, available logical processors, OS-visible memory and active display mode. Android 12+ may provide an SoC model. A WebGL renderer name can be browser-reported after consent. Memory and logical processor availability can reflect OS limits. Unknown values remain blank.
- Manual changes replace field provenance. No app-level serials, persistent device IDs, passwords or access tokens are requested. WebView implementations can maintain their own runtime state. The Windows runtime profile resides in the local application data directory for SuperBench.
- The host accepts only scan requests and narrowly scoped Community browser links. A selected payload travels as an encoded JSON fragment on the Community URL. Fragments may remain in browser or OS history. Omit personal information. The Community client consumes the fragment, uses session storage for sign-in and asks for final approval. The external browser owns authentication. The apps do not retain a signed-in session or silently synchronize.
- Device profiles and ranked entries are separate records. Native-reported values and scores are client assertions. They are not hardware attestations. The tests measure browser-engine performance. They do not measure native game FPS.
- The Community Worker has its own accounts and database. The standalone FastAPI project and its pairing CLI use separate credentials and rankings.

## Build from source

Use Node 24 and Bash. Run these commands in `native/apps`. The bundler embeds resources from `ui/`, `../../public/bench-worker.js` and `../../public/integer.wasm`. It adapts the nested worker and Wasm URLs for offline use. Keep workload identifiers and measurement code aligned with the gh-pages branch.

### Android

Use JDK 21, Android SDK platform 35, build tools 35.0.0 and zip. Set ANDROID_HOME to the SDK root. Alternatively set BUILD_TOOLS and ANDROID_JAR to the tools directory and platform jar. The script generates a **test-only** key at ~/.android/superbench-test.jks if missing. Its development password is public. Never use this key for production.

```sh
bash android/build.sh
```

The build verifies the signature and writes `build/SuperBench-Android-test.apk`.

### Windows

Cross-compile on Linux with Mono 6.12, mcs, the System.Management, System.Runtime.Serialization, System.Drawing and System.Windows.Forms assemblies, curl, zip, unzip and sha256sum. The script verifies the pinned Microsoft.Web.WebView2 SDK package hash and includes its x64 loader and notices.

```sh
bash windows/build.sh
```

Output is `build/SuperBench-Windows11-x64.zip`.

### Test coverage

Install dependencies at the repository root with `npm ci`. Run the following commands from this folder.

```sh
node bundle.mjs
npx playwright install chromium
node test.mjs
```

Use CHROMIUM_PATH to select a system browser. Browser tests use synthetic host callbacks and execute the bundled workers, including error handling if graphics APIs are unavailable. The Android build and signature and the Windows x64 archive have been checked on Linux. Physical Windows and Android testing, app-store signing, real account redirects on both platforms and independent security review remain outstanding.

## Copyright

Copyright © 2026 [@Demetri3](https://github.com/Demetri3). Original code and artwork are distributed under [GPLv3](../../LICENSE). The packaged fonts, Lucide icons and Microsoft WebView2 components retain their respective licenses and notices.
