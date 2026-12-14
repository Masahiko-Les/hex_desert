import { createHash } from "node:crypto";
import { FieldValue, Timestamp, type Firestore, type Transaction } from "firebase-admin/firestore";
import { deleteMessage, deleteSeed, deleteThanks, moderateTile, publicTile, REPORT_REASONS, validatePost, visibleCounts, type TargetType } from "../moderation";
import { deliverMessage, giveThanks, plantSeed, type Tile } from "../world";

export class RequestError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export type Actor = { uid: string; admin: boolean };
export type Command = {
  type: "seed" | "message" | "thanks" | "deleteSeed" | "deleteMessage" | "deleteThanks" | "report" | "readNotification" | "moderate" | "resolveReport";
  requestId: string; worldId: string; tileId: string; messageId?: string; text?: string;
  reason?: string; targetType?: TargetType; hidden?: boolean; reportId?: string; notificationId?: string;
};

export function parseCommand(input: unknown): Command {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new RequestError("リクエストが正しくありません。");
  const value = input as Record<string, unknown>;
  const keys = ["type", "requestId", "worldId", "tileId", "messageId", "text", "reason", "targetType", "hidden", "reportId", "notificationId"];
  if (Object.keys(value).some(key => !keys.includes(key))) throw new RequestError("リクエストに使用できない項目があります。");
  if (!["seed", "message", "thanks", "deleteSeed", "deleteMessage", "deleteThanks", "report", "readNotification", "moderate", "resolveReport"].includes(String(value.type))) throw new RequestError("操作が正しくありません。");
  if (typeof value.requestId !== "string" || !/^[a-f0-9-]{36}$/i.test(value.requestId)) throw new RequestError("リクエストIDが正しくありません。");
  if (typeof value.worldId !== "string" || !/^[a-zA-Z0-9-]{1,50}$/.test(value.worldId)) throw new RequestError("大地が正しくありません。");
  if (typeof value.tileId !== "string" || !/^tile-(?:00[1-9]|0[1-9]\d|100)$/.test(value.tileId)) throw new RequestError("土地が正しくありません。");
  for (const key of ["messageId", "reportId", "notificationId"]) {
    if (value[key] !== undefined && (typeof value[key] !== "string" || !/^[a-zA-Z0-9-]{1,100}$/.test(value[key] as string))) throw new RequestError("対象が正しくありません。");
  }
  if (["thanks", "deleteMessage", "deleteThanks"].includes(String(value.type)) && !value.messageId) throw new RequestError("言葉が見つかりません。");
  if (["seed", "message", "thanks"].includes(String(value.type))) {
    try { value.text = validatePost(value.text, value.type === "thanks" ? 300 : 500); }
    catch (error) { throw new RequestError(error instanceof Error ? error.message : "入力を確認してください。"); }
  }
  if (["report", "moderate"].includes(String(value.type))) {
    if (!["seed", "message", "thanks"].includes(String(value.targetType))) throw new RequestError("対象が正しくありません。");
    if (value.targetType !== "seed" && !value.messageId) throw new RequestError("対象が見つかりません。");
  }
  if (value.type === "report" && !REPORT_REASONS.includes(value.reason as typeof REPORT_REASONS[number])) throw new RequestError("通報理由を選んでください。");
  if (value.type === "moderate" && typeof value.hidden !== "boolean") throw new RequestError("表示状態が正しくありません。");
  if (value.type === "resolveReport" && !value.reportId) throw new RequestError("通報が見つかりません。");
  if (value.type === "readNotification" && !value.notificationId) throw new RequestError("通知が見つかりません。");
  return value as unknown as Command;
}

const personalId = (worldId: string, tileId: string) => `${worldId}_${tileId}`;
const stamp = () => FieldValue.serverTimestamp();
function publicDate(value?: string) { return value ? Timestamp.fromDate(new Date(value)) : null; }

