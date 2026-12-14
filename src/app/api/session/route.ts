import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminServices } from "@/lib/server/admin";
import { authenticate, checkOrigin, errorResponse } from "@/lib/server/http";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  try {
    checkOrigin(request);
    const actor = await authenticate(request);
    const ref = adminServices().db.doc(`users/${actor.uid}`);
    await adminServices().db.runTransaction(async tx => {
      const user = await tx.get(ref);
      tx.set(ref, { uid: actor.uid, lastActiveAt: FieldValue.serverTimestamp(), ...(!user.exists ? { createdAt: FieldValue.serverTimestamp() } : {}) }, { merge: true });
    });
    return NextResponse.json({ ok: true, admin: actor.admin });
  } catch (error) { return errorResponse(error); }
}
