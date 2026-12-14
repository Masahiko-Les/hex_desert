// Run a command with a consistent, non-production emulator configuration.
import { spawn } from "node:child_process";
const [command, ...args] = process.argv.slice(2);
if (!command) throw new Error("Command is required.");
const child = spawn(command, args, { stdio: "inherit", shell: false, env: {
  ...process.env,
  NEXT_PUBLIC_FIREBASE_API_KEY: "demo-key", NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-sabaku", NEXT_PUBLIC_FIREBASE_APP_ID: "demo-sabaku-web",
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "demo-sabaku.firebaseapp.com", NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true",
  FIREBASE_PROJECT_ID: "demo-sabaku", FIRESTORE_EMULATOR_HOST: "127.0.0.1:18080", FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:19099",
  ALLOW_LOCAL_EMULATORS: "true",
} });
child.on("exit", code => process.exit(code ?? 1));
child.on("error", error => { console.error(error.message); process.exit(1); });