function projectTile(tx: Transaction, db: Firestore, worldId: string, before: Tile, after: Tile) {
  const root = db.doc(`worlds/${worldId}`);
  const projected = publicTile(after);
  const { messages, ...tileData } = projected;
  tx.set(root.collection("privateTiles").doc(after.id), { ...after, updatedAt: stamp() });
  tx.set(root.collection("tiles").doc(after.id), { ...tileData, messageCount: messages.length, updatedAt: stamp(), bloomedAt: publicDate(after.bloomedAt) });
  const oldCounts = visibleCounts([before]);
  const newCounts = visibleCounts([after]);
  tx.update(root, { seeds: FieldValue.increment(newCounts.seeds - oldCounts.seeds), words: FieldValue.increment(newCounts.words - oldCounts.words), flowers: FieldValue.increment(newCounts.flowers - oldCounts.flowers), updatedAt: stamp() });
  const publicMessages = root.collection("tiles").doc(after.id).collection("messages");
  const visibleIds = new Set(messages.map(message => message.id));
  for (const old of before.messages) {
    if (!visibleIds.has(old.id)) tx.delete(publicMessages.doc(old.id));
    if (old.authorUid && !after.messages.some(message => message.id === old.id)) tx.delete(db.doc(`users/${old.authorUid}/sentMessages/${worldId}_${old.id}`));
    if (old.authorUid && (!after.messages.some(message => message.id === old.id && message.thankedAt) || after.authorUid !== before.authorUid)) tx.delete(db.doc(`users/${old.authorUid}/notifications/thanks-${old.id}`));
    if (before.authorUid && !after.messages.some(message => message.id === old.id)) tx.delete(db.doc(`users/${before.authorUid}/notifications/${old.id}`));
  }
  for (const message of messages) {
    const previous = before.messages.find(item => item.id === message.id);
    tx.set(publicMessages.doc(message.id), { ...message, worldId, tileId: after.id, scope: "garden", createdAt: previous ? publicDate(message.createdAt) : stamp(), thankedAt: message.thankedAt ? (previous?.thankedAt ? publicDate(message.thankedAt) : stamp()) : null });
  }
  if (before.authorUid && before.authorUid !== after.authorUid) tx.delete(db.doc(`users/${before.authorUid}/seeds/${personalId(worldId, after.id)}`));
  if (after.authorUid) tx.set(db.doc(`users/${after.authorUid}/seeds/${personalId(worldId, after.id)}`), { worldId, tileId: after.id, moderationStatus: after.moderationStatus ?? "visible" });
  for (const message of after.messages) if (message.authorUid) tx.set(db.doc(`users/${message.authorUid}/sentMessages/${worldId}_${message.id}`), { worldId, tileId: after.id, messageId: message.id, moderationStatus: message.moderationStatus ?? "visible" });
}

