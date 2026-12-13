import fs from "node:fs/promises";
import wabt from "wabt";
const compiler = await wabt();
const module = compiler.parseWat(
  "integer.wat",
  await fs.readFile("bench/integer.wat", "utf8"),
);
module.validate();
await fs.writeFile("public/integer.wasm", module.toBinary({}).buffer);
module.destroy();
