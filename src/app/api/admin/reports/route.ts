import { NextRequest, NextResponse } from "next/server";
import { adminServices } from "@/lib/server/admin";
import { RequestError } from "@/lib/server/commands";
import { authenticate, errorResponse } from "@/lib/server/http";
import type { Tile } from "@/lib/world";

export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  try {
    const actor = await authenticate(request);
    if (!actor.admin) throw new RequestError("管理者のみが閲覧できます。", 403);
    const db = adminServices().db;
    const reports = await db.collection("reports").where("status", "==", "open").orderBy("createdAt", "desc").limit(100).get();
    const result = await Promise.all(reports.docs.map(async document => {
      const report = document.data();
      const snapshot = await db.doc(`worlds/${report.worldId}/privateTiles/${report.tileId}`).get();
      const tile = snapshot.data() as Tile | undefined;
      const message = tile?.messages.find(message => message.id === report.messageId);
      const content = report.targetType === "seed" ? tile?.answer : report.targetType === "thanks" ? message?.thanksText : message?.text;
      return { id: document.id, worldId: report.worldId, tileId: report.tileId, messageId: report.messageId, targetType: report.targetType, reason: report.reason, status: report.status, createdAt: report.createdAt?.toDate().toISOString(), content: content || "この投稿は削除されています。", hidden: report.targetType === "seed" ? tile?.moderationStatus === "hidden" : report.targetType === "thanks" ? message?.thanksModerationStatus === "hidden" : message?.moderationStatus === "hidden" };
    }));
    return NextResponse.json({ reports: result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
