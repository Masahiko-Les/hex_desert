"use client";

import { getApp, getApps, initializeApp } from "firebase/app";
import { browserLocalPersistence, connectAuthEmulator, getAuth, setPersistence, signInAnonymously } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { firebaseConfig, useEmulators } from "./config";

let instance: ReturnType<typeof createClient> | undefined;
function createClient() {
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId) throw new Error("Firebase configuration is incomplete.");
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (useEmulators) {
    connectAuthEmulator(auth, "http://127.0.0.1:19099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 18080);
  }
  return { auth, db };
}
export function getFirebaseClient() { return instance ??= createClient(); }
let signingIn: Promise<void> | undefined;
export async function ensureAnonymousUser() {
  const { auth } = getFirebaseClient();
  signingIn ??= (async () => {
    await setPersistence(auth, browserLocalPersistence);
    await auth.authStateReady();
    if (!auth.currentUser) await signInAnonymously(auth);
    await auth.currentUser!.getIdToken(true);
  })().catch(error => { signingIn = undefined; throw error; });
  await signingIn;
  return auth.currentUser!;
}

export async function authenticatedFetch(path: string, body?: unknown) {
  const user = await ensureAnonymousUser();
  async function request(refresh: boolean) {
    return fetch(path, { method: body ? "POST" : "GET", headers: {
      Authorization: `Bearer ${await user.getIdToken(refresh)}`, ...(body ? { "Content-Type": "application/json" } : {}),
    }, ...(body ? { body: JSON.stringify(body) } : {}) });
  }
  let response = await request(false);
  if (response.status === 401) response = await request(true);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "接続できませんでした。時間をおいてお試しください。");
  return result;
}
