import { NextRequest, NextResponse } from "next/server";
import { adminServices } from "@/lib/server/admin";
import { executeCommand } from "@/lib/server/commands";
import { authenticate, checkOrigin, errorResponse, readBody } from "@/lib/server/http";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  try {
    checkOrigin(request);
    const actor = await authenticate(request);
    return NextResponse.json(await executeCommand(adminServices().db, actor, await readBody(request)));
  } catch (error) { return errorResponse(error); }
}
