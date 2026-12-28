import { cp, mkdir, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const staticSource = resolve(".next/static");
const staticDestination = resolve(".next/standalone/.next/static");

await stat(staticSource);
await mkdir(dirname(staticDestination), { recursive: true });
await cp(staticSource, staticDestination, { recursive: true, force: true });

try {
  await stat(resolve("public"));
  await cp(resolve("public"), resolve(".next/standalone/public"), {
    recursive: true,
    force: true,
  });
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}

console.log("Standalone static assets copied.");
