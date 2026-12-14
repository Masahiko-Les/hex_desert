# 砂漠 — THE GARDEN OF KINDNESS

優しさで砂漠を耕す。`sabaku_codex_spec.txt` のPhase 1〜4を実装したNext.jsアプリです。指定の配色、明朝体、100マスの六角形座標、SVG植物、架空サンプルを維持しています。

## すぐに試す

Node.js **22以降**（Firebase Admin SDKの要件。検証環境は24）とnpmを使用してください。

```sh
npm ci
npm run dev
```

[http://localhost:3000](http://localhost:3000) を開きます。環境変数が未設定なら**ローカルデモ**になります。旅人A／Bを切り替えて、種まき→応援→任意の感謝→開花を体験できます。投稿・通報はブラウザ内に保存され、再読み込みでも残ります。同じブラウザの別タブにも変更を反映します。デモの所有権や管理者切り替えは体験専用で、本番の認可には使用しません。

初期集計は種10粒・言葉6通・花4か所。初回オープニングは設定から再閲覧できます。「設定」から、デモをリセットできます。ブラウザの保存機能が無効な場合はエラーを表示します。

## 実装した機能

- Phase 1：Next.js App Router、オープニング、10行×10列SVG、4段階、土地モーダル、サンプル、スマホ対応。
- Phase 2：Firebase匿名認証、Firestore永続保存、リアルタイム購読、認証済みサーバーAPI、トランザクション、公開／管理データの分離、セキュリティルール。
- Phase 3：自分の種、届いた言葉、新着通知・既読、各メッセージへの任意の感謝、通報、本人の種・応援・感謝の削除、管理者の非表示／再表示と通報の処理。
- Phase 4：配色・成長・花びらのアニメーション、reduced-motion、拡大とスクロール、キーボード・フォーカス制御、通信状態と送信中表示、テスト、Vercel設定、manifestとアイコン。

100マスをスマホ幅で見渡せ、拡大ボタンで細かく操作できます。矢印で土地を移動、Enter／Spaceで開き、Escape／背景／閉じるボタンで閉じます。モーダル内のTab／Shift+Tabは循環し、閉じると元の操作箇所へ戻ります。

返信は任意です。自分への応援、他人の種への感謝、他人の投稿削除をサーバーで拒否します。回答・応援500文字／感謝300文字、空白投稿防止、明白なメールアドレス・電話番号・危険な勧誘表現の入力チェックを行います。一般的なつらさの表明は妨げません。入力チェックは限定的で、AIや自動チェックだけで安全を保証するものではありません。

## Firebaseエミュレーターで全機能を試す

本番アカウントや秘密鍵なしで、実際のFirebase SDK・認証・Firestoreをローカルで試せます。Java 21以降を用意してください（将来のfirebase-tools 16以降はJava 25以上が必要になるため、Java 25推奨）。他のアプリと衝突しにくい専用ポートを使っています。

ターミナル1：

```sh
npm run emulators
```

ターミナル2：

```sh
npm run world:init:emulator
npm run dev:emulator
```

[http://127.0.0.1:3001](http://127.0.0.1:3001) を開きます。通常ウィンドウとシークレットウィンドウなど、別々のブラウザ領域で開くと異なる匿名ユーザーになります。本番接続と同じサーバー処理を通ります。全マス砂漠から開始し、立場の切り替えボタンは出ません。

- Emulator UI：[http://127.0.0.1:14001](http://127.0.0.1:14001)
- Auth：127.0.0.1:19099、Firestore：127.0.0.1:18080
- プロジェクト：`demo-sabaku`（本番リソースを持たないデモID）
- サーバーは終了時に `emulator-data/` へエクスポートします。次回は `npm run emulators -- --import emulator-data` で復元できます。
- 本番モードのビルドでエミュレーターを利用する場合は、ローカル限定の `ALLOW_LOCAL_EMULATORS=true` が必要です。Vercelには設定しません。

ブラウザ内のローカルデモと、Firebaseエミュレーターは別の仕組みです。前者は共有サーバーを持たず、後者は複数の匿名ユーザーで同じFirestoreを共有します。

## 本番Firebaseに接続する

1. FirebaseコンソールでプロジェクトとWebアプリを用意し、Authenticationの匿名ログインを有効化します。Cloud Firestoreを利用可能にします。
2. `.env.example` を `.env.local` にコピーし、`NEXT_PUBLIC_FIREBASE_*` にWeb SDK公開設定を入力します。公開設定はサービスアカウント秘密鍵ではありません。
3. サーバー認証にはApplication Default Credentials、または `FIREBASE_PROJECT_ID`・`FIREBASE_CLIENT_EMAIL`・`FIREBASE_PRIVATE_KEY` を使用します。**秘密鍵にはNEXT_PUBLIC_を付けず、Gitやチャットへ貼りません。** `.env*` は `.env.example` を除き除外済みです。
4. `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false` にします。エミュレーター接続用の `FIRESTORE_EMULATOR_HOST`・`FIREBASE_AUTH_EMULATOR_HOST` は本番に設定しません。
5. 自分で認証済みのFirebase CLIから、接続先IDを明示してルールとインデックスを反映します。

```sh
npx firebase deploy --only firestore:rules,firestore:indexes --project YOUR_PROJECT_ID
npm run world:init
npm run build
npm start
```

`world:init` は `.env.local` を読み込み、初期ワールド `world-001` に、各質問を5回ずつシャッフルして固定した100マスを作ります。**架空サンプルは投入しません。既存のワールドは上書きせず終了します。** 初期化・権限変更などのCLIは、信頼できる管理者の端末／CIだけで使ってください。

Firebase設定が入力されている場合に接続失敗しても、黙ってデモへ切り替えません。エラーと再接続ボタンを表示します。初回接続前の未初期化ワールドは準備中と表示します。

## データと認可

クライアントによるFirestoreへの書き込みは全て拒否します。ブラウザは匿名IDトークンを付けて `/api/garden` へ送信し、サーバーがトークンを検証して所有権・文字数・状態・連投制限を確認します。種・応援・感謝・通報・削除・非表示・集計・通知はトランザクションで更新します。操作ごとのリクエストIDで再送の二重反映を防ぎ、レシートは7日でTTL削除します。

| パス | 内容／読取権限 |
| --- | --- |
| `worlds/{worldId}` | 大地の名前・状態・公開集計／認証ユーザー |
| `worlds/{worldId}/tiles/{tileId}` | 質問・公開回答・段階／認証ユーザー、内部UIDなし |
| `worlds/{worldId}/tiles/{tileId}/messages/{messageId}` | 公開応援・感謝／認証ユーザー、内部UIDなし |
| `worlds/{worldId}/privateTiles/{tileId}` | 所有者UID、非表示中の本文を含む正本／サーバーのみ |
| `users/{uid}` | 作成・最終利用時刻／本人のみ |
| `users/{uid}/seeds`・`sentMessages` | 所有権の参照／本人のみ |
| `users/{uid}/notifications` | 応援・感謝の通知と既読／本人のみ |
| `users/{uid}/rateLimits`・`requests` | 連投制御・再送判定／サーバーのみ |
| `reports`・`moderationLogs` | 通報・管理操作記録／認証済み管理APIのみ |

正本は投稿数上限100件の土地単位にまとめ、1トランザクションで同じ土地への競合を解決します。公開メッセージは仕様のサブコレクションへ投影します。質問・位置はクライアントが変更できません。公開用と管理用を分けるため、元の設計に `privateTiles` と本人用の所有権参照を追加しています。

Firestoreの作成・更新時刻、通知、監査、レート制御にはserverTimestampを使用します。正本の配列内のメッセージ時刻はサーバーが生成したISO時刻です（Firestoreの配列内にserverTimestamp変換は使えないため）。公開メッセージの作成時刻はFirestore Timestampです。UIDは公開投影に含めず、本人の所有権データをブラウザ側で結びつけます。

通常の投稿・通報は1ユーザー15秒間隔、1時間60操作までです。本人削除・既読・管理作業にはこの制限をかけません。エミュレーターのみ `EMULATOR_POST_COOLDOWN_MS=0` で待ち時間を無効化できます。本番では環境変数で無効化できません。匿名アカウントの作り直しを伴う攻撃を完全に防ぐものではないため、公開運用時はFirebaseの割当・監視やApp Check等も検討してください。

## 削除・非表示と集計

- 種＝公開回答のある土地数、言葉＝公開応援メッセージ数、花＝公開されている開花済み土地数。複数の大地がある場合は世界全体を合計します。
- 種を本人が削除すると、その土地の応援・感謝も削除し、砂漠へ戻ります。本文と所有権を正本・公開投影から消し、関連する所有権参照・通知も除去します。
- 応援を削除すると、付随する感謝も削除して言葉の集計を減らします。未開花で応援がなくなった土地は種に戻ります。開花済みなら花は残ります。
- 感謝だけを削除しても開花履歴は保持します。新たな感謝を強制しません。
- 管理者が種を非表示にすると、本文・応援・感謝を公開から外し、土地は「確認中」になって新規投稿できません。集計にも含めません。正本は保持し、管理者の再表示で復元できます。本人は非表示中も削除できます。
- 応援や感謝だけの非表示・再表示にも対応します。非表示中の自分の応援は「設定」の投稿管理から削除できます。
- 削除された投稿を参照する通報は、管理画面で本文が削除済みと表示されます。通報・監査には本文のコピーを残しません。通報者や管理者UID等の記録の保存期間は、運用者がプライバシー方針に定めてください。

## 管理者と大地の拡張

管理者はFirebase Authの **`admin: true` カスタムクレーム**で認可します。ブラウザの自己申告やUID入力で昇格させません。

```sh
npm run admin:set -- USER_UID
npm run admin:set -- USER_UID --revoke
```

管理者端末のAdmin SDK認証が必要です。対象ブラウザを再読み込みするとトークンを更新し、設定に通報一覧を表示します。エミュレーターでは `node scripts/emulator-env.mjs npm run admin:set -- USER_UID` を使えます。ローカルデモでは管理者体験を設定から利用できます。

```sh
npm run world:init -- world-002 第2の大地
npm run world:archive -- world-001
```

大地の追加は明示的な管理操作です。過去の大地は残り、選択して閲覧・応援・感謝・本人削除ができます。アーカイブは新規種まきだけを停止します。自分の種と投稿管理は、現在選んでいる大地の内容を表示します。通知は大地をまたいで届き、通知から対象の大地へ移動できます。

## テスト

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

実ブラウザにはGoogle Chromeを使用します。未インストールの場合はPlaywright設定のchannelを調整してください。

エミュレーターを起動してから：

```sh
npm run test:integration
npm run test:e2e:firebase
```

統合テストは**demo-sabakuエミュレーターのFirestoreを初期化**します。本番接続では使用しません。ブラウザ統合テストもエミュレーターの `world-001` を初期化します。ローカルデモのブラウザテストとは別ポート・別ビルド出力で実行します。

テスト対象：指定の質問件数・座標・サンプル、4段階、入力上限、所有権、複数応援、開花保持、公開UID除去、非表示と削除、同時種まき／応援、再送、レート制限、セキュリティルール、本人限定通知、別ブラウザの実匿名認証・同期・再読み込み・通報・管理操作、PC／スマホ、320px幅、拡大、フォーカス、Escape。

## Vercel公開の準備

`vercel.json` にNext.jsビルドと東京リージョンを設定済みです。GitリポジトリをVercelに接続し、上記の公開Firebase設定とサーバー専用認証情報をEnvironment Variablesへ登録します。`APP_ORIGIN` は公開する正確なオリジンを設定してください。Firebase Authenticationの承認済みドメインにも公開ドメインを登録します。クライアントの公開設定はビルド時に埋め込まれるため、変更後は再ビルドが必要です。

公開前にFirebaseルール・インデックスの反映、空ワールド初期化、管理者付与を済ませ、実環境でも複数アカウントで確認してください。プロジェクト作成、クラウド認証情報の設定、Firebase／Vercelへの実デプロイ、ドメイン設定は、このローカル実装だけでは行われません。

通報を確認する担当者・確認頻度・緊急時対応・連絡先・プライバシー方針を運用者が用意してから公開します。アプリは常時監視や緊急救援を約束しません。設定に支援先の入口として[厚生労働省「まもろうよ こころ」](https://www.mhlw.go.jp/mamorouyokokoro/)へのリンクを設けています。通知はアプリ内のみで、メール・プッシュ通知は含みません。

manifestとSVGアイコンはPWA拡張の準備です。個人の投稿をオフラインキャッシュするService Workerは導入していません。

## 主なファイル

- `src/components/`：指定デザイン、土地モーダル、設定、管理画面
- `src/lib/world.ts`・`moderation.ts`：段階・所有権・投稿削除・公開投影
- `src/lib/use-garden.ts`：デモ保存／Firebaseリアルタイム購読と通知
- `src/lib/firebase/`：Web SDKと匿名認証
- `src/lib/server/`・`src/app/api/`：Admin SDK、認証・入力検証、トランザクションAPI
- `firestore.rules`・`firestore.indexes.json`：デフォルト拒否のルールと索引
- `scripts/`：空ワールド初期化、アーカイブ、管理権限、エミュレーター設定
- `tests/`：ドメイン、ルール・サーバー統合、ブラウザテスト
- `.env.example`・`next.config.ts`・`vercel.json`：接続・配信設定

実装に使用した仕様は[Firebase匿名認証](https://firebase.google.com/docs/auth/web/anonymous-auth)、[Firestoreトランザクション](https://firebase.google.com/docs/firestore/manage-data/transactions)、[Admin SDK](https://firebase.google.com/docs/admin/setup)、[Emulator Suite](https://firebase.google.com/docs/emulator-suite/connect_firestore)の公式ドキュメントで確認しています。
