import { countWorld, validateText, type Tile } from "./world";

export const REPORT_REASONS = ["誰かを傷つける言葉", "個人情報が含まれている", "危険な行動を勧めている", "迷惑な投稿・その他"] as const;
export type ReportReason = typeof REPORT_REASONS[number];
export type TargetType = "seed" | "message" | "thanks";
export type GardenNotification = { id: string; type: "message" | "thanks"; worldId: string; tileId: string; messageId: string; isRead: boolean; createdAt: string };
export type GardenReport = { id: string; worldId: string; tileId: string; messageId?: string; targetType: TargetType; reason: string; status: "open" | "resolved"; createdAt: string; content?: string };
export type WorldInfo = { worldId: string; name: string; status: "active" | "archived"; seeds: number; words: number; flowers: number };

export function validatePost(text: unknown, max: number) {
  if (typeof text !== "string") throw new Error("言葉を入力してください。");
  const clean = validateText(text, max);
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(clean)) throw new Error("使用できない文字が含まれています。");
  if (/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/u.test(clean) || /(?:0\d{1,4}[-－ー\s]?\d{1,4}[-－ー\s]?\d{4})/u.test(clean)) throw new Error("メールアドレスや電話番号などの個人情報は書かないでください。");
  if (/(?:死ね|自殺しろ|殺してやる)/u.test(clean)) throw new Error("誰かを傷つけたり、危険な行動を勧めたりする言葉は届けられません。");
  return clean;
}

export function publicTile(tile: Tile): Tile {
  const hidden = tile.moderationStatus === "hidden";
  const { authorUid: _author, messages, ...data } = tile;
  void _author;
  return { ...data, stage: hidden ? 0 : tile.stage, answer: hidden ? "" : tile.answer,
    messages: hidden ? [] : messages.filter(message => message.moderationStatus !== "hidden").map(message => {
      const { authorUid: _uid, ...publicMessage } = message; void _uid;
      return { ...publicMessage, thanksText: message.thanksModerationStatus === "hidden" ? undefined : message.thanksText };
    }),
  };
}

export function visibleCounts(tiles: Tile[]) { return countWorld(tiles.map(publicTile)); }

export function deleteSeed(tile: Tile, uid: string): Tile {
  if (!tile.authorUid || tile.authorUid !== uid) throw new Error("削除できるのは、種をまいた人だけです。");
  const { authorUid: _uid, bloomedAt: _bloomed, ...data } = tile; void _uid; void _bloomed;
  return { ...data, stage: 0, answer: "", messages: [], moderationStatus: "visible" };
}

export function deleteMessage(tile: Tile, uid: string, messageId: string): Tile {
  const message = tile.messages.find(message => message.id === messageId);
  if (!message || message.authorUid !== uid) throw new Error("削除できるのは、この言葉を届けた人だけです。");
  const messages = tile.messages.filter(message => message.id !== messageId);
  return { ...tile, messages, stage: tile.stage === 3 ? 3 : messages.some(message => message.moderationStatus !== "hidden") ? 2 : 1 };
}

export function deleteThanks(tile: Tile, uid: string, messageId: string): Tile {
  if (tile.authorUid !== uid) throw new Error("削除できるのは、ありがとうを返した人だけです。");
  if (!tile.messages.some(message => message.id === messageId && message.thankedAt)) throw new Error("ありがとうが見つかりません。");
  return { ...tile, messages: tile.messages.map(message => {
    if (message.id !== messageId) return message;
    const { thanksText: _text, thankedAt: _time, thanksModerationStatus: _status, ...data } = message; void _text; void _time; void _status; return data;
  }) };
}

export function moderateTile(tile: Tile, target: TargetType, messageId: string | undefined, hidden: boolean): Tile {
  if (target === "seed") return { ...tile, moderationStatus: hidden ? "hidden" : "visible" };
  if (target === "thanks") {
    return { ...tile, messages: tile.messages.map(message => message.id === messageId ? { ...message,
      thanksModerationStatus: hidden ? "hidden" : "visible",
    } : message) };
  }
  const messages = tile.messages.map(message => message.id === messageId ? { ...message, moderationStatus: hidden ? "hidden" as const : "visible" as const } : message);
  return { ...tile, messages, stage: tile.stage === 3 ? 3 : messages.some(message => message.moderationStatus !== "hidden") ? 2 : 1 };
}
