"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { collection, collectionGroup, limit, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { authenticatedFetch, ensureAnonymousUser, getFirebaseClient } from "./firebase/client";
import { isFirebaseMode } from "./firebase/config";
import { countWorld, createWorld, deliverMessage, giveThanks, plantSeed, type Tile } from "./world";
import { deleteMessage, deleteSeed, deleteThanks, moderateTile, validatePost, visibleCounts, type GardenNotification, type GardenReport, type TargetType, type WorldInfo } from "./moderation";

export type ActionType = "seed" | "message" | "thanks" | "deleteSeed" | "deleteMessage" | "deleteThanks" | "report" | "readNotification" | "moderate" | "resolveReport";
export type ActionInput = { type: ActionType; tileId: string; worldId?: string; text?: string; messageId?: string; targetType?: TargetType; reason?: string; hidden?: boolean; reportId?: string; notificationId?: string };
type DemoState = { version: 2; tiles: Tile[]; notifications: (GardenNotification & { uid: string })[]; reports: (GardenReport & { reporterUid: string; hidden?: boolean })[] };
const DEMO_KEY = "sabaku-demo-world-v2";
const initialDemo = (): DemoState => ({ version: 2, tiles: createWorld(), notifications: [], reports: [] });

function loadDemo(): DemoState {
  const raw = localStorage.getItem(DEMO_KEY);
  if (!raw) return initialDemo();
  const parsed = JSON.parse(raw) as DemoState;
  if (parsed.version !== 2 || !Array.isArray(parsed.tiles) || parsed.tiles.length !== 100 || !Array.isArray(parsed.notifications) || !Array.isArray(parsed.reports)) throw new Error("保存されたデモの形式が正しくありません。設定からリセットできます。");
  const template = createWorld();
  if (!parsed.tiles.every((tile, i) => tile.id === template[i].id && [0, 1, 2, 3].includes(tile.stage) && typeof tile.answer === "string" && typeof tile.question === "string" && Array.isArray(tile.messages) && tile.messages.every(message => typeof message.id === "string" && typeof message.text === "string"))) throw new Error("保存されたデモの形式が正しくありません。設定からリセットできます。");
  return { ...parsed, tiles: parsed.tiles.map((tile, i) => ({ ...tile, x: template[i].x, y: template[i].y, points: template[i].points })) };
}

function iso(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "toDate" in value && typeof value.toDate === "function") return value.toDate().toISOString();
}

