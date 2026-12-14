import { adminServices } from "../src/lib/server/admin";

const uid = process.argv[2];
if (!uid || !/^[\w-]{1,128}$/.test(uid)) throw new Error("Usage: npm run admin:set -- USER_UID [--revoke]");
const { auth } = adminServices();
const user = await auth.getUser(uid);
await auth.setCustomUserClaims(uid, { ...user.customClaims, admin: !process.argv.includes("--revoke") });
console.log("管理権限を更新しました。対象ブラウザで再読み込みし、IDトークンが更新されてから反映されます。");