export async function executeCommand(db: Firestore, actor: Actor, input: unknown) {
  const command = parseCommand(input);
  if (["moderate", "resolveReport"].includes(command.type) && !actor.admin) throw new RequestError("管理者のみが操作できます。", 403);
  const receipt = db.doc(`users/${actor.uid}/requests/${command.requestId}`);
  // Receipt binds the idempotency key to both caller and exact operation.
  const fingerprint = createHash("sha256").update(JSON.stringify(command)).digest("hex");
  return db.runTransaction(async tx => {
    const receiptSnap = await tx.get(receipt);
    if (receiptSnap.exists) {
      if (receiptSnap.get("fingerprint") !== fingerprint) throw new RequestError("リクエストIDが重複しています。", 409);
      return { ok: true, repeated: true };
    }
    const complete = () => tx.set(receipt, { fingerprint, createdAt: stamp(), expiresAt: Timestamp.fromMillis(Date.now() + 7 * 86400000) });
    if (command.type === "readNotification") {
      const ref = db.doc(`users/${actor.uid}/notifications/${command.notificationId}`);
      const notification = await tx.get(ref);
      if (!notification.exists) throw new RequestError("通知が見つかりません。", 404);
      tx.update(ref, { isRead: true }); complete(); return { ok: true };
    }
    if (command.type === "resolveReport") {
      const ref = db.doc(`reports/${command.reportId}`);
      const report = await tx.get(ref);
      if (!report.exists) throw new RequestError("通報が見つかりません。", 404);
      tx.update(ref, { status: "resolved", resolvedAt: stamp(), resolvedBy: actor.uid }); complete(); return { ok: true };
    }
    const worldRef = db.doc(`worlds/${command.worldId}`);
    const tileRef = worldRef.collection("privateTiles").doc(command.tileId);
    const rateRef = db.doc(`users/${actor.uid}/rateLimits/actions`);
    const [worldSnap, tileSnap, rateSnap] = await tx.getAll(worldRef, tileRef, rateRef);
    if (!worldSnap.exists || !tileSnap.exists) throw new RequestError("この土地が見つかりません。", 404);
    const tile = tileSnap.data() as Tile;
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    if (["seed", "message", "thanks", "report"].includes(command.type)) {
      const cooldown = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true" ? Number(process.env.EMULATOR_POST_COOLDOWN_MS ?? "15000") : 15000;
      const last = rateSnap.get("lastPostAt") as Timestamp | undefined;
      if (last && nowMs - last.toMillis() < cooldown) throw new RequestError("少し時間をおいてから、次の言葉を届けてください。", 429);
      const windowStart = rateSnap.get("windowStart") as Timestamp | undefined;
      const inWindow = windowStart && nowMs - windowStart.toMillis() < 3600000;
      if (inWindow && rateSnap.get("count") >= 60) throw new RequestError("たくさんの言葉をありがとうございます。しばらく休んでからお戻りください。", 429);
    }
    if (command.type === "report") {
      const target = command.targetType === "seed" ? tile.answer : tile.messages.find(message => message.id === command.messageId)?.[command.targetType === "thanks" ? "thanksText" : "text"];
      if (!target) throw new RequestError("通報対象が見つかりません。", 404);
      const reportId = createHash("sha256").update(`${actor.uid}/${command.worldId}/${command.tileId}/${command.targetType}/${command.messageId ?? ""}`).digest("hex");
      const reportRef = db.doc(`reports/${reportId}`);
      const previous = await tx.get(reportRef);
      if (previous.exists && previous.get("status") === "open") throw new RequestError("この投稿はすでに通報を受け付けています。", 409);
      tx.set(reportRef, { reportId, reporterUid: actor.uid, targetType: command.targetType, worldId: command.worldId, tileId: tile.id, messageId: command.messageId ?? null, reason: command.reason, createdAt: stamp(), status: "open" });
    } else {
      if (command.type === "seed" && worldSnap.get("status") !== "active") throw new RequestError("この大地の種まきは終了しました。別の大地をお選びください。", 409);
      let updated: Tile;
      try {
        switch (command.type) {
          case "seed": updated = plantSeed(tile, actor.uid, command.text!); break;
          case "message": updated = deliverMessage(tile, actor.uid, command.text!, command.requestId, now); break;
          case "thanks": updated = giveThanks(tile, actor.uid, command.messageId!, command.text!, now); break;
          case "deleteSeed": updated = deleteSeed(tile, actor.uid); break;
          case "deleteMessage": updated = deleteMessage(tile, actor.uid, command.messageId!); break;
          case "deleteThanks": updated = deleteThanks(tile, actor.uid, command.messageId!); break;
          case "moderate": {
            const target = command.targetType === "seed" ? tile.answer : tile.messages.find(message => message.id === command.messageId)?.text;
            if (!target) throw new RequestError("対象は削除されています。", 404);
            updated = moderateTile(tile, command.targetType!, command.messageId, command.hidden!);
            tx.set(db.collection("moderationLogs").doc(command.requestId), { actorUid: actor.uid, worldId: command.worldId, tileId: tile.id, messageId: command.messageId ?? null, targetType: command.targetType, hidden: command.hidden, createdAt: stamp() });
            break;
          }
          default: throw new RequestError("操作が正しくありません。");
        }
      } catch (error) { if (error instanceof RequestError) throw error; throw new RequestError(error instanceof Error ? error.message : "操作できませんでした。", 409); }
      projectTile(tx, db, command.worldId, tile, updated);
      if (command.type === "message" && tile.authorUid) tx.set(db.doc(`users/${tile.authorUid}/notifications/${command.requestId}`), { notificationId: command.requestId, type: "message", worldId: command.worldId, tileId: tile.id, messageId: command.requestId, isRead: false, createdAt: stamp() });
      if (command.type === "thanks") {
        const recipient = tile.messages.find(message => message.id === command.messageId)?.authorUid;
        if (recipient) tx.set(db.doc(`users/${recipient}/notifications/thanks-${command.messageId}`), { notificationId: `thanks-${command.messageId}`, type: "thanks", worldId: command.worldId, tileId: tile.id, messageId: command.messageId, isRead: false, createdAt: stamp() });
      }
    }
    if (["seed", "message", "thanks", "report"].includes(command.type)) {
      const start = rateSnap.get("windowStart") as Timestamp | undefined;
      const inWindow = start && nowMs - start.toMillis() < 3600000;
      tx.set(rateRef, { lastPostAt: stamp(), windowStart: inWindow ? start : stamp(), count: inWindow ? Number(rateSnap.get("count") ?? 0) + 1 : 1 });
    }
    complete(); return { ok: true };
  });
}
