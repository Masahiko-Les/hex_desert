import { FieldValue } from "firebase-admin/firestore";
import { adminServices } from "../src/lib/server/admin";

const id = process.argv[2];
if (!id || !/^[\w-]{1,50}$/.test(id)) throw new Error("Usage: npm run world:archive -- WORLD_ID");
await adminServices().db.doc(`worlds/${id}`).update({ status: "archived", updatedAt: FieldValue.serverTimestamp() });
console.log("この大地の新規種まきを終了しました。応援・感謝・本人削除は引き続き利用できます。");
