import fs from "node:fs/promises";
const tokens = JSON.parse(
  await fs.readFile("shared/design-tokens.json", "utf8"),
);
const colors = Object.entries(tokens.colors).map(
  ([key, value]) =>
    "  --sb-" +
    key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()) +
    ": " +
    value +
    ";",
);
await fs.writeFile(
  "shared/tokens.css",
  ":root {\n" + colors.join("\n") + "\n}\n",
);
