// Bundle offline resources. Only URL resolution changes in the versioned worker.
import { readFileSync, mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const text = (path) => readFileSync(path, "utf8");
const data = (path) => readFileSync(path).toString("base64");
const worker = text("../../public/bench-worker.js")
  .replace('new Worker("/bench-worker.js")', "new Worker(self.location.href)")
  .replace(
    'fetch("/integer.wasm")',
    'Promise.resolve(new Response(Uint8Array.from(atob("' +
      data("../../public/integer.wasm") +
      '"),c=>c.charCodeAt(0)),{headers:{"Content-Type":"application/wasm"}}))',
  );
if (
  worker.includes('"/bench-worker.js"') ||
  !worker.includes("application/wasm")
)
  throw Error("Review worker resources");
const css = text("ui/app.css").replaceAll(
  /asset\(([-\w.]+)\)/g,
  (_, f) =>
    "url(data:" +
    (f.endsWith("woff2") ? "font/woff2" : "image/webp") +
    ";base64," +
    data("ui/" + f) +
    ")",
);
const js =
  text("ui/workloads.js").replaceAll("export const", "const") +
  "\nconst workerSource=" +
  JSON.stringify(worker) +
  ";\n" +
  text("ui/app.js");
const html = text("ui/index.html")
  .replace("<!--sprite-->", () =>
    text("ui/icons.svg").replace(
      "<svg ",
      '<svg width="0" height="0" style="position:absolute" aria-hidden="true" ',
    ),
  )
  .replace("<!--logo-->", () => text("ui/icon.svg"))
  .replace("<!--css-->", () => "<style>" + css + "</style>")
  .replace("<!--js-->", () => "<script>" + js + "</script>");
mkdirSync("build/assets", { recursive: true });
writeFileSync("build/assets/index.html", html);
for (const file of [
  "Inter-LICENSE.txt",
  "JetBrainsMono-LICENSE.txt",
  "Lucide-LICENSE.txt",
])
  copyFileSync("ui/" + file, "build/assets/" + file);
copyFileSync("../../LICENSE", "build/assets/LICENSE.txt");
