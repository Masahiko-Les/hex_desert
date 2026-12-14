import { NextRequest, NextResponse } from "next/server";
import { adminServices } from "./admin";
import { RequestError, type Actor } from "./commands";

export async function authenticate(request: NextRequest): Promise<Actor> {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) throw new RequestError("認証が必要です。", 401);
  try {
    const { auth } = adminServices();
    const token = await auth.verifyIdToken(authorization.slice(7), true);
    // Recheck privileged claims on the user record so revocation takes effect
    // immediately without invalidating an anonymous user's identity.
    const admin = token.admin === true && (await auth.getUser(token.uid)).customClaims?.admin === true;
    return { uid: token.uid, admin };
  } catch { throw new RequestError("認証を確認できません。再読み込みしてください。", 401); }
}
export function checkOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || origin === process.env.APP_ORIGIN) return;
  let host: string;
  try { const url = new URL(origin); if (!["http:", "https:"].includes(url.protocol)) throw new Error(); host = url.host; }
  catch { throw new RequestError("この接続元からの操作はできません。", 403); }
  // Next.js may normalize nextUrl.origin to localhost in development. Host is
  // the browser's actual destination and cannot be forged by cross-origin JS.
  if (host !== request.headers.get("host")) throw new RequestError("この接続元からの操作はできません。", 403);
}
export async function readBody(request: NextRequest) {
  const body = await request.text();
  if (body.length > 10000) throw new RequestError("送信できるサイズを超えています。", 413);
  try { return JSON.parse(body); } catch { throw new RequestError("送信内容が正しくありません。"); }
}
export function errorResponse(error: unknown) {
  if (error instanceof RequestError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error("Garden API failed:", error instanceof Error ? error.name : "UnknownError");
  return NextResponse.json({ error: "接続できませんでした。時間をおいてお試しください。" }, { status: 503 });
}
