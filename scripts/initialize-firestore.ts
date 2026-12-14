import { randomBytes } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminServices } from "../src/lib/server/admin";
import { createWorld } from "../src/lib/world";

export async function initializeWorld(worldId = "world-001", name = "第1の大地") {
  if (!/^[a-zA-Z0-9-]{1,50}$/.test(worldId)) throw new Error("Invalid world ID.");
  const { db } = adminServices();
  const ref = db.doc(`worlds/${worldId}`);
  const seed = randomBytes(4).readUInt32LE();
  await db.runTransaction(async tx => {
    if ((await tx.get(ref)).exists) throw new Error("この大地はすでに存在します。既存データは上書きしません。");
    tx.create(ref, { worldId, name, tileCount: 100, status: "active", seeds: 0, words: 0, flowers: 0, createdAt: FieldValue.serverTimestamp() });
    for (const tile of createWorld(false, seed)) {
      const data = { ...tile, authorUid: null, moderationStatus: "visible", createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() };
      tx.create(ref.collection("privateTiles").doc(tile.id), data);
      const { authorUid: _owner, messages: _messages, ...publicData } = data; void _owner; void _messages;
      tx.create(ref.collection("tiles").doc(tile.id), { ...publicData, messageCount: 0 });
    }
  });
  console.log(`${worldId}: 100マスの空の大地を作成しました。`);
}

if (process.argv[1]?.endsWith("initialize-firestore.ts")) {
  const worldId = process.argv[2] ?? "world-001";
  const name = process.argv[3] ?? "第1の大地";
  await initializeWorld(worldId, name);
}
