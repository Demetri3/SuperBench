// Publish the prerendered page alongside the shared browser and Worker modules.
// Next's client runtime is deliberately disabled: no hydration during a test.
import { readFile, writeFile } from "node:fs/promises";
const html = await readFile("out/index.html", "utf8");
if (!html.includes('id="runner"') || html.includes('src="/_next/'))
  throw Error("Unexpected static export");
await writeFile("../index.html", html);
