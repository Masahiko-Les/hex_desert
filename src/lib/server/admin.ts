import "server-only";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

let cached: { db: ReturnType<typeof getFirestore>; auth: ReturnType<typeof getAuth> } | undefined;
export function adminServices() {
  if (cached) return cached;
  const emulator = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";
  if (emulator) {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_EMULATORS !== "true") throw new Error("Emulators are disabled in production.");
    process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:18080";
    process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:19099";
  }
  const projectId = process.env.FIREBASE_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) throw new Error("Firebase project is not configured.");
  if (!getApps().length) {
    const email = process.env.FIREBASE_CLIENT_EMAIL;
    const key = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
    initializeApp({ projectId, ...(emulator ? {} : { credential: email && key ? cert({ projectId, clientEmail: email, privateKey: key }) : applicationDefault() }) });
  }
  const db = getFirestore();
  db.settings({ ignoreUndefinedProperties: true });
  return cached = { db, auth: getAuth() };
}
