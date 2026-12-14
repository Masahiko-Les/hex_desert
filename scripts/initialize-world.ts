import { mkdir, writeFile } from "node:fs/promises";
import { createWorld } from "../src/lib/world";

const empty = process.argv.includes("--empty");
const path = `data/${empty ? "empty" : "demo"}-world.json`;
await mkdir("data", { recursive: true });
await writeFile(path, JSON.stringify({ worldId: "world-001", name: "第1の大地", tileCount: 100, status: "local-only", tiles: createWorld(!empty) }, null, 2) + "\n");
console.log(`${path} に100マスを書き出しました。Firebaseへの書き込みは行っていません。`);