export function useGarden() {
  const [demo, setDemo] = useState(initialDemo);
  const [uid, setUid] = useState("demo-a");
  const [worldId, setWorldId] = useState("world-001");
  const [worlds, setWorlds] = useState<WorldInfo[]>([]);
  const [publicTiles, setPublicTiles] = useState<Tile[]>(() => createWorld(false));
  const [messages, setMessages] = useState<(Tile["messages"][number] & { tileId: string })[]>([]);
  const [seeds, setSeeds] = useState<Set<string>>(new Set());
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [sentRecords, setSentRecords] = useState<{ tileId: string; messageId: string }[]>([]);
  const [notifications, setNotifications] = useState<GardenNotification[]>([]);
  const [admin, setAdmin] = useState(false);
  const [ready, setReady] = useState(!isFirebaseMode);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const online = () => setOffline(!navigator.onLine);
    online(); window.addEventListener("online", online); window.addEventListener("offline", online);
    return () => { window.removeEventListener("online", online); window.removeEventListener("offline", online); };
  }, []);

  useEffect(() => {
    if (isFirebaseMode) return;
    const restore = () => { try { setDemo(loadDemo()); } catch (error) { setError(error instanceof Error ? error.message : "デモを読み込めませんでした。"); } };
    const frame = requestAnimationFrame(restore);
    const onStorage = (event: StorageEvent) => { if (event.key === DEMO_KEY) restore(); };
    window.addEventListener("storage", onStorage);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("storage", onStorage); };
  }, []);

  useEffect(() => {
    if (!isFirebaseMode) return;
    let cancelled = false;
    const stops: (() => void)[] = [];
    const fail = () => { if (!cancelled) setError("大地に接続できませんでした。接続を確認して、もう一度お試しください。"); };
    void (async () => {
      const user = await ensureAnonymousUser();
      const session = await authenticatedFetch("/api/session", {});
      if (cancelled) return;
      setUid(user.uid); setAdmin(session.admin); setError("");
      const { db } = getFirebaseClient();
      stops.push(onSnapshot(collection(db, "worlds"), snapshot => {
        setWorlds(snapshot.docs.map(doc => ({ worldId: doc.id, ...doc.data() } as WorldInfo)).sort((a, b) => a.worldId.localeCompare(b.worldId)));
      }, fail));
      stops.push(onSnapshot(collection(db, `worlds/${worldId}/tiles`), snapshot => {
        const geometry = createWorld(false);
        if (snapshot.size !== 100) { setError("この大地はまだ準備中です。管理者による初期化をお待ちください。"); return; }
        setPublicTiles(geometry.map(tile => {
          const data = snapshot.docs.find(doc => doc.id === tile.id)?.data();
          return { ...tile, ...data, x: tile.x, y: tile.y, points: tile.points, messages: [], bloomedAt: iso(data?.bloomedAt) } as Tile;
        }));
        setReady(true);
      }, fail));
      stops.push(onSnapshot(query(collectionGroup(db, "messages"), where("worldId", "==", worldId), where("scope", "==", "garden")), snapshot => {
        setMessages(snapshot.docs.map(doc => { const data = doc.data(); return { ...data, id: doc.id, createdAt: iso(data.createdAt) ?? "", thankedAt: iso(data.thankedAt) }; }) as typeof messages);
      }, fail));
      stops.push(onSnapshot(query(collection(db, `users/${user.uid}/seeds`), where("worldId", "==", worldId)), snapshot => setSeeds(new Set(snapshot.docs.map(doc => doc.get("tileId")))), fail));
      stops.push(onSnapshot(query(collection(db, `users/${user.uid}/sentMessages`), where("worldId", "==", worldId)), snapshot => { setSent(new Set(snapshot.docs.map(doc => doc.get("messageId")))); setSentRecords(snapshot.docs.map(doc => ({ tileId: doc.get("tileId"), messageId: doc.get("messageId") }))); }, fail));
      stops.push(onSnapshot(query(collection(db, `users/${user.uid}/notifications`), orderBy("createdAt", "desc"), limit(100)), snapshot => setNotifications(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id, createdAt: iso(doc.get("createdAt")) ?? "" } as GardenNotification))), fail));
    })().catch(fail);
    return () => { cancelled = true; stops.forEach(stop => stop()); };
  }, [worldId, retry]);

  const tiles = useMemo(() => isFirebaseMode ? publicTiles.map(tile => ({ ...tile,
    authorUid: seeds.has(tile.id) ? uid : undefined,
    messages: messages.filter(message => message.tileId === tile.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(message => ({ ...message, authorUid: sent.has(message.id) ? uid : undefined })),
  })) : demo.tiles.map(publicTileWithOwnership), [publicTiles, seeds, sent, uid, messages, demo.tiles]);
  function publicTileWithOwnership(tile: Tile): Tile {
    const hidden = tile.moderationStatus === "hidden";
    return { ...tile, stage: hidden ? 0 : tile.stage, answer: hidden ? "" : tile.answer, messages: hidden ? [] : tile.messages.filter(message => message.moderationStatus !== "hidden").map(message => ({ ...message, thanksText: message.thanksModerationStatus === "hidden" ? undefined : message.thanksText })) };
  }

  function persist(next: DemoState) {
    localStorage.setItem(DEMO_KEY, JSON.stringify(next)); setDemo(next); setError("");
  }

  async function act(input: ActionInput) {
    const targetWorld = input.worldId ?? worldId;
    const requestId = crypto.randomUUID();
    if (isFirebaseMode) {
      if (!navigator.onLine) throw new Error("オフラインです。接続が戻ってから、もう一度お試しください。");
      return authenticatedFetch("/api/garden", { ...input, worldId: targetWorld, requestId });
    }
    const current = loadDemo();
    const tile = current.tiles.find(tile => tile.id === input.tileId);
    if (!tile) throw new Error("土地が見つかりません。");
    const now = new Date().toISOString();
    let updated = tile;
    switch (input.type) {
      case "seed": updated = plantSeed(tile, uid, validatePost(input.text, 500)); break;
      case "message":
        updated = deliverMessage(tile, uid, validatePost(input.text, 500), requestId, now);
        current.notifications.unshift({ id: requestId, uid: tile.authorUid!, type: "message", worldId: targetWorld, tileId: tile.id, messageId: requestId, isRead: false, createdAt: now }); break;
      case "thanks": {
        updated = giveThanks(tile, uid, input.messageId!, validatePost(input.text, 300), now);
        const recipient = tile.messages.find(message => message.id === input.messageId)?.authorUid;
        current.notifications.unshift({ id: `thanks-${input.messageId}`, uid: recipient!, type: "thanks", worldId: targetWorld, tileId: tile.id, messageId: input.messageId!, isRead: false, createdAt: now }); break;
      }
      case "deleteSeed": updated = deleteSeed(tile, uid); current.notifications = current.notifications.filter(note => note.tileId !== tile.id); break;
      case "deleteMessage": updated = deleteMessage(tile, uid, input.messageId!); current.notifications = current.notifications.filter(note => note.messageId !== input.messageId); break;
      case "deleteThanks": updated = deleteThanks(tile, uid, input.messageId!); current.notifications = current.notifications.filter(note => note.id !== `thanks-${input.messageId}`); break;
      case "readNotification": current.notifications = current.notifications.map(note => note.id === input.notificationId && note.uid === uid ? { ...note, isRead: true } : note); break;
      case "report":
        if (current.reports.some(report => report.reporterUid === uid && report.tileId === tile.id && report.messageId === input.messageId && report.targetType === input.targetType && report.status === "open")) throw new Error("この投稿はすでに通報を受け付けています。");
        current.reports.unshift({ id: requestId, reporterUid: uid, worldId: targetWorld, tileId: tile.id, messageId: input.messageId, targetType: input.targetType!, reason: input.reason!, status: "open", createdAt: now }); break;
      case "moderate": updated = moderateTile(tile, input.targetType!, input.messageId, input.hidden!); break;
      case "resolveReport": current.reports = current.reports.map(report => report.id === input.reportId ? { ...report, status: "resolved" } : report); break;
    }
    persist({ ...current, tiles: current.tiles.map(tile => tile.id === updated.id ? updated : tile) });
    return { ok: true };
  }

  const getReports = useCallback(async (): Promise<(GardenReport & { hidden?: boolean })[]> => {
    if (isFirebaseMode) return (await authenticatedFetch("/api/admin/reports")).reports;
    return demo.reports.filter(report => report.status === "open").map(report => {
      const tile = demo.tiles.find(tile => tile.id === report.tileId);
      const message = tile?.messages.find(message => message.id === report.messageId);
      return { ...report, content: report.targetType === "seed" ? tile?.answer : report.targetType === "thanks" ? message?.thanksText : message?.text,
        hidden: report.targetType === "seed" ? tile?.moderationStatus === "hidden" : report.targetType === "thanks" ? message?.thanksModerationStatus === "hidden" : message?.moderationStatus === "hidden" };
    });
  }, [demo.reports, demo.tiles]);

  function changeWorld(id: string) { setReady(false); setPublicTiles(createWorld(false)); setMessages([]); setSeeds(new Set()); setSent(new Set()); setWorldId(id); }
  const resetDemo = () => { persist(initialDemo()); setUid("demo-a"); };
  const currentNotifications = isFirebaseMode ? notifications : demo.notifications.filter(note => note.uid === uid);
  const allCounts = isFirebaseMode ? worlds.reduce((sum, world) => ({ seeds: sum.seeds + (world.seeds ?? 0), words: sum.words + (world.words ?? 0), flowers: sum.flowers + (world.flowers ?? 0) }), { seeds: 0, words: 0, flowers: 0 }) : visibleCounts(demo.tiles);
  const hiddenOwnMessages = !isFirebaseMode ? demo.tiles.flatMap(tile => tile.messages.filter(message => message.authorUid === uid && (message.moderationStatus === "hidden" || tile.moderationStatus === "hidden")).map(message => ({ tileId: tile.id, messageId: message.id }))) : sentRecords.filter(record => !tiles.some(tile => tile.id === record.tileId && tile.messages.some(message => message.id === record.messageId)));
  return { mode: isFirebaseMode ? "firebase" as const : "demo" as const, tiles, uid, setDemoUser: setUid, worldId, worlds, changeWorld, ready, error, offline, admin: !isFirebaseMode || admin,
    notifications: currentNotifications, unread: currentNotifications.filter(note => !note.isRead).length,
    counts: isFirebaseMode && worlds.length === 0 ? countWorld(tiles) : allCounts, act, getReports, resetDemo, hiddenOwnMessages,
    reconnect: () => { setError(""); setRetry(value => value + 1); },
  };
}
